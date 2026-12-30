// Freezes the year into two static files so the Wrapped pages never query the
// database. To refresh: run export.sql in Supabase, download the CSV, then
//   node scripts/wrapped-2026/build.mjs <path-to.csv>
import { readFileSync, writeFileSync } from "node:fs"

const csv = readFileSync(process.argv[2], "utf8")
// One header line, then one quoted cell holding the whole JSON document.
const cell = csv.slice(csv.indexOf("\n") + 1).trim().replace(/^"|"$/g, "").replace(/""/g, '"')
const data = JSON.parse(cell)

const MIN = 10 // matches needed before a rank or a duo counts
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const slug = (n) => n.trim().toLowerCase().replace(/\s+/g, "-")

// The same game logged twice exports as two identical rows.
const matches = [...new Map(data.matches.map((m) => [JSON.stringify(m), m])).values()]
  .sort((a, b) => a[0].localeCompare(b[0]))

const people = new Map()
const person = (name) => {
  if (!people.has(name)) people.set(name, { name, played: 0, wins: 0, losses: 0, run: 0, streak: 0, months: {}, mates: {} })
  return people.get(name)
}
for (const [at, redScore, blueScore, red, blue] of matches) {
  for (const [team, won, lost] of [[red, redScore > blueScore, redScore < blueScore], [blue, blueScore > redScore, blueScore < redScore]]) {
    const names = [...new Set(team)]
    for (const name of names) {
      const p = person(name)
      p.played++
      if (won) p.wins++
      if (lost) p.losses++
      p.run = won ? p.run + 1 : 0
      p.streak = Math.max(p.streak, p.run)
      const month = Number(at.slice(5, 7)) - 1
      p.months[month] = (p.months[month] ?? 0) + 1
      for (const mate of names) {
        if (mate === name) continue
        const m = (p.mates[mate] ??= { n: 0, w: 0 })
        m.n++
        if (won) m.w++
      }
    }
  }
}

const stats = new Map(data.players.map((p) => [p.name, p]))
const qualified = data.players.filter((p) => p.statted_matches >= MIN)
const rankIn = (pool, value, mine) => ({ rank: 1 + pool.filter((p) => value(p) > mine).length, of: pool.length })
const rankStat = (name, key) => {
  const p = stats.get(name)
  if (!p || p.statted_matches < MIN || !p.total[key]) return null
  return rankIn(qualified, (q) => q.total[key] ?? 0, p.total[key])
}
const regulars = [...people.values()].filter((p) => p.played >= MIN)

const STYLES = [["yellow_kills","Yellow"],["red_kills","Red"],["blue_kills","Blue"],["dfa_kills","DFA"],["bs_kills","Backslash"],["dbs_kills","DBS"],["upcut_kills","Upcut"],["ydfa_kills","Yellow DFA"],["blubs_kills","Backstab"],["mine_kills","Mines"],["turret_kills","Turret"],["doom_kills","Doom"]]

const out = {}
for (const p of people.values()) {
  const s = stats.get(p.name)
  const t = s?.total
  const mates = Object.entries(p.mates)
  const duo = mates.filter(([, m]) => m.n >= MIN).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n || b[1].n - a[1].n)[0]
  const regular = mates.sort((a, b) => b[1].n - a[1].n)[0]
  const top = (rows, key) => rows.sort((a, b) => b[key] - a[key])[0]
  // Ranked on margin, not volume: on kills alone the opponent you met most
  // tops both cards. Pairs need both directions in the export.
  const rivals = data.duels
    .filter((d) => d.killer === p.name)
    .flatMap((d) => {
      const back = data.duels.find((r) => r.killer === d.victim && r.victim === p.name)
      return back ? [{ name: d.victim, mine: d.kills, theirs: back.kills, margin: d.kills - back.kills }] : []
    })
    .sort((a, b) => b.margin - a.margin)
  const victim = rivals.find((r) => r.margin > 0)
  const nemesis = rivals.findLast((r) => r.margin < 0)
  const returned = top(data.duels.filter((d) => d.killer === p.name && d.rets > 0), "rets")
  const month = Object.entries(p.months).sort((a, b) => b[1] - a[1])[0]

  // Signature move: the style where they stand highest against everyone else,
  // not the one they used most (that is nearly always a plain saber swing).
  const signature = t
    ? STYLES.map(([key, label]) => ({ label, count: t[key] ?? 0, ...rankStat(p.name, key) }))
        .filter((x) => x.rank && x.count >= 5)
        .sort((a, b) => a.rank - b.rank || b.count - a.count)[0] ?? null
    : null

  out[slug(p.name)] = {
    name: p.name,
    played: p.played,
    wins: p.wins,
    losses: p.losses,
    streak: p.streak,
    attendance: p.played >= MIN ? rankIn(regulars, (q) => q.played, p.played) : null,
    month: { name: MONTHS[month[0]], played: month[1] },
    duo: duo ? { name: duo[0], played: duo[1].n, wins: duo[1].w } : null,
    regular: regular ? { name: regular[0], played: regular[1].n } : null,
    victim: victim ?? null,
    nemesis: nemesis ?? null,
    returned: returned ? { name: returned.victim, count: returned.rets } : null,
    stats: t
      ? {
          matches: s.statted_matches,
          totals: [["captures","Captures"],["returns","Returns"],["kills","Kills"],["assists","Assists"],["base_cleaner","Base cleans"],["flag_grabs","Flag grabs"]]
            .map(([key, label]) => ({ label, value: t[key] ?? 0, ...rankStat(p.name, key) })),
          flagMinutes: Math.round((t.flag_hold_ms ?? 0) / 60000),
          kd: t.deaths ? Number((t.kills / t.deaths).toFixed(2)) : null,
          styles: STYLES.map(([key, label]) => ({ label, count: t[key] ?? 0 })).filter((x) => x.count).sort((a, b) => b.count - a.count).slice(0, 5),
          signature,
          best: [["kills","Kills"],["returns","Returns"],["captures","Captures"],["assists","Assists"],["score","Score"]]
            .map(([key, label]) => ({ label, value: s.best[key] ?? 0 })).filter((x) => x.value),
        }
      : null,
  }
}

// Community bests, served to the Discord bot's =2026 command.
const leader = (label, key, fmt = (v) => v.toLocaleString("en-GB")) => {
  const p = [...data.players].sort((a, b) => (b.total[key] ?? 0) - (a.total[key] ?? 0))[0]
  return { label, name: p.name, value: fmt(p.total[key] ?? 0) }
}
const all = [...people.values()]
const present = [...all].sort((a, b) => b.played - a.played)[0]
const winner = all.filter((p) => p.played >= 50).sort((a, b) => b.wins / b.played - a.wins / a.played)[0]
const streaker = [...all].sort((a, b) => b.streak - a.streak)[0]
const highlights = {
  matches: matches.length,
  players: all.length,
  leaders: [
    leader("Captures", "captures"),
    leader("Returns", "returns"),
    leader("Kills", "kills"),
    leader("Assists", "assists"),
    leader("Base cleans", "base_cleaner"),
    leader("Flag time", "flag_hold_ms", (v) => `${(v / 3.6e6).toFixed(1)}h`),
    leader("DFA kills", "dfa_kills"),
    { label: "Most matches", name: present.name, value: String(present.played) },
    { label: "Win rate (50+ matches)", name: winner.name, value: `${Math.round((100 * winner.wins) / winner.played)}%` },
    { label: "Longest win streak", name: streaker.name, value: String(streaker.streak) },
  ],
}

writeFileSync("lib/wrapped-2026-highlights.json", JSON.stringify(highlights, null, 2) + "\n")
writeFileSync("lib/wrapped-2026.json", JSON.stringify(out) + "\n")
// The profile page only needs to know who has one, not the whole file.
writeFileSync("lib/wrapped-2026-players.json", JSON.stringify(Object.keys(out).sort()) + "\n")
console.log(`${Object.keys(out).length} players from ${matches.length} matches`)
