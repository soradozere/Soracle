import { NextResponse } from "next/server"
import { fetchPlayersForBot, requireBotAuth } from "@/lib/bot-api"
import years from "@/lib/wrapped-2026.json"

// Powers the bot's =2026 command: one player's year, from the frozen file.
export async function GET(request: Request) {
  const unauthorized = requireBotAuth(request)
  if (unauthorized) return unauthorized

  const discordId = new URL(request.url).searchParams.get("discordId")
  if (!discordId) return NextResponse.json({ error: "discordId required" }, { status: 400 })

  let players
  try {
    players = await fetchPlayersForBot()
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to fetch players" }, { status: 500 })
  }
  const player = players.find((p) => p.discord_ids?.includes(discordId))
  if (!player) return NextResponse.json({ error: "unlinked" }, { status: 404 })

  const slug = player.name.trim().toLowerCase().replace(/\s+/g, "-")
  if (!Object.hasOwn(years, slug)) return NextResponse.json({ error: "no_year" }, { status: 404 })
  return NextResponse.json({ slug, ...years[slug as keyof typeof years] })
}
