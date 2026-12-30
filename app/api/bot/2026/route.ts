import { NextResponse } from "next/server"
import { requireBotAuth } from "@/lib/bot-api"
import highlights from "@/lib/wrapped-2026-highlights.json"

// Powers the bot's =2026 command. Reads the frozen file, never the database.
export async function GET(request: Request) {
  const unauthorized = requireBotAuth(request)
  if (unauthorized) return unauthorized
  return NextResponse.json(highlights)
}
