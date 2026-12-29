import { AWARD_CATEGORIES, CategoryIcon, categorySlug } from "@/app/(main)/player-awards-2026/award-categories"
import { awardSlugsFor } from "@/lib/player-awards-2026-winners"

// A player's 2026 awards, as header badges and as medals in the achievements
// panel. Medals are round with a ribbon so they never read as achievement crests.

function awardsFor(playerName: string) {
  const slugs = awardSlugsFor(playerName)
  return AWARD_CATEGORIES.filter((c) => slugs.includes(categorySlug(c.title)))
}

export function hasAwards(playerName: string) {
  return awardsFor(playerName).length > 0
}

export function AwardBadges({ playerName }: { playerName: string }) {
  return (
    <>
      {awardsFor(playerName).map((a) => (
        <div
          key={a.title}
          className="flex items-center gap-2 px-3 py-2 rounded-full border-2 bg-[#0b0c10] cursor-default"
          style={{
            borderColor: a.color,
            boxShadow: `0 0 12px ${a.color}33`,
            backgroundImage: "linear-gradient(110deg, #f5c54233, #ffffff30 45%, #f5c54222 60%, transparent)",
          }}
        >
          <CategoryIcon icon={a.icon} color={a.color} className="w-6 h-6" />
          <span className="text-xs font-bold text-[#e8ecf2]">{a.title} 2026</span>
        </div>
      ))}
    </>
  )
}

// A band of light crosses each disc in turn. Hidden when motion is reduced.
const GLINT_CSS = `
.award-glint{position:absolute;top:-30%;left:50%;width:14px;height:160%;margin-left:-7px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);pointer-events:none;transform:translateX(-70px) rotate(25deg);animation:awardGlint 4s ease-in-out infinite}
@keyframes awardGlint{0%,60%{transform:translateX(-70px) rotate(25deg)}85%,100%{transform:translateX(70px) rotate(25deg)}}
@media (prefers-reduced-motion:reduce){.award-glint{display:none}}
`

// Tiles for the front of the achievements strip, sized to match a crest.
export function AwardMedals({ playerName }: { playerName: string }) {
  const awards = awardsFor(playerName)
  if (!awards.length) return null

  return (
    <>
      <style>{GLINT_CSS}</style>
      {awards.map((a, i) => (
        <div key={a.title} className="shrink-0 snap-start w-[150px] h-[176px] flex flex-col items-center text-center">
          <div className="relative w-24 h-32 shrink-0">
            <div
              className="absolute left-[22px] top-0 w-[52px] h-14"
              style={{
                background: `linear-gradient(90deg, ${a.color} 0 30%, #e8ecf2 30% 70%, ${a.color} 70%)`,
                clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)",
              }}
            />
            <div
              className="absolute left-1 top-10 w-[88px] h-[88px] rounded-full overflow-hidden flex items-center justify-center"
              style={{
                border: `5px double ${a.color}`,
                background: "radial-gradient(circle at 35% 25%, #2a3441, #0a0e14)",
                boxShadow: `0 0 16px ${a.color}66`,
              }}
            >
              <CategoryIcon icon={a.icon} color={a.color} className="w-12 h-12" />
              <span aria-hidden className="award-glint" style={{ animationDelay: `${i * 0.35}s` }} />
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-bold uppercase leading-tight text-white">{a.title}</span>
          <span className="mt-1 text-[10px] font-mono font-bold tracking-[0.2em]" style={{ color: a.color }}>
            2026
          </span>
        </div>
      ))}
      <div aria-hidden className="shrink-0 self-stretch w-px bg-[#3d4855]" />
    </>
  )
}
