/**
 * Snowbear's two hobbies, off work: ships in bottles and a juniper bonsai.
 * He keeps to one at a time: the juniper, a stage every six weeks or so, until
 * it is grown; then a ship, the same way, until it is finished; then a month's
 * rest, and a new juniper. Kept in the mod's store, so it carries on across
 * sessions.
 */

export type Hobby = 'ship' | 'tree'

/** What he is on: the juniper, a ship, or a rest between the two. */
export type Turn = Hobby | 'rest'

export type Hobbies = {
  /** Sittings spent on ships, all of them. */
  ship: number
  /** Sittings spent on junipers, all of them. */
  tree: number
  /** The one he is working on now. */
  turn: Turn
  /** Whether he has not yet said where the one he is on stands. */
  fresh: boolean
  /** When his next update is due, in any session; 0 is at the next quiet spell. */
  nextAt: number
  /** When he last brought them up unprompted, in any session. */
  lastMentionAt: number
  /** The finished ships he gave the person, each named for what they got through. */
  shelf: Gift[]
}

export type Gift = { number: number; name: string; at: number }

/** Where a hobby stands: its stage (0 to 5) and, for ships, which ship. */
export type Progress = { hobby: Hobby; stage: number; number: number }

export const NO_HOBBIES: Hobbies = { ship: 0, tree: 0, turn: 'tree', fresh: true, nextAt: 0, lastMentionAt: 0, shelf: [] }
export const SITTINGS_PER_STAGE = 3
export const STAGES = 6
export const DAY_MS = 86_400_000
/** Days between updates, and the rest after a ship, unless the rules say otherwise. */
export const EVERY_DAYS = 42
export const REST_DAYS = 30

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)

/** What the store held, made whole: an older or broken value starts from nothing. */
export function hobbiesFrom(kept: unknown): Hobbies {
  if (kept === null || typeof kept !== 'object') {
    return NO_HOBBIES
  }

  const k = kept as Record<string, unknown>
  const time = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  const isTurn = k.turn === 'tree' || k.turn === 'ship' || k.turn === 'rest'
  // Before 0.17 the juniper grew for good past its last stage: the first one stops there.
  const tree = isTurn ? count(k.tree) : Math.min(count(k.tree), (STAGES - 1) * SITTINGS_PER_STAGE)
  const lastMentionAt = time(k.lastMentionAt)
  const isGrown = Math.floor(tree / SITTINGS_PER_STAGE) >= STAGES - 1

  return {
    ship: count(k.ship),
    tree,
    turn: isTurn ? (k.turn as Turn) : isGrown ? 'ship' : 'tree',
    fresh: isTurn ? k.fresh === true : true,
    // From an older version: the next update comes six weeks after his last mention.
    nextAt: isTurn ? time(k.nextAt) : lastMentionAt === 0 ? 0 : lastMentionAt + EVERY_DAYS * DAY_MS,
    lastMentionAt,
    shelf: Array.isArray(k.shelf)
      ? k.shelf.flatMap((g: unknown) => {
          const gift = g !== null && typeof g === 'object' ? (g as Record<string, unknown>) : {}

          return typeof gift.name === 'string' ? [{ number: count(gift.number), name: gift.name, at: time(gift.at) }] : []
        })
      : [],
  }
}

/** Ships finished so far: one whose masts are raised counts. */
export const finishedShips = (h: Hobbies): number => Math.floor((Math.floor(h.ship / SITTINGS_PER_STAGE) + 1) / STAGES)

/** The oldest finished ship not yet given, if any: he keeps it for the right day. */
export function shipToGive(h: Hobbies): number | undefined {
  const given = new Set(h.shelf.map(g => g.number))

  for (let n = 1; n <= finishedShips(h); n += 1) {
    if (!given.has(n)) {
      return n
    }
  }

  return undefined
}

const SHIP_NAMES = ['The Steady Paw', 'The Second Try', 'The Green Build', 'The Long Night', 'The Small Fix', 'The Quiet Win']

/** A ship's name from the model's reply, or one of his own where the reply will not do. */
export function shipName(reply: string, fallback: (names: readonly string[]) => string): string {
  const name = reply.trim().replace(/^["'“”]+|["'“”.!]+$/g, '').replace(/\s+/g, ' ')
  const isName = name !== '' && name.length <= 32 && name.split(' ').length <= 5 && !/[\n.:;!?]/.test(name)

  return isName ? name : fallback(SHIP_NAMES)
}

export const giftLine = (number: number, name: string): string =>
  `Snowbear finished ship number ${number}. It is yours. He named it ${name}, for what you just got through.`

/** Where a hobby stands. A finished ship, or a grown juniper, stays at its last stage until the next is begun. */
export function progressOf(h: Hobbies, hobby: Hobby): Progress {
  const steps = Math.floor(h[hobby] / SITTINGS_PER_STAGE)

  return { hobby, stage: steps % STAGES, number: Math.floor(steps / STAGES) + 1 }
}

/** `days`, give or take 15 percent, by `roll` (0 to 1). */
export const jittered = (days: number, roll: number): number => days * DAY_MS * (0.85 + 0.3 * roll)

/**
 * One update, due now: the one he is on moves a stage (or, the first time,
 * he says where it stands), and when it is done he moves on to the next.
 */
export function tend(h: Hobbies, now: number, everyDays: number, restDays: number, roll: number): { hobbies: Hobbies; progress: Progress } {
  const hobby: Hobby = h.turn === 'rest' ? 'tree' : h.turn
  const fresh = h.turn === 'rest' || h.fresh
  const isDone = progressOf(h, hobby).stage === STAGES - 1
  const steps = Math.floor(h[hobby] / SITTINGS_PER_STAGE)
  const tended: Hobbies = { ...h, [hobby]: fresh && !isDone ? h[hobby] : (steps + 1) * SITTINGS_PER_STAGE }
  const progress = progressOf(tended, hobby)
  const turn: Turn = progress.stage < STAGES - 1 ? hobby : hobby === 'tree' ? 'ship' : 'rest'

  return {
    progress,
    hobbies: {
      ...tended,
      turn,
      fresh: turn !== hobby,
      nextAt: now + jittered(turn === 'rest' ? restDays : everyDays, roll),
      lastMentionAt: now,
    },
  }
}

const CAPTION: Record<Hobby, readonly string[]> = {
  ship: ['hull carved', 'deck and cabin on', 'masts hinged to fold', 'rigging threaded', 'in the bottle, masts down', 'masts raised, finished'],
  tree: ['a cutting in a pot', 'first wire on', 'trunk bent', 'first pads forming', 'full canopy', 'moss laid, a tree now'],
}

export const caption = (p: Progress): string => CAPTION[p.hobby][p.stage] ?? ''

/** "Ship number 2", "The juniper" or "Juniper number 2". */
export const subject = (p: Progress): string =>
  p.hobby === 'ship' ? `Ship number ${p.number}` : p.number === 1 ? 'The juniper' : `Juniper number ${p.number}`

/** What he did in a quiet sitting, the stage it brought. */
export function sittingLine(p: Progress): string {
  if (p.hobby === 'ship') {
    return [
      `It was quiet. Snowbear started ship number ${p.number} and carved the hull. Snowbear can show it.`,
      'While it was quiet, Snowbear glued the cabin onto the deck. Small glue. Steady paw.',
      'Snowbear hinged the masts so they fold flat. Everything must fit through the neck of the bottle.',
      'Snowbear threaded the rigging. Forty knots. Snowbear did not count out loud.',
      'The ship is in the bottle. The masts are still down. Snowbear is waiting for a calm moment.',
      `Snowbear pulled the thread. The masts went up. Ship number ${p.number} is finished. Snowbear is keeping it for the right day. Now his paws rest for a while.`,
    ][p.stage] ?? 'Snowbear worked on the ship.'
  }

  return [
    p.number === 1
      ? 'Snowbear potted a juniper cutting. It does not look like much yet. It will.'
      : 'Snowbear potted a new juniper cutting. The old one is on the windowsill. It is doing fine.',
    'Snowbear put the first copper wire on the juniper. Gently. The tree did not object.',
    'The juniper trunk has its bend now. Snowbear is pleased. Quietly.',
    'Snowbear pinched new growth on the juniper. The pads are forming. Patience is working.',
    'The juniper has a full canopy. Snowbear trimmed three needles. Only three.',
    'Snowbear laid moss under the juniper. It is a tree now. Next, Snowbear starts a ship.',
  ][p.stage] ?? 'Snowbear tended the juniper.'
}

/** What the hobby is to him, so a quiet-spell line is not mistaken for the work. */
export const hobbyIntro = (hobby: Hobby): string =>
  hobby === 'ship'
    ? "Ships in bottles are Snowbear's hobby. He works on them when things are not busy."
    : "The juniper bonsai is Snowbear's hobby. He tends it when things are not busy."

/**
 * The one hobby he is on, in a sentence, and its picture. While he rests, the
 * ship he just finished; when the one he is on is done and the next not begun,
 * what comes next, with no picture yet.
 */
export function onNow(h: Hobbies): { hobby: Hobby; text: string; show: Progress[] } {
  if (h.turn === 'rest') {
    const p = progressOf(h, 'ship')

    return { hobby: 'ship', text: `Snowbear is resting his paws. ${subject(p)}: ${caption(p)}.`, show: [p] }
  }

  const p = progressOf(h, h.turn)

  if (p.stage === STAGES - 1) {
    const next = subject({ ...p, stage: 0, number: p.number + 1 })

    return { hobby: h.turn, text: `${next} is next. Snowbear has not started it yet.`, show: [] }
  }

  return { hobby: h.turn, text: `${subject(p)}: ${caption(p)}.`, show: [p] }
}

/** Both hobbies as they stand, as one sentence each. */
export const standing = (ps: readonly Progress[]): string =>
  ps.map(p => `${subject(p)}: ${caption(p)}.`).join(' ')

const S = 'stroke="#111827" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'
const THIN = 'stroke="#111827" stroke-width="1.4" stroke-linecap="round" fill="none"'
const svg = (body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100">${body}</svg>`

/** The ship at a stage: on the workbench (0 to 3), then in its bottle (4, 5). */
export function shipSvg(stage: number): string {
  const inBottle = stage >= 4
  const parts: string[] = []

  if (inBottle) {
    parts.push(
      `<rect x="22" y="78" width="12" height="9" rx="2" fill="#d6a96b" ${S}/>`,
      `<rect x="76" y="78" width="12" height="9" rx="2" fill="#d6a96b" ${S}/>`,
      `<path d="M 24,22 H 88 Q 98,22 98,32 V 40 H 112 V 60 H 98 V 68 Q 98,78 88,78 H 24 Q 8,78 8,50 Q 8,22 24,22 Z" fill="#e0f2fe" ${S}/>`,
      '<path d="M 12,64 Q 22,60 32,64 T 52,64 T 72,64 T 94,64 V 68 Q 94,74 88,74 H 24 Q 14,74 12,64 Z" fill="#93c5fd"/>',
    )
  } else {
    parts.push(
      `<path d="M 4,88 H 116" ${S} fill="none"/>`,
      `<rect x="44" y="68" width="6" height="20" fill="#d6a96b" ${S}/>`,
      `<rect x="64" y="68" width="6" height="20" fill="#d6a96b" ${S}/>`,
    )
  }

  parts.push(`<path d="M 28,58 H 84 L 77,68 H 35 Z" fill="#b45309" ${S}/>`)

  if (stage >= 1) {
    parts.push(`<rect x="50" y="51" width="14" height="7" fill="#fde68a" ${S}/>`)
  }

  if (stage >= 2 && stage <= 4) {
    parts.push('<path d="M 42,57 L 80,50 M 58,57 L 94,52" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>')
  }

  if (stage === 3 || stage === 4) {
    parts.push(`<path d="M 30,58 L 80,50 L 84,58 M 46,57 L 94,52" ${THIN}/>`)
  }

  if (stage === 4) {
    // The thread that raises the masts, out through the neck.
    parts.push(`<path d="M 94,52 Q 104,48 118,50" ${THIN}/>`)
  }

  if (stage === 5) {
    parts.push(
      '<path d="M 46,58 V 26 M 64,58 V 30" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>',
      `<path d="M 30,58 L 46,26 L 64,30 L 82,58" ${THIN}/>`,
      `<path d="M 39,33 Q 46,37 53,33 V 50 Q 46,54 39,50 Z" fill="#fff" ${S}/>`,
      `<path d="M 57,37 Q 64,41 71,37 V 52 Q 64,56 57,52 Z" fill="#fff" ${S}/>`,
      '<path d="M 46,26 L 55,28.5 L 46,31 Z" fill="#ef4444"/>',
      `<rect x="111" y="42" width="8" height="16" rx="2" fill="#d6a96b" ${S}/>`,
    )
  }

  if (inBottle) {
    parts.push('<path d="M 24,29 Q 44,26 66,28" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.9"/>')
  }

  return svg(parts.join(''))
}

/** The juniper at a stage, from a cutting (0) to a tree with moss (5). */
export function treeSvg(stage: number): string {
  const parts: string[] = []
  const trunk = (d: string, w: number): string =>
    `<path d="${d}" stroke="#111827" stroke-width="${w + 3}" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#92400e" stroke-width="${w}" stroke-linecap="round" fill="none"/>`
  const pad = (cx: number, cy: number, rx: number, ry: number): string =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#4ade80" stroke="#111827" stroke-width="2.5"/>`
  const bent = 'M 62,72 C 46,64 74,54 56,42'

  if (stage === 0) {
    parts.push(trunk('M 60,72 V 58', 2), pad(56, 56, 4, 2.5), pad(64, 54, 4, 2.5))
  } else if (stage === 1) {
    parts.push(
      trunk('M 60,72 C 56,66 64,62 60,52', 2.5),
      '<path d="M 57,69 L 63,66 M 57,64 L 63,61 M 58,59 L 63,56" stroke="#d97706" stroke-width="1.8" stroke-linecap="round"/>',
      pad(56, 51, 5, 3),
      pad(65, 49, 5, 3),
    )
  } else if (stage === 2) {
    parts.push(trunk(bent, 4), pad(52, 42, 6, 3.5), pad(62, 40, 6, 3.5))
  } else {
    const big = stage >= 4
    parts.push(
      trunk(bent, 4.5),
      trunk('M 57,59 L 40,54', 2.5),
      trunk('M 62,51 L 80,45', 2.5),
      pad(38, 52, big ? 16 : 10, big ? 8 : 5),
      pad(83, 43, big ? 16 : 10, big ? 8 : 5),
      pad(56, 34, big ? 18 : 9, big ? 10 : 5),
    )
  }

  if (stage === 5) {
    parts.push(
      `<path d="M 34,72 q 4,-5 8,0 q 4,-5 8,0 q 4,-5 8,0 M 66,72 q 4,-5 8,0" fill="#65a30d" ${S}/>`,
      `<ellipse cx="82" cy="70" rx="5" ry="3.5" fill="#94a3b8" ${S}/>`,
    )
  }

  parts.push(
    `<rect x="28" y="71" width="64" height="8" rx="2" fill="#c2410c" ${S}/>`,
    `<path d="M 32,79 H 88 L 82,92 H 38 Z" fill="#ea580c" ${S}/>`,
    `<path d="M 40,92 v 3 M 80,92 v 3" ${S}/>`,
  )

  return svg(parts.join(''))
}

export const pictureOf = (p: Progress): string => (p.hobby === 'ship' ? shipSvg(p.stage) : treeSvg(p.stage))

const escapeXml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A finished ship in its bottle, with a name plate on the stand. */
export function giftSvg(gift: Gift): string {
  // A long name is squeezed to the plate rather than run off it.
  const fit = gift.name.length > 15 ? ' textLength="74" lengthAdjust="spacingAndGlyphs"' : ''
  const plate = `<rect x="18" y="86" width="84" height="12" rx="2" fill="#fde68a" stroke="#111827" stroke-width="2"/><text x="60" y="95" text-anchor="middle"${fit} font-family="system-ui, sans-serif" font-size="7.5" font-weight="700" fill="#111827">${escapeXml(gift.name)}</text>`

  return shipSvg(5).replace('</svg>', `${plate}</svg>`)
}
