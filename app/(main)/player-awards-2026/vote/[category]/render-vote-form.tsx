"use client"

import { useState, useTransition } from "react"
import { Check, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { castRenderVote } from "../../award-actions"
import type { RenderNominee } from "../../award-categories"

export function RenderVoteForm({
  category,
  renders,
  initialSelectedId,
  initialComment,
}: {
  category: string
  renders: RenderNominee[]
  initialSelectedId: string | null
  initialComment: string
}) {
  const [selected, setSelected] = useState<string | null>(initialSelectedId)
  // Which cards are showing a live player instead of a thumbnail -- watching
  // one doesn't select it, so this is tracked separately from `selected`.
  const [playing, setPlaying] = useState<Set<string>>(new Set())
  const [comment, setComment] = useState(initialComment)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(!!initialSelectedId)
  const [isPending, startTransition] = useTransition()

  function handleSubmit() {
    if (!selected) return
    setError(null)
    startTransition(async () => {
      const result = await castRenderVote(category, selected, comment)
      if (result.success) {
        setSaved(true)
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {renders.map((render) => {
          const isSelected = selected === render.youtubeId
          const isPlaying = playing.has(render.youtubeId)
          return (
            <div
              key={render.youtubeId}
              className={cn(
                "rounded-lg border overflow-hidden transition",
                isSelected ? "border-[#66fcf1] shadow-[0_0_18px_rgba(102,252,241,0.2)]" : "border-[#3d4855]",
              )}
            >
              <div className="relative aspect-video bg-black">
                {isPlaying ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${render.youtubeId}?autoplay=1`}
                    title={render.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 h-full w-full"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying((prev) => new Set(prev).add(render.youtubeId))}
                    className="group absolute inset-0 h-full w-full"
                    aria-label={`Play ${render.title}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- external thumbnail, not worth next/image's optimizer */}
                    <img
                      src={`https://i.ytimg.com/vi/${render.youtubeId}/hqdefault.jpg`}
                      alt={render.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition group-hover:bg-black/10">
                      <Play className="h-10 w-10 text-white drop-shadow" fill="white" aria-hidden />
                    </span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelected(render.youtubeId)
                  setSaved(false)
                  setError(null)
                }}
                className={cn(
                  "w-full flex items-center justify-between gap-2 p-3 text-left text-sm font-semibold transition",
                  isSelected ? "bg-[#66fcf1]/10 text-white" : "bg-[#1f2833]/40 text-[#c5c6c7] hover:bg-[#1f2833]/70",
                )}
              >
                {render.title}
                <Check
                  className={cn("h-4 w-4 shrink-0 text-[#66fcf1]", isSelected ? "opacity-100" : "opacity-0")}
                  aria-hidden
                />
              </button>
            </div>
          )
        })}
      </div>

      <div>
        <label htmlFor="render-vote-comment" className="block text-xs font-bold uppercase tracking-[0.12em] text-[#8892a0] mb-2">
          Comment (optional)
        </label>
        <textarea
          id="render-vote-comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value)
            setSaved(false)
          }}
          rows={4}
          placeholder="Why this one? (optional)"
          className="w-full rounded-lg border border-[#3d4855] bg-[#1f2833]/40 p-3 text-sm text-[#c5c6c7] placeholder:text-[#8892a0]/60 focus:outline-none focus:border-[#66fcf1] resize-none"
        />
      </div>

      {error && <p className="text-sm text-[#ff4757] text-center">{error}</p>}

      <button
        type="button"
        disabled={!selected || isPending}
        onClick={handleSubmit}
        className="w-full rounded-lg bg-[#66fcf1] py-3 font-bold text-[#0b0c10] shadow-[0_0_18px_rgba(102,252,241,0.25)] transition hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed disabled:shadow-none"
      >
        {isPending ? "Saving…" : saved ? "Vote recorded — change anytime before voting closes" : "Submit vote"}
      </button>
    </div>
  )
}
