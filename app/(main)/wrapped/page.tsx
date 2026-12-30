import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "2026 Wrapped | Soracle",
  description: "A year of 6v6 capture the flag, in two minutes.",
}

export default function WrappedPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-8 text-center">
      <h1 className="text-2xl font-bold text-[#66fcf1]">2026 Wrapped</h1>
      <video
        className="h-[70vh] max-w-full rounded-xl border border-[#3d4855] bg-[#0b0c10]"
        style={{ aspectRatio: "9 / 16" }}
        src="/wrapped-2026.mp4"
        poster="/wrapped-2026.jpg"
        controls
        playsInline
        preload="metadata"
      />
      <p className="text-sm text-gray-400">
        Your own numbers are on your player profile, under the 2026 Wrapped button.
      </p>
    </main>
  )
}
