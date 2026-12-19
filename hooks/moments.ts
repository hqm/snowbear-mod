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
  /** The day he last brought cookies (see `dayOf`), so it is once a day. */
  cookieDay: string
}

export const NO_TALLY: Tally = { good: 0, recoveries: 0, cocoaNight: '', cookieDay: '' }

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)

export function tallyFrom(kept: unknown): Tally {
  if (kept === null || typeof kept !== 'object') {
    return NO_TALLY
  }

  const k = kept as Record<string, unknown>

  const text = (v: unknown): string => (typeof v === 'string' ? v : '')

  return { good: count(k.good), recoveries: count(k.recoveries), cocoaNight: text(k.cocoaNight), cookieDay: text(k.cookieDay) }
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

/** The days around Christmas, by local date: three before, the day, and one after. */
export const isFestive = (now: number): boolean => {
  const d = new Date(now)

  return d.getMonth() === 11 && d.getDate() >= 22 && d.getDate() <= 26
}

/** The local day, for once-a-day things. */
export const dayOf = (now: number): string => {
  const d = new Date(now)

  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function cookieLine(now: number, pick: (lines: readonly string[]) => string): string {
  const date = new Date(now).getDate()

  if (date === 25) {
    return 'Merry Christmas. Snowbear baked cookies and wore the hat. Both are for you.'
  }

  if (date === 26) {
    return 'Snowbear baked one more tray. Christmas is over. The cookies are not.'
  }

  return pick([
    'Snowbear baked cookies. Sugar stars and gingerbread. Take one. Take two. Snowbear is not counting.',
    'It is almost Christmas. Snowbear baked cookies. The gingerbread bears are not self-portraits.',
    'Snowbear made a tray of cookies. The work can wait one cookie.',
  ])
}

export const TAKEN = [
  'Good choice. Snowbear made that one carefully.',
  'Snowbear saved the one with the most frosting. You found it.',
  'One cookie taken. Snowbear approves. The rest are also for you.',
]

/** A tray of Christmas cookies; `isTaken` leaves one gone, with crumbs. */
export function cookiesSvg(isTaken: boolean): string {
  const sprinkles = (cx: number, cy: number): string =>
    `<path d="M ${cx - 5},${cy - 3} l 3,1 M ${cx + 3},${cy - 4} l 1,3 M ${cx - 2},${cy + 4} l 3,-1 M ${cx + 5},${cy + 2} l -1,3" stroke-width="2" stroke-linecap="round" stroke="#dc2626"/>`
  const sugar = (cx: number, cy: number): string =>
    `<circle cx="${cx}" cy="${cy}" r="11" fill="#fde68a" stroke="#111827" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="7.5" fill="#fff"/>${sprinkles(cx, cy)}`
  const star = (cx: number, cy: number): string => {
    const points = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 === 0 ? 12 : 5.5
      const a = (Math.PI / 5) * i - Math.PI / 2

      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`
    })

    return `<polygon points="${points.join(' ')}" fill="#fcd34d" stroke="#111827" stroke-width="2.5" stroke-linejoin="round"/>`
  }
  // A gingerbread bear: round ears, a round head, two dots and a smile of icing.
  const gingerbread = (cx: number, cy: number): string =>
    `<circle cx="${cx - 8}" cy="${cy - 8}" r="4.5" fill="#b45309" stroke="#111827" stroke-width="2.5"/><circle cx="${cx + 8}" cy="${cy - 8}" r="4.5" fill="#b45309" stroke="#111827" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="11" fill="#b45309" stroke="#111827" stroke-width="2.5"/><circle cx="${cx - 4}" cy="${cy - 2}" r="1.6" fill="#fff"/><circle cx="${cx + 4}" cy="${cy - 2}" r="1.6" fill="#fff"/><path d="M ${cx - 4},${cy + 4} Q ${cx},${cy + 7} ${cx + 4},${cy + 4}" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
  const crumbs = '<circle cx="84" cy="64" r="1.6" fill="#b45309"/><circle cx="89" cy="60" r="1.2" fill="#b45309"/><circle cx="80" cy="59" r="1.1" fill="#b45309"/>'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">
<ellipse cx="60" cy="66" rx="54" ry="24" fill="#cbd5e1" stroke="#111827" stroke-width="3"/>
<ellipse cx="60" cy="62" rx="46" ry="18" fill="#e2e8f0"/>
${sugar(32, 58)}${star(58, 50)}${gingerbread(60, 72)}${isTaken ? crumbs : gingerbread(84, 60)}${sugar(36, 76)}${star(86, 78)}
</svg>`
}

/** Snowbear's Santa hat, drawn over the bear's own SVG in its coordinates. */
export const SANTA_HAT = `<g>
<path d="M 226,112 C 236,62 300,34 356,44 C 386,50 404,70 400,96 L 374,112 Z" fill="#dc2626" stroke="#111827" stroke-width="5.5" stroke-linejoin="round"/>
<circle cx="402" cy="100" r="14" fill="#fff" stroke="#111827" stroke-width="5"/>
<rect x="212" y="100" width="176" height="26" rx="13" fill="#fff" stroke="#111827" stroke-width="5.5"/>
</g>`

/** The bear wearing the hat: the hat drawn last, the frame raised to fit it. */
export const withHat = (bear: string): string =>
  bear.replace('viewBox="180 76 240 224" width="240" height="224"', 'viewBox="180 30 240 270" width="240" height="270"').replace(/<\/svg>\s*$/, `${SANTA_HAT}</svg>`)
