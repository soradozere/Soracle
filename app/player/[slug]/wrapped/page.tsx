import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import wrapped from "@/lib/wrapped-2026.json"

// A player's 2026 in portrait cards, one screen each. Everything comes from a
// frozen file (scripts/wrapped-2026/build.mjs): no database reads, nothing to
// maintain.

type Ranked = { rank?: number; of?: number }
type Versus = { name: string; count: number } | null
type Duel = { name: string; mine: number; theirs: number; margin: number } | null
const duel = (d: NonNullable<Duel>) => `${num(d.mine)}–${num(d.theirs)} · ${d.margin > 0 ? "+" : ""}${num(d.margin)}`
interface PlayerYear {
  name: string
  played: number
  wins: number
  losses: number
  streak: number
  attendance: Ranked | null
  month: { name: string; played: number }
  duo: { name: string; played: number; wins: number } | null
  regular: { name: string; played: number } | null
  victim: Duel
  nemesis: Duel
  returned: Versus
  stats: {
    matches: number
    totals: ({ label: string; value: number } & Ranked)[]
    flagMinutes: number
    kd: number | null
    styles: { label: string; count: number }[]
    signature: ({ label: string; count: number } & Ranked) | null
    best: { label: string; value: number }[]
  } | null
}

const YEARS = wrapped as unknown as Record<string, PlayerYear>

function find(slug: string): PlayerYear | null {
  const key = decodeURIComponent(slug).trim().toLowerCase().replace(/\s+/g, "-")
  return Object.hasOwn(YEARS, key) ? YEARS[key] : null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const year = find((await params).slug)
  return { title: year ? `${year.name}: 2026 Wrapped` : "2026 Wrapped" }
}

const num = (n: number) => n.toLocaleString("en-GB")
const place = (r: Ranked) => (r.rank ? `#${r.rank} of ${r.of}` : null)
const display = { fontFamily: "var(--font-orbitron)" }

function Card({ eyebrow, title, children }: { eyebrow: string; title?: string; children: React.ReactNode }) {
  return (
    <section className="flex shrink-0 snap-center aspect-[9/16] w-full max-w-[400px] flex-col justify-center gap-3 overflow-hidden rounded-2xl border border-[#3d4855] bg-[#0b0c10] px-6 py-8">
      <p className="text-center text-xs font-bold uppercase tracking-[0.3em] text-[#66fcf1]">— {eyebrow} —</p>
      {title && (
        <h2 className="mb-2 text-center text-2xl font-extrabold text-white [text-shadow:0_0_16px_#66fcf180]" style={display}>
          {title}
        </h2>
      )}
      {children}
    </section>
  )
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#3d4855] bg-[#1f2833]/80 px-4 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#8892a0]">{label}</p>
        {note && <p className="text-xs text-[#8892a0]">{note}</p>}
      </div>
      <p className="truncate font-mono text-2xl font-bold text-[#66fcf1]">{value}</p>
    </div>
  )
}

export default async function WrappedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const y = find(slug)
  if (!y) notFound()
  const s = y.stats

  return (
    <main className="flex h-dvh snap-y snap-mandatory flex-col items-center gap-6 overflow-y-auto bg-[#0b0c10] px-4 py-6 text-[#c5c6c7]">
      <Link href={`/player/${slug}`} className="inline-flex items-center gap-2 self-start text-sm text-[#8892a0] hover:text-[#66fcf1]">
        <ArrowLeft className="h-4 w-4" />
        Back to profile
      </Link>
      <Link href="/wrapped" className="shrink-0 text-sm text-[#66fcf1] hover:underline">
        Watch the community Wrapped
      </Link>

      <Card eyebrow="Jedi Outcast CTF">
        <h1 className="break-words text-center text-4xl font-extrabold text-white [text-shadow:0_0_20px_#66fcf180]" style={display}>
          {y.name}
        </h1>
        <p className="text-center font-mono text-7xl font-extrabold text-[#66fcf1]">2026</p>
        <p className="text-center text-lg uppercase tracking-[0.4em] text-white">Wrapped</p>
        <p className="mt-6 text-center text-sm text-[#8892a0]">Scroll down</p>
      </Card>

      <Card eyebrow="Turning up" title={`${num(y.played)} ${y.played === 1 ? "match" : "matches"}`}>
        {y.attendance && <Row label="Attendance" value={place(y.attendance)} />}
        <Row label="Record" value={`${y.wins}–${y.losses}`} />
        <Row label="Win rate" value={`${Math.round((100 * y.wins) / y.played)}%`} />
        <Row label="Best winning run" value={y.streak} />
        <Row label="Busiest month" value={y.month.name} note={`${y.month.played} played`} />
      </Card>

      {s && (
        <Card eyebrow="The grind" title="Your numbers">
          {s.totals.map((t) => (
            <Row key={t.label} label={t.label} value={num(t.value)} note={place(t)} />
          ))}
          <Row label="Flag time" value={`${num(s.flagMinutes)} min`} />
          <p className="text-center text-xs text-[#8892a0]">
            From {s.matches} matches with stats, June onwards{s.kd !== null && ` · K/D ${s.kd}`}
          </p>
        </Card>
      )}

      {s && s.styles.length > 0 && (
        <Card eyebrow="Pick your stance" title="Your style">
          {s.signature && (
            <div className="rounded-xl border border-[#45a29e] bg-[#1f2833]/80 p-4 text-center">
              <p className="text-xs uppercase tracking-wider text-[#8892a0]">Signature move</p>
              <p className="font-mono text-3xl font-bold text-white">{s.signature.label}</p>
              <p className="text-sm text-[#66fcf1]">
                {num(s.signature.count)} kills · {place(s.signature)}
              </p>
            </div>
          )}
          {s.styles.map((x) => (
            <Row key={x.label} label={x.label} value={num(x.count)} />
          ))}
        </Card>
      )}

      {(y.duo || y.regular || y.victim || y.nemesis) && (
        <Card eyebrow="Personal business" title="Your people">
          {y.duo && <Row label="Best duo" value={y.duo.name} note={`Won ${y.duo.wins} of ${y.duo.played} together`} />}
          {y.regular && <Row label="Most often with" value={y.regular.name} note={`${y.regular.played} matches`} />}
          {y.victim && <Row label="Favourite victim" value={y.victim.name} note={`Your kills first: ${duel(y.victim)}`} />}
          {y.nemesis && <Row label="Nemesis" value={y.nemesis.name} note={`Your kills first: ${duel(y.nemesis)}`} />}
          {y.returned && <Row label="Most returned" value={y.returned.name} note={`${num(y.returned.count)} returns`} />}
          {(y.victim || y.nemesis) && <p className="text-center text-xs text-[#8892a0]">Kill-by-kill data from 9 August</p>}
        </Card>
      )}

      {s && s.best.length > 0 && (
        <Card eyebrow="One match only" title="Your best">
          {s.best.map((b) => (
            <Row key={b.label} label={b.label} value={num(b.value)} />
          ))}
          <p className="text-center text-xs text-[#8892a0]">Each is a personal record, not all from one game</p>
        </Card>
      )}

      <Card eyebrow="GG" title="See you in 2027">
        <p className="text-center text-sm text-[#8892a0]">May your returns be clean and your pings low.</p>
      </Card>
    </main>
  )
}
