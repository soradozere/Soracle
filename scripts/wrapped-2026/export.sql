-- Soracle Wrapped 2026: READ-ONLY export. One row, one JSON cell.
-- Match dates use matches.created_at, the same field the site's Wrapped uses.
with
m as (
  select id, red_team, blue_team, red_score, blue_score,
         created_at at time zone 'UTC' as at
  from matches
  where created_at >= '2026-01-01Z' and created_at < '2027-01-01Z'
),
-- one row per player per match (reconnects create two rows: both halves count)
per_match as (
  select s.match_id, s.player_id, k.key as stat, sum((k.value)::text::numeric) as v
  from match_stats s
  join m on m.id = s.match_id
  cross join lateral jsonb_each(
    to_jsonb(s) - array['id','match_id','player_id','team','played_partial','created_at','in_game_name','ping_mean']
  ) k
  where jsonb_typeof(k.value) = 'number'
  group by 1,2,3
),
totals as (
  select player_id, stat, sum(v) as total, max(v) as best
  from per_match group by 1,2
),
records as (
  select distinct on (p.stat) p.stat, pl.name, p.v, m.at, m.red_score, m.blue_score
  from per_match p join m on m.id = p.match_id join players pl on pl.id = p.player_id
  where p.v > 0
  order by p.stat, p.v desc, m.at
),
played as (
  select s.player_id, count(distinct s.match_id) as statted_matches,
         count(distinct s.in_game_name) as names_used
  from match_stats s join m on m.id = s.match_id group by 1
),
duels as (
  select a.name as killer, b.name as victim, sum(k.kills) as kills, sum(k.rets) as rets,
         count(distinct k.match_id) as matches
  from match_kills k join m on m.id = k.match_id
  join players a on a.id = k.killer_player_id
  join players b on b.id = k.victim_player_id
  group by 1,2
),
d as (
  select * from demos where created_at >= '2026-01-01Z' and created_at < '2027-01-01Z'
)
select jsonb_build_object(
  'generated_at', now(),
  'coverage', jsonb_build_object(
    'matches', (select count(*) from m),
    'matches_with_stats', (select count(distinct match_id) from per_match),
    'matches_with_kill_matrix', (select count(distinct k.match_id) from match_kills k join m on m.id = k.match_id)
  ),
  'matches', (select jsonb_agg(jsonb_build_array(at, red_score, blue_score, red_team, blue_team) order by at) from m),
  'players', (
    select jsonb_agg(jsonb_build_object(
      'name', pl.name, 'statted_matches', pd.statted_matches, 'names_used', pd.names_used,
      'total', (select jsonb_object_agg(stat, total) from totals t where t.player_id = pl.id),
      'best',  (select jsonb_object_agg(stat, best)  from totals t where t.player_id = pl.id)
    ))
    from played pd join players pl on pl.id = pd.player_id
  ),
  'records', (select jsonb_agg(to_jsonb(r)) from records r),
  'duels', (select jsonb_agg(to_jsonb(x)) from duels x where kills >= 10),
  'demos', jsonb_build_object(
    'uploaded', (select count(*) from d),
    'comments', (select count(*) from demo_comments where created_at >= '2026-01-01Z' and created_at < '2027-01-01Z'),
    'reactions', (select count(*) from demo_reactions where created_at >= '2026-01-01Z' and created_at < '2027-01-01Z'),
    'top', (select jsonb_agg(to_jsonb(t)) from (
      select d.title, d.view_count, pl.name as uploader,
             (select count(*) from demo_reactions r where r.demo_id = d.id) as reactions
      from d left join players pl on pl.id = d.uploader_player_id
      order by d.view_count desc limit 10) t)
  ),
  'season_titles', (select jsonb_agg(jsonb_build_object('season', t.season_key, 'name', pl.name, 'title', t.title, 'rarity', t.rarity))
                    from player_titles t join players pl on pl.id = t.player_id where t.season_key like '2026-%')
) as wrapped;
