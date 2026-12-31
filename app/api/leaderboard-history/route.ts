import { NextResponse } from "next/server"
import { fetchHistoryRows } from "@/lib/achievements-server"
import { packHistory } from "@/lib/leaderboard-history"

// Match history for the client-side leaderboards (components/elo-leaderboard.tsx,
// trueskill-leaderboard.tsx, production-leaderboard.tsx, impact-leaderboard.tsx),
// which read it through loadLeaderboardHistory in lib/leaderboard-history.ts.
//
// Those boards used to query matches/players/match_stats straight from the
// browser with the anon key, so Supabase re-served the whole history to every
// visitor on every load.
//
// Statically cached, and safe to be: fetchHistoryRows' cache entries carry
// HISTORY_TAG, and Next applies a cached read's tags to the route that made it,
// so the updateTag calls in app/admin/actions.ts and player-actions.ts expire
// this response along with the pages. The hour is the same safety net those
// pages use for edits made by hand in Supabase. This was `no-store` until Dec
// 2026, which rebuilt 3.5MB of JSON in a function for every single view.
//
// force-static so that reading the request or cookies here can't quietly turn
// it back into a per-request render.
export const dynamic = "force-static"
export const revalidate = 3600

export async function GET() {
  return NextResponse.json(packHistory(await fetchHistoryRows()))
}
