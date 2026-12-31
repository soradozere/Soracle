// The match history the client-side leaderboards replay: the wire format shared
// by app/api/leaderboard-history (which packs it) and the four boards (which
// load it through loadLeaderboardHistory).
//
// Packed because the plain version was 3.5MB of repeated key names and UUIDs,
// growing with every match towards Vercel's 4.5MB function response limit, and
// the cached copy is billed per 8KB written. Rows become arrays in a fixed
// column order, and match/player ids become indexes into one shared list.

export interface HistoryMatch {
  id: string
  red_team: string[]
  blue_team: string[]
  red_score: number
  blue_score: number
  created_at: string
}

export interface HistoryPlayer {
  id: string
  name: string
  tier_value: number
}

export interface HistoryKillPair {
  match_id: string
  victim_player_id: string
  rets: number
}

// The union of what the four boards read, and no more: kills/deaths for the
// ELO/TrueSkill K/D column, the rest for the Impact boards' per-job maths.
const STAT_FIELDS = [
  "team",
  "score",
  "kills",
  "deaths",
  "captures",
  "flag_grabs",
  "flag_hold_ms",
  "returns",
  "assists",
  "base_cleaner",
  "mine_kills",
  "mine_grabs_red",
  "mine_grabs_blue",
  "mine_returns",
  "time_played",
] as const

type StatField = (typeof STAT_FIELDS)[number]

export type HistoryStat = { match_id: string; player_id: string; team: string | null } & Record<
  Exclude<StatField, "team">,
  number | null
>

export interface LeaderboardHistory {
  matches: HistoryMatch[]
  players: HistoryPlayer[]
  killPairs: HistoryKillPair[]
  stats: HistoryStat[]
}

type Cell = string | number | null

export interface PackedHistory {
  matches: HistoryMatch[]
  players: HistoryPlayer[]
  ids: string[]
  statFields: string[]
  /** [match index, player index, ...statFields] */
  stats: Cell[][]
  /** [match index, victim index, rets] */
  killPairs: [number, number, number][]
}

export function packHistory(history: {
  matches: HistoryMatch[]
  players: HistoryPlayer[]
  killPairs: { match_id: string; victim_player_id: string; rets?: number | null }[]
  stats: ({ match_id: string; player_id: string } & { [K in StatField]?: Cell })[]
}): PackedHistory {
  const ids: string[] = []
  const indexOf = new Map<string, number>()
  const ref = (id: string) => {
    let i = indexOf.get(id)
    if (i === undefined) {
      i = ids.push(id) - 1
      indexOf.set(id, i)
    }
    return i
  }

  return {
    matches: history.matches,
    players: history.players.map((p) => ({ id: p.id, name: p.name, tier_value: p.tier_value })),
    ids,
    statFields: [...STAT_FIELDS],
    stats: history.stats.map((s) => [ref(s.match_id), ref(s.player_id), ...STAT_FIELDS.map((f) => s[f] ?? null)]),
    killPairs: history.killPairs.map((k) => [ref(k.match_id), ref(k.victim_player_id), k.rets ?? 0]),
  }
}

export function unpackHistory(packed: PackedHistory): LeaderboardHistory {
  const { ids, statFields } = packed
  return {
    matches: packed.matches,
    players: packed.players,
    killPairs: packed.killPairs.map(([m, v, rets]) => ({ match_id: ids[m], victim_player_id: ids[v], rets })),
    stats: packed.stats.map(([m, p, ...cells]) => {
      const row: Record<string, Cell> = { match_id: ids[m as number], player_id: ids[p as number] }
      // Field names come from the payload, not STAT_FIELDS, so a tab left open
      // across a deploy that changes the columns still reads them correctly.
      statFields.forEach((f, i) => {
        row[f] = cells[i]
      })
      return row as unknown as HistoryStat
    }),
  }
}

// Switching month or board re-filters the same history, so hold on to it
// instead of downloading it again. Short enough that a tab left open still
// picks up new matches; the boards' Refresh buttons skip it with `fresh`.
const REUSE_MS = 5 * 60 * 1000

let held: { at: number; promise: Promise<LeaderboardHistory> } | null = null

/**
 * The whole match history, oldest first. The result is shared between boards:
 * treat it as read-only and copy before sorting or editing.
 */
export function loadLeaderboardHistory({ fresh = false }: { fresh?: boolean } = {}): Promise<LeaderboardHistory> {
  if (!fresh && held && Date.now() - held.at < REUSE_MS) return held.promise

  const promise = (async () => {
    const res = await fetch("/api/leaderboard-history")
    if (!res.ok) throw new Error(`Failed to load match history (${res.status})`)
    return unpackHistory((await res.json()) as PackedHistory)
  })()

  const entry = { at: Date.now(), promise }
  held = entry
  // A failed load must not be what the next five minutes of clicks get back.
  promise.catch(() => {
    if (held === entry) held = null
  })
  return promise
}
