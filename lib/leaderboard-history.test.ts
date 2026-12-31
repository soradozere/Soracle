import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { packHistory, unpackHistory } from "@/lib/leaderboard-history"
import { packRows, unpackRows } from "@/lib/packed-cache"

const stat = (match_id: string, player_id: string, over = {}) => ({
  match_id,
  player_id,
  team: "red",
  score: 10,
  kills: 5,
  deaths: 0,
  captures: null,
  flag_grabs: 3,
  flag_hold_ms: 1200,
  returns: 1,
  assists: 0,
  base_cleaner: 2,
  mine_kills: 0,
  mine_grabs_red: 4,
  mine_grabs_blue: 0,
  mine_returns: null,
  time_played: 20,
  ...over,
})

const history = {
  matches: [
    { id: "m1", red_team: ["Ana"], blue_team: ["Bö"], red_score: 3, blue_score: 1, created_at: "2026-06-01T00:00:00Z" },
    { id: "m2", red_team: ["Bö"], blue_team: ["Ana"], red_score: 0, blue_score: 0, created_at: "2026-06-02T00:00:00Z" },
  ],
  players: [
    { id: "p1", name: "Ana", tier_value: 7 },
    { id: "p2", name: "Bö", tier_value: 4 },
  ],
  killPairs: [{ match_id: "m2", victim_player_id: "p1", rets: 2 }],
  stats: [stat("m1", "p1"), stat("m1", "p2", { team: null }), stat("m2", "p1", { score: -4 })],
}

describe("leaderboard history packing", () => {
  it("round-trips through JSON unchanged, keeping order, nulls and zeroes apart", () => {
    expect(unpackHistory(JSON.parse(JSON.stringify(packHistory(history))))).toEqual(history)
  })

  it("does not send columns the boards don't read", () => {
    const packed = packHistory({
      ...history,
      players: [{ ...history.players[0], avatar_url: "secret-url" } as (typeof history.players)[0]],
      stats: [stat("m1", "p1", { ping_mean: 987654 })],
    })
    expect(JSON.stringify(packed)).not.toMatch(/secret-url|987654|ping_mean/)
  })
})

describe("packed cache rows", () => {
  it("round-trips rows, including non-ASCII names", () => {
    expect(unpackRows(packRows(history.matches))).toEqual(history.matches)
    expect(unpackRows(packRows([]))).toEqual([])
  })
})

describe("loadLeaderboardHistory", () => {
  const ok = () => new Response(JSON.stringify(packHistory(history)))
  let fetchMock: ReturnType<typeof vi.fn>
  let load: typeof import("@/lib/leaderboard-history").loadLeaderboardHistory

  beforeEach(async () => {
    vi.resetModules()
    vi.useFakeTimers()
    fetchMock = vi.fn(async () => ok())
    vi.stubGlobal("fetch", fetchMock)
    load = (await import("@/lib/leaderboard-history")).loadLeaderboardHistory
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("shares one download between boards, including simultaneous ones", async () => {
    await Promise.all([load(), load()])
    await load()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("downloads again on refresh and once the held copy is old", async () => {
    await load()
    await load({ fresh: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(5 * 60 * 1000 + 1)
    await load()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("does not hold on to a failure", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("", { status: 500 }))
    await expect(load()).rejects.toThrow("500")
    await expect(load()).resolves.toEqual(history)
  })
})
