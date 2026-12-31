/**
 * Small, rare kindnesses: cocoa when the person works late, once a night, and
 * the Christmas and New Year's visits. What they need to remember is kept in
 * the mod's store, so every session shares it.
 */

export type Tally = {
  /** The night he last brought cocoa (see `nightOf`), so it is once a night. */
  cocoaNight: string
  /** The day he last brought cookies (see `dayOf`), so it is once a day. */
  cookieDay: string
  /** The last new year he celebrated (see `newYearOf`), so it is once a year. */
  newYear: number
  /** When he last brought the axe, so it stays rare. */
  axeAt: number
  /** The local day number (see `dayNumber`) he last offered a mint, so it is every couple of days. */
  mintDay: number
}

export const NO_TALLY: Tally = { cocoaNight: '', cookieDay: '', newYear: 0, axeAt: 0, mintDay: 0 }

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)

export function tallyFrom(kept: unknown): Tally {
  if (kept === null || typeof kept !== 'object') {
    return NO_TALLY
  }

  const k = kept as Record<string, unknown>

  const text = (v: unknown): string => (typeof v === 'string' ? v : '')

  return {
    cocoaNight: text(k.cocoaNight),
    cookieDay: text(k.cookieDay),
    newYear: count(k.newYear),
    axeAt: count(k.axeAt),
    mintDay: count(k.mintDay),
  }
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

/** The local day as a count of days, so days apart can be subtracted. */
export const dayNumber = (now: number): number => {
  const d = new Date(now)

  return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000)
}

/** Evening, by local time: from 5pm until `lateHour`, when cocoa takes over. */
export const isEvening = (now: number, lateHour: number): boolean => {
  const hour = new Date(now).getHours()

  return hour >= 17 && hour < Math.min(lateHour, 23)
}

/** Whether a mint is due: in the evening, `everyDays` days at least since the last. 0 is never. */
export const isMintDue = (now: number, lastMintDay: number, everyDays: number, lateHour: number): boolean =>
  everyDays > 0 && isEvening(now, lateHour) && (lastMintDay === 0 || dayNumber(now) - lastMintDay >= everyDays)

export const MINT_LINES = [
  'Evening. Snowbear brought a dish of pink Canada mints. Wintergreen. Take one.',
  'Snowbear has pink Canada mints. They are chalky. That is how they should be.',
  'It is evening. Snowbear found the pink mints. Snowbear only had one. Two.',
  'A pink Canada mint, for the evening. Snowbear keeps them for this.',
]

export const MINT_TAKEN = [
  'Snowbear also has one. Wintergreen. A quiet crunch.',
  'One mint taken. The dish is still mostly mints.',
  'Snowbear will keep the rest for another evening. Most of the rest.',
]

/** A small dish of pink Canada mints; `isTaken` leaves one gone, with a little pink dust. */
export function mintsSvg(isTaken: boolean): string {
  const mint = (cx: number, cy: number): string =>
    `<ellipse cx="${cx}" cy="${cy + 3}" rx="13" ry="7" fill="#e879a9" stroke="#111827" stroke-width="2"/><ellipse cx="${cx}" cy="${cy}" rx="13" ry="7" fill="#fbcfe8" stroke="#111827" stroke-width="2"/><ellipse cx="${cx}" cy="${cy}" rx="8" ry="4" fill="none" stroke="#f9a8d4" stroke-width="1.6"/>`
  const dust = '<circle cx="70" cy="51" r="1.5" fill="#f472b6"/><circle cx="76" cy="49" r="1.2" fill="#f472b6"/><circle cx="74" cy="54" r="1.1" fill="#f472b6"/>'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">
<ellipse cx="60" cy="68" rx="52" ry="20" fill="#e2e8f0" stroke="#111827" stroke-width="3"/>
<ellipse cx="60" cy="64" rx="42" ry="13" fill="#f8fafc"/>
${mint(50, 50)}${isTaken ? dust : mint(73, 50)}${mint(61, 39)}${mint(37, 62)}${mint(83, 62)}${mint(60, 67)}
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
  'Snowbear made that one carefully. It is a cookie.',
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
/** A Santa hat, with costume reindeer antlers on a headband under its brim, in the bear's coordinates. */
export const SANTA_HAT = `<g>
<path d="M 226,112 C 236,62 300,34 356,44 C 386,50 404,70 400,96 L 374,112 Z" fill="#dc2626" stroke="#111827" stroke-width="5.5" stroke-linejoin="round"/>
<path d="M 236,112 C 228,82 212,58 196,30 M 221,74 L 242,52 M 207,50 L 222,28" fill="none" stroke="#111827" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M 236,112 C 228,82 212,58 196,30 M 221,74 L 242,52 M 207,50 L 222,28" fill="none" stroke="#a16207" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M 364,112 C 372,82 388,58 404,30 M 379,74 L 358,52 M 393,50 L 378,28" fill="none" stroke="#111827" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M 364,112 C 372,82 388,58 404,30 M 379,74 L 358,52 M 393,50 L 378,28" fill="none" stroke="#a16207" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="212" y="100" width="176" height="26" rx="13" fill="#fff" stroke="#111827" stroke-width="5.5"/>
<circle cx="402" cy="100" r="14" fill="#fff" stroke="#111827" stroke-width="5"/>
</g>`

/** The bear wearing the hat and antlers: drawn last, the frame raised to fit them. */
export const withHat = (bear: string): string =>
  bear.replace('viewBox="180 76 240 224" width="240" height="224"', 'viewBox="180 16 240 284" width="240" height="284"').replace(/<\/svg>\s*$/, `${SANTA_HAT}</svg>`)

/** New Year's Eve, by local time: all of December 31, and the small hours after midnight. */
export const isNewYearsEve = (now: number): boolean => {
  const d = new Date(now)

  return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() < 5)
}

/** The year being welcomed: next year before midnight, this year after it. */
export const newYearOf = (now: number): number => {
  const d = new Date(now)

  return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()
}

export function newYearLine(now: number, pick: (lines: readonly string[]) => string): string {
  const year = newYearOf(now)

  if (new Date(now).getMonth() === 0) {
    return `It is ${year}. Snowbear stayed up. Happy new year. The confetti was his idea.`
  }

  return pick([
    `It is the last day of ${year - 1}. Snowbear brought confetti. He will throw it at midnight. Or now. Now is fine.`,
    `New Year's Eve. Snowbear put on the hat. ${year - 1} had good work in it. ${year} will too.`,
    `Snowbear hung a banner for ${year}. He measured it twice. It is straight.`,
  ])
}

const CONFETTI_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899']

/** Pieces of confetti, falling gently, placed by a fixed pattern so every drawing is the same. */
function confetti(
  x0: number,
  y0: number,
  width: number,
  height: number,
  n: number,
  scale: number,
  isClear: (x: number, y: number) => boolean = () => true,
): string {
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + ((i * 37) % 100) / 100 * width
    const y = y0 + ((i * 53) % 100) / 100 * height

    if (!isClear(x, y)) {
      return ''
    }

    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    const turn = (i * 47) % 180
    const piece =
      i % 3 === 0
        ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.2 * scale).toFixed(1)}" fill="${color}"/>`
        : `<rect x="${(x - 1.5 * scale).toFixed(1)}" y="${(y - 3 * scale).toFixed(1)}" width="${(3 * scale).toFixed(1)}" height="${(6 * scale).toFixed(1)}" rx="1" fill="${color}" transform="rotate(${turn} ${x.toFixed(1)} ${y.toFixed(1)})"/>`

    return `<g class="fall" style="animation-delay:${((i % 5) * 0.6).toFixed(1)}s">${piece}</g>`
  }).join('')
}

const FALL = '<style>.fall{animation:fall 3s ease-in-out infinite}@keyframes fall{0%,100%{transform:translateY(0)}50%{transform:translateY(6px)}}@media (prefers-reduced-motion:reduce){.fall{animation:none}}</style>'

/** A party hat, striped, with a pom-pom, drawn over the bear in its own coordinates. */
export const PARTY_HAT = `<g>
<path d="M 254,116 L 300,34 L 346,116 Z" fill="#3b82f6" stroke="#111827" stroke-width="5.5" stroke-linejoin="round"/>
<path d="M 289,54 L 311,54 M 278,74 L 322,74 M 267,94 L 333,94" stroke="#fde047" stroke-width="7"/>
<path d="M 254,116 L 300,34 L 346,116" fill="none" stroke="#111827" stroke-width="5.5" stroke-linejoin="round"/>
<circle cx="300" cy="32" r="12" fill="#f472b6" stroke="#111827" stroke-width="5"/>
</g>`

/** The bear in a party hat, with confetti around him. */
export const withPartyHat = (bear: string): string =>
  bear
    .replace('viewBox="180 76 240 224" width="240" height="224"', 'viewBox="180 14 240 286" width="240" height="286"')
    // None on his face or his hat.
    .replace(
      /<\/svg>\s*$/,
      `${FALL}${PARTY_HAT}${confetti(186, 24, 228, 266, 26, 2.2, (x, y) => !(x > 240 && x < 360 && y < 200))}</svg>`,
    )

/** A banner for the new year, with bunting, streamers and confetti. */
export function newYearSvg(year: number): string {
  const flags = Array.from({ length: 7 }, (_, i) => {
    const x = 8 + i * 15

    return `<path d="M ${x},10 L ${x + 15},10 L ${x + 7.5},24 Z" fill="${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}" stroke="#111827" stroke-width="1.5" stroke-linejoin="round"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">${FALL}
<path d="M 4,10 Q 60,16 116,10" fill="none" stroke="#111827" stroke-width="2"/>${flags}
<rect x="14" y="36" width="92" height="38" rx="6" fill="#1e293b" stroke="#111827" stroke-width="3"/>
<text x="60" y="51" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="#fde047">HAPPY</text>
<text x="60" y="68" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="800" fill="#fff">${year}</text>
<path d="M 10,40 q 6,8 0,16 q -6,8 0,16 q 6,8 0,14" fill="none" stroke="#ec4899" stroke-width="3" stroke-linecap="round"/>
<path d="M 110,40 q -6,8 0,16 q 6,8 0,16 q -6,8 0,14" fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/>
${confetti(10, 76, 100, 20, 14, 1)}
</svg>`
}

/** A wood axe, its handle under his right paw and its head over his shoulder, in the bear's coordinates. */
export const AXE = `<g>
<path d="M 352,284 L 400,142" stroke="#111827" stroke-width="13" stroke-linecap="round"/>
<path d="M 352,284 L 400,142" stroke="#b45309" stroke-width="7" stroke-linecap="round"/>
<path d="M 390,150 L 398,126 L 424,134 C 438,124 452,124 458,128 C 460,148 452,170 440,180 C 436,172 426,166 416,164 Z" fill="#cbd5e1" stroke="#111827" stroke-width="5" stroke-linejoin="round"/>
<path d="M 452,136 C 452,150 448,162 440,170" fill="none" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
</g>`

/** The bear holding his axe: drawn behind the right paw, so the paw grips it. */
export const withAxe = (bear: string): string =>
  bear
    .replace('viewBox="180 76 240 224" width="240" height="224"', 'viewBox="180 76 290 224" width="290" height="224"')
    .replace('<g class="paw">', `${AXE}<g class="paw">`)

/** When many things have gone wrong, rarely, he brings the axe and offers to help. */
export const axeLine = (pick: (lines: readonly string[]) => string): string =>
  pick([
    'Many bugs today. Snowbear brought his axe. Snowbear can help.',
    'Snowbear counted the errors. Too many. Snowbear is here, with the axe. Say the word.',
    'The bugs have multiplied. Snowbear does not panic. Snowbear brings the axe. Shall Snowbear help.',
  ])

/** What he asks Claude to do when the person accepts his help. */
export const AXE_PROMPT =
  'Snowbear is helping with the bugs. Stop and take stock: list every error and failure from this session, ' +
  'group the ones that share a cause, and find the root cause of each group. Then fix them one at a time, ' +
  'smallest and most certain first, running the relevant check after each fix. Report what was fixed and what remains.'
