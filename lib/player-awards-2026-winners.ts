/*
 * Winners of the 2026 Player Awards, shown on profiles.
 *
 * Deliberately encoded: this repo is public and the results are announced in a
 * video first. It is a spoiler guard, not security -- base64 of a JSON object,
 * { lowercased player name: [category slug, ...] }.
 *
 * Deliberately NOT part of ACHIEVEMENTS. These never count towards All Too Easy,
 * Achievement Score, titles, the earned/total counter or unlock notifications.
 */
const ENCODED =
  "eyJiaXp6bGUiOlsiYmVzdC1vdmVyYWxsLXBsYXllciIsImJlc3QtY2hhc2UtcmV0Il0sImZldGNoZCI6WyJiZXN0LWNhcHBlciJdLCJjaGVlc2UiOlsiYmVzdC1jYW1wIiwiZnJpZW5kbGllc3QtcGxheWVyIl0sImludGVybHVkZSI6WyJiZXN0LWJjIiwiYmVzdC1zdXBwb3J0IiwibW9zdC1mZWFyc29tZS1vcHBvbmVudCJdLCJvcmlnaW5hbCI6WyJiZXN0LXRlYW1tYXRlIiwicmVuZGVyLW9mLXRoZS15ZWFyIl0sInNvcmEiOlsibW9zdC1pbXByb3ZlZCJdLCJnbGVtcGEiOlsiZnJpZW5kbGllc3QtcGxheWVyIl0sInN1dml4IjpbIm1vc3QtdG94aWMtcGxheWVyIl19"

const WINNERS: Record<string, string[]> = JSON.parse(atob(ENCODED))

// next.config.mjs sets this to "0" on Vercel preview deployments, so a pull
// request preview does not show the results before the branch is merged.
const LIVE = process.env.NEXT_PUBLIC_AWARDS_LIVE !== "0"

export function awardSlugsFor(playerName: string): string[] {
  if (!LIVE) return []
  return WINNERS[playerName.trim().toLowerCase()] ?? []
}
