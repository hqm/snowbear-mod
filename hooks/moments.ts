/**
 * Two small, rare kindnesses: cocoa when the person works late, once a night,
 * and a count of what got done, said only at milestones. What they need to
 * remember is kept in the mod's store, so every session shares it.
 */

export type Tally = {
  /** Good turns since Snowbear started counting. */
  good: number
  /** Good turns that came right after the work had gone badly. */
  recoveries: number
  /** The night he last brought cocoa (see `nightOf`), so it is once a night. */
  cocoaNight: string
}

export const NO_TALLY: Tally = { good: 0, recoveries: 0, cocoaNight: '' }

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)

export function tallyFrom(kept: unknown): Tally {
  if (kept === null || typeof kept !== 'object') {
    return NO_TALLY
  }

  const k = kept as Record<string, unknown>

  return { good: count(k.good), recoveries: count(k.recoveries), cocoaNight: typeof k.cocoaNight === 'string' ? k.cocoaNight : '' }
}

/** The night a moment belongs to: 11pm and 2am of one night are the same night. */
export function nightOf(now: number): string {
  const d = new Date(now - 6 * 3_600_000)

  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** Late: from `lateHour` (local time) until 5 in the morning. 24 is never. */
export const isLate = (now: number, lateHour: number): boolean => {
  const hour = new Date(now).getHours()

  return lateHour < 24 && (hour >= lateHour || hour < 5)
}

const GOOD_MILESTONES = [25, 100, 250, 500, 1000, 2500, 5000]
const RECOVERY_MILESTONES = [5, 25, 50, 100, 250, 500]

/** A milestone, past the list, every 5000 good turns or every 500 turnarounds. */
export const isGoodMilestone = (n: number): boolean => GOOD_MILESTONES.includes(n) || (n > 5000 && n % 5000 === 0)
export const isRecoveryMilestone = (n: number): boolean =>
  RECOVERY_MILESTONES.includes(n) || (n > 500 && n % 500 === 0)

export const goodMilestoneLine = (n: number, pick: (lines: readonly string[]) => string): string =>
  pick([
    `Snowbear has been keeping count. ${n} things done since he started. He did not say anything before. He is saying it now.`,
    `${n} things done. Snowbear counted every one, quietly. He wanted you to know.`,
    `Snowbear kept a tally. ${n} good turns. Snowbear is proud. He will only say it once.`,
  ])

export const recoveryMilestoneLine = (n: number, pick: (lines: readonly string[]) => string): string =>
  pick([
    `Snowbear also counts the hard ones. ${n} times the work went badly, and you turned it around anyway.`,
    `${n} times now, things broke and you fixed them. Snowbear has been counting. That is not luck.`,
  ])

export const cocoaLine = (isRough: boolean, pick: (lines: readonly string[]) => string): string =>
  isRough
    ? pick([
        'It is late. Snowbear made cocoa. The bug will still be there in the morning. So will Snowbear.',
        'Late, and the work is stubborn. Snowbear brought cocoa. Stubborn things are easier after sleep.',
      ])
    : pick([
        'It is late. Snowbear made cocoa. Snowbear will not say go to bed. Snowbear is thinking it.',
        'Late work. Snowbear warmed some cocoa. Small sips. Then the next thing, or sleep.',
        'Snowbear made two cocoas. One is for you. The other is also for you.',
      ])

const S = 'stroke="#111827" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'

/** A mug of cocoa with marshmallows, steaming. */
export const COCOA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">
<style>.steam{animation:rise 3s ease-in-out infinite}.steam:nth-child(2){animation-delay:1s}.steam:nth-child(3){animation-delay:2s}
@keyframes rise{0%,100%{opacity:.2;transform:translateY(2px)}50%{opacity:.9;transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){.steam{animation:none}}</style>
<g fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round">
<path class="steam" d="M 46,30 q -5,-6 0,-12 q 5,-6 0,-12"/>
<path class="steam" d="M 57,30 q -5,-6 0,-12 q 5,-6 0,-12"/>
<path class="steam" d="M 68,30 q -5,-6 0,-12 q 5,-6 0,-12"/>
</g>
<ellipse cx="58" cy="90" rx="36" ry="6" fill="#e2e8f0" ${S}/>
<path d="M 80,48 q 18,0 18,15 q 0,15 -18,15" fill="none" stroke="#111827" stroke-width="9" stroke-linecap="round"/>
<path d="M 80,48 q 18,0 18,15 q 0,15 -18,15" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
<path d="M 34,36 H 82 V 78 Q 82,88 72,88 H 44 Q 34,88 34,78 Z" fill="#fff" ${S}/>
<path d="M 34,62 H 82" stroke="#60a5fa" stroke-width="5"/>
<ellipse cx="58" cy="37" rx="24" ry="5" fill="#7c4a2d" ${S}/>
<rect x="45" y="32" width="8" height="6" rx="2" fill="#fff" stroke="#111827" stroke-width="2" transform="rotate(-12 49 35)"/>
<rect x="58" y="31" width="8" height="6" rx="2" fill="#fff" stroke="#111827" stroke-width="2" transform="rotate(10 62 34)"/>
</svg>`

/** A card of tally marks, with the count under it. */
export function tallySvg(n: number): string {
  const group = (x: number): string =>
    `<path d="M ${x},24 V 56 M ${x + 8},24 V 56 M ${x + 16},24 V 56 M ${x + 24},24 V 56" stroke="#111827" stroke-width="3.5" stroke-linecap="round"/><path d="M ${x - 4},52 L ${x + 28},28" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">
<rect x="10" y="12" width="100" height="80" rx="6" fill="#fef9c3" ${S}/>
${group(24)}${group(68)}
<text x="60" y="82" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#111827">${n}</text>
</svg>`
}
