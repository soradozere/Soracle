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

export function AwardMedals({ playerName }: { playerName: string }) {
  const awards = awardsFor(playerName)
  if (!awards.length) return null

  return (
    <div className="mt-5 pt-5 border-t border-[#3d4855]">
      <span className="text-[10px] uppercase tracking-wider text-[#8892a0] font-bold">2026 Awards</span>
      <div className="flex flex-wrap gap-4 mt-3">
        {awards.map((a) => (
          <div key={a.title} className="w-32 flex flex-col items-center gap-2 text-center">
            <div className="relative w-24 h-32">
              <div
                className="absolute left-[22px] top-0 w-[52px] h-14"
                style={{
                  background: `linear-gradient(90deg, ${a.color} 0 30%, #e8ecf2 30% 70%, ${a.color} 70%)`,
                  clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)",
                }}
              />
              <div
                className="absolute left-1 top-10 w-[88px] h-[88px] rounded-full flex items-center justify-center"
                style={{
                  border: `5px double ${a.color}`,
                  background: "radial-gradient(circle at 35% 25%, #2a3441, #0a0e14)",
                  boxShadow: `0 0 16px ${a.color}66`,
                }}
              >
                <CategoryIcon icon={a.icon} color={a.color} className="w-12 h-12" />
              </div>
            </div>
            <span className="text-[11px] font-bold uppercase leading-tight text-white">{a.title}</span>
            <span className="text-[10px] font-mono font-bold tracking-[0.2em]" style={{ color: a.color }}>
              2026
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
