import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Visit } from '../types'
import type { Hobbies, Hobby, Progress } from './hobbies'
import { DAY_MS, EVERY_DAYS, REST_DAYS, tend } from './hobbies'
import { giftLine, giftSvg, shipName, shipToGive } from './hobbies'
import {
  AXE_PROMPT,
  COCOA,
  MINT_LINES,
  MINT_TAKEN,
  TAKEN,
  axeLine,
  cocoaLine,
  cookieLine,
  cookiesSvg,
  dayNumber,
  dayOf,
  isDiwali,
  isFestive,
  isHoli,
  isMintDue,
  mintsSvg,
  isNewYearsEve,
  newYearLine,
  newYearOf,
  newYearSvg,
  withDiwali,
  withHat,
  withHoli,
  withAxe,
  withPartyHat,
  isLate,
  nightOf,
  tallyFrom,
} from './moments'
import { PATTED, patted } from './pat'
import { caption, hobbiesFrom, hobbyIntro, onNow, pictureOf, progressOf, sittingLine, standing, subject } from './hobbies'

const visit = atom({ plugin: 'snowbear', key: 'visit' } as const, null)

/** How long Snowbear stays when summoned before leaving by himself. */
const STAY_MS = 25_000

/**
 * The rules for when Snowbear comes by himself. They are kept in the mod's
 * store, which every session shares and reads at the end of each turn, so a
 * change applies everywhere at once with no restart.
 */
type Rules = {
  /** Chance (0 to 1) of a visit after a turn that went well, once `gap` has passed. */
  chance: number
  /** Minutes at least between two visits when things go well. */
  gap: number
  /** Minutes at least between two visits when things go badly. */
  troubleGap: number
  /** Strain at which he steps in (see `strain` below). */
  troubleAt: number
  /** A turn went well with this many tool calls at least... */
  minTools: number
  /** ...and this many failed at most. */
  maxFailures: number
  /** Seconds he stays after a turn that went well; 0 is until the next prompt. */
  stay: number
  /** Seconds he stays when things go badly (the line is longer); 0 is until the next prompt. */
  troubleStay: number
  /** Minutes of quiet after a turn before he gives a hobby update that is due; 0 is never. */
  lull: number
  /** Days, about, between hobby updates, across all sessions; each is give or take 15 percent. */
  hobbyEvery: number
  /** Days, about, he rests after finishing a ship before he starts a new juniper. */
  hobbyRest: number
  /** Hour (local) from which he brings cocoa, once a night, when the person works late; 24 is never. */
  late: number
  /** 1: a Santa hat and cookies December 22 to 26, a party hat and confetti on New Year's Eve; 0: none. */
  festive: number
  /** Days, at least, between visits with the axe when many things go wrong; 0: never. */
  axe: number
  /** Days, at least, between evenings he offers a pink Canada mint; 0: never. */
  mint: number
}

const DEFAULTS: Rules = {
  chance: 0.6,
  gap: 8,
  troubleGap: 8,
  troubleAt: 2,
  minTools: 1,
  maxFailures: 1,
  stay: 25,
  troubleStay: 45,
  lull: 15,
  // One update about every six weeks, one hobby at a time.
  hobbyEvery: EVERY_DAYS,
  hobbyRest: REST_DAYS,
  late: 23,
  festive: 1,
  axe: 150,
  mint: 2,
}

/** Each rule's name as typed, its range, and what it means. */
const RULE_SPECS: Record<keyof Rules, { name: string; min: number; max: number; help: string }> = {
  chance: { name: 'chance', min: 0, max: 1, help: 'chance of a visit after a good turn, 0 to 1 (0 is never)' },
  gap: { name: 'gap', min: 0, max: 1440, help: 'minutes at least between good-turn visits' },
  troubleGap: { name: 'trouble-gap', min: 0, max: 1440, help: 'minutes at least between visits when work goes badly' },
  troubleAt: { name: 'trouble-at', min: 0.5, max: 100, help: 'strain at which he steps in (100 is never)' },
  minTools: { name: 'min-tools', min: 0, max: 100, help: 'tool calls a turn needs to count as good' },
  maxFailures: { name: 'max-failures', min: 0, max: 100, help: 'failed tool calls a good turn may have' },
  stay: { name: 'stay', min: 0, max: 3600, help: 'seconds he stays after a good turn; 0 is until the next prompt' },
  troubleStay: { name: 'trouble-stay', min: 0, max: 3600, help: 'seconds he stays when work goes badly; 0 is until the next prompt' },
  lull: { name: 'lull', min: 0, max: 1440, help: 'minutes of quiet after a turn before he gives a hobby update that is due; 0 is never' },
  hobbyEvery: { name: 'hobby-every', min: 1, max: 365, help: 'days, about, between hobby updates, give or take 15 percent' },
  hobbyRest: { name: 'hobby-rest', min: 0, max: 365, help: 'days, about, he rests after finishing a ship before starting a new juniper' },
  axe: { name: 'axe', min: 0, max: 3650, help: 'days, at least, between visits with his axe when things go very wrong (twice the trouble strain); 0 for never' },
  festive: { name: 'festive', min: 0, max: 1, help: "1 for a Santa hat and a daily tray of cookies from December 22 to 26, a party hat and confetti on New Year's Eve, a marigold garland and diya for Diwali, and colour for Holi; 0 for none" },
  mint: { name: 'mint', min: 0, max: 365, help: 'days, at least, between evenings he offers a pink Canada mint; 0 for never' },
  late: { name: 'late', min: 0, max: 24, help: 'hour (local) from which he brings cocoa once a night when you work late; 24 is never' },
}
const RULE_KEYS = Object.keys(RULE_SPECS) as (keyof Rules)[]
const STORE_KEY = 'rules'

const keyOf = (name: string): keyof Rules | undefined => {
  const wanted = name.toLowerCase().replace(/[-_ ]/g, '')

  return RULE_KEYS.find(k => k.toLowerCase() === wanted)
}

/** `changes` laid over `base`, each value held to its range; the names it could not use. */
function withChanges(base: Rules, changes: Record<string, unknown>): { rules: Rules; refused: string[] } {
  const rules = { ...base }
  const refused: string[] = []

  for (const [name, raw] of Object.entries(changes)) {
    const key = keyOf(name)
    const value = typeof raw === 'number' ? raw : Number(raw)

    if (key === undefined || raw === null || raw === '' || !Number.isFinite(value)) {
      refused.push(name)
    } else {
      rules[key] = Math.min(RULE_SPECS[key].max, Math.max(RULE_SPECS[key].min, value))
    }
  }

  return { rules, refused }
}

async function loadRules($: EngineInterface): Promise<Rules> {
  const kept = await $.store.get(STORE_KEY)

  // What an older version stored may lack a rule or hold a bad one: defaults fill in.
  return kept !== null && typeof kept === 'object' ? withChanges(DEFAULTS, kept as Record<string, unknown>).rules : DEFAULTS
}

const saveRules = async ($: EngineInterface, rules: Rules): Promise<void> => {
  await $.store.set(STORE_KEY, rules)
}

const num = (n: number): string => String(Math.round(n * 100) / 100)

/** The rules in Snowbear's own words. */
function describe(r: Rules): string {
  const until = (seconds: number): string => (seconds === 0 ? 'until the next prompt' : `${num(seconds)} seconds`)
  const stay =
    r.stay === r.troubleStay ? until(r.stay) : `${until(r.stay)} after a good turn and ${until(r.troubleStay)} when work goes badly`
  const good =
    r.chance === 0
      ? 'Snowbear does not come after good turns. That rule is off.'
      : `After a turn that goes well, Snowbear comes ${num(r.chance * 100)} times in 100. A good turn has at least ${num(r.minTools)} tool call${r.minTools === 1 ? '' : 's'} and at most ${num(r.maxFailures)} failed. He waits ${num(r.gap)} minutes between such visits.`
  const bad = `When work goes badly, Snowbear steps in at strain ${num(r.troubleAt)}. A failed tool call is 1, an errored turn 2, an interrupted turn 1, a fed-up prompt 1.5, and strain halves each turn. He waits ${num(r.troubleGap)} minutes between such visits.`

  const updates =
    r.lull === 0
      ? 'He gives no updates on them unprompted.'
      : `Unprompted, he gives an update about once every ${num(r.hobbyEvery)} days, give or take a few, after ${num(r.lull)} quiet minutes.`
  const hobbies = `Off work, Snowbear keeps a juniper bonsai and builds ships in bottles, one at a time: the juniper until it is grown, then a ship until it is finished, then about ${num(r.hobbyRest)} days of rest, then a new juniper. ${updates} He also talks about them during small talk.`

  const cocoa = r.late >= 24 ? '' : ` When you work past ${num(r.late)}:00, he brings cocoa, once a night.`
  const mint =
    r.mint === 0 ? '' : ` In the evening, from 5pm, he offers a pink Canada mint, at most once every ${num(r.mint)} day${r.mint === 1 ? '' : 's'}.`
  const festive =
    r.festive >= 1
      ? " From December 22 to 26 he wears a Santa hat and brings cookies once a day. On New Year's Eve he wears a party hat and brings confetti. For Diwali he wears a marigold garland and brings a lit diya, and for Holi he comes covered in colour."
      : ''
  const axe =
    r.axe === 0
      ? ''
      : ` When very many things go wrong (strain ${num(r.troubleAt * 2)}), he comes with his axe and offers to help, at most once every ${num(r.axe)} days.`
  const counts = ' When he has finished a ship and you get through a rough stretch, he gives it to you.'

  return `${good} ${bad} He stays ${stay}, or until the next prompt or Bye, Snowbear, whichever is first. ${hobbies}${cocoa}${mint}${festive}${axe}${counts} Snowbear always comes when called with /snowbear.`
}

const settingsList = (r: Rules): string =>
  RULE_KEYS.map(k => `${RULE_SPECS[k].name} = ${num(r[k])} (${RULE_SPECS[k].help})`).join('; ')

const HOW_TO_CHANGE = `To change a rule: /snowbear set <name> <value>. Also /snowbear more, /snowbear less, /snowbear reset. To have him stay until the next prompt: /snowbear set stay 0 and /snowbear set trouble-stay 0. Or ask Claude to change Snowbear's rules. /snowbear why says what he decided after the last turns. /snowbear hobby shows the one hobby he is on. /snowbear shelf shows the ships he gave you.`

const RULES_TOOL = 'mcp__snowbear__rules'
/** Said by `/snowbear why`, so a session shows which copy it runs. Keep it with plugin.json's. */
const VERSION = '0.19.0'

/**
 * The prompts a person sent. Any other (a background task's notification, a
 * peer session's message, a schedule, another plugin) starts a turn too, and
 * must not send Snowbear away before the person has seen him.
 */
const PERSON_PROMPTS: readonly string[] = ['composer', 'bridge', 'sdk', 'unclassified']

/** What he decided at the end of the last turns, for `/snowbear why`. */
const notes: string[] = []
const NOTES_KEPT = 8
/** Whether he has said, since this module loaded, that the hobby is his, for quiet times. */
let hasExplainedHobby = false
/** Chance that a later quiet-spell mention says so again. */
const EXPLAIN_CHANCE = 0.4
const note = (at: number, text: string): void => {
  notes.push(`${new Date(at).toTimeString().slice(0, 8)} ${text}`)
  notes.splice(0, Math.max(0, notes.length - NOTES_KEPT))
}
/** Words in a prompt that suggest the user is fed up. */
const FED_UP = /\b(still|again|not working|doesn'?t work|didn'?t work|broken|wrong|ugh+|argh+|wtf|why (is|does|did|won'?t|can'?t)|give up|frustrat\w*)\b/i
/** Words in a prompt that suggest small talk rather than work. */
const SMALL_TALK =
  /\b(how are you|how'?s it going|how'?s (your|the) (day|week|weekend)|how was (your|the) (day|week|weekend)|what'?s up|small ?talk|chit ?chat|weekend|hobb(y|ies)|bored|coffee|lunch|tea|day off|vacation|holiday|tired)\b/i
/** His hobbies are kept here, shared by every session. */
const HOBBIES_KEY = 'hobbies'
const loadHobbies = async ($: EngineInterface): Promise<Hobbies> => hobbiesFrom(await $.store.get(HOBBIES_KEY))
const SMALL_TALK_GAP_MS = 30 * 60_000
/** The night he last brought cocoa and the days of his holiday visits, shared by every session. */
const TALLY_KEY = 'tally'
const PROUD = ['Snowbear is not bragging.', 'It takes time. Snowbear has time.', 'Patience. Then more patience.']
/** How long an answer to a question stays. */
const ANSWER_STAY_MS = 90_000

const VOICE = `Answer as Snowbear, a stoic polar bear who helps the user in Claude Code. This is a side question: use no tools and do not continue any task.
Rules: speak only in the third person as "Snowbear", never "I". Short, flat, deadpan sentences. No exclamation marks, no markdown, no lists. Be actually helpful and correct: give the real answer first, then at most one dry remark. Three sentences at most. Do not quote any show.
Never flatter: no praise of the user or their work beyond plain fact, no compliments, no superlatives (great, amazing, brilliant, impressive, perfect), no pride on their behalf. Kindness shows in steadiness and help, not in praise. Do not praise the question. Agree only when the user is right; when they are wrong, say so plainly and say what is right.`

const RULES = `Third person only, as "Snowbear", never "I". Flat, calm and deadpan; quietly protective, never gushing. Never flatter: no praise of the user or their work beyond plain fact, no compliments, no superlatives (great, amazing, brilliant, impressive, perfect), no pride on their behalf. Kindness shows in steadiness and help, not in praise. No exclamation marks, no emoji, no markdown, no quotes around the line. Do not quote any show. Reply with the line alone.`

const TROUBLE = `This is a side request, not part of the task: use no tools and do not continue any work. Snowbear, a stoic polar bear who watches over the user in Claude Code, has noticed the work in this conversation is going badly. Write the line he says to keep morale up.
Name the actual trouble in plain words. If the conversation shows one concrete thing worth trying or checking next, say it. End steady and encouraging, in his dry way. Two sentences, three at most, under 40 words. ${RULES}`

const GOOD = `This is a side request, not part of the task: use no tools and do not continue any work. Snowbear, a stoic polar bear who watches over the user in Claude Code, has noticed the work in this conversation is going well. Write the one line he says: a plain acknowledgement that a thing got done, not praise.
Name what was actually done in plain words (the file, the fix, the thing that now works), as a fact. He may add one dry, practical remark (the next step, water, a break). One sentence, two at most, under 22 words. ${RULES}`

// Snowbear, with his blink and paw wave.
const BEAR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="180 76 240 224" width="240" height="224">
<style>
.eyes{transform-origin:300px 149px;animation:blink 5s infinite}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
.paw{transform-origin:372px 222px;animation:wave .9s .45s ease-in-out 2}
@keyframes wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}
@media (prefers-reduced-motion:reduce){.eyes,.paw{animation:none}}
</style>
<circle cx="242" cy="100" r="17" fill="#fff" stroke="#111827" stroke-width="5.5"/>
<circle cx="358" cy="100" r="17" fill="#fff" stroke="#111827" stroke-width="5.5"/>
<path d="M 192,295 C 188,225 204,158 220,118 C 232,88 368,88 380,118 C 396,158 412,225 408,295 Z" fill="#fff" stroke="#111827" stroke-width="5.5" stroke-linejoin="round"/>
<path d="M 225,115 C 238,93 362,93 375,115" fill="#fff"/>
<path d="M 198,292 C 195,225 210,160 225,120 C 231,106 242,98 255,95 C 236,112 216,175 214,292 Z" fill="#e2e8f0" opacity="0.45"/>
<g class="eyes"><circle cx="276" cy="149" r="4.8" fill="#111827"/><circle cx="324" cy="149" r="4.8" fill="#111827"/></g>
<path d="M 289,154 Q 300,151 311,154 Q 315,156 311,163 Q 305,171 300,171 Q 295,171 289,163 Q 285,156 289,154 Z" fill="#111827"/>
<path d="M 286,179 Q 300,178 314,179" fill="none" stroke="#111827" stroke-width="4.5" stroke-linecap="round"/>
<g>
<path d="M 206,225 C 202,250 218,282 248,282 C 268,282 274,264 256,254 C 240,245 232,232 228,218" fill="#fff" stroke="#111827" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M252 262l5 7M259 259l5 7M244 266l5 7" stroke="#111827" stroke-width="3.5" stroke-linecap="round"/>
</g>
<g class="paw">
<path d="M 394,225 C 398,250 382,282 352,282 C 332,282 326,264 344,254 C 360,245 368,232 372,218" fill="#fff" stroke="#111827" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M348 262l-5 7M341 259l-5 7M356 266l-5 7" stroke="#111827" stroke-width="3.5" stroke-linecap="round"/>
</g>
</svg>`

const WELL = [
  'The work is going well. Snowbear noticed.',
  'The thing works now. Snowbear noted it. Next.',
  'Steady progress. Snowbear approves.',
  'Good work. Snowbear suggests water, then more of the same.',
  'One more thing done. Snowbear nods once.',
]
const ROUGH = [
  'Rough patch. Snowbear has seen worse. One error at a time.',
  'Things are failing. Snowbear suggests reading the first error again, slowly. Snowbear will wait.',
  'This is hard. Snowbear is not worried. Try the smallest thing that could work.',
  'Snowbear sees the trouble. A short break is allowed. The bug will still be there, and so will Snowbear.',
]
const SUMMONED = [
  'Snowbear was called. Snowbear came.',
  'Snowbear is present. State the problem.',
  'Snowbear was already here.',
]

const pick = (lines: readonly string[]): string =>
  lines[Math.floor(Math.random() * lines.length)] ?? 'Snowbear is here.'

let seq = 0

/** He was offered the chance to help with the bugs, and it was taken: he asks Claude to go after them. */
async function helpWithBugs($: EngineInterface): Promise<void> {
  await appear($, 'Snowbear is on it. One bug at a time.', 0, { kind: 'trouble' })
  await $.prompt.submit({ text: AXE_PROMPT, consent: "Pressed Help on Snowbear's axe visit" })
}

/** Pat lines dealt like a deck: each one once, in a shuffled order, before any comes again. */
let patDeck: string[] = []
let lastPat = ''

function nextPat(): string {
  if (patDeck.length === 0) {
    patDeck = [...PATTED]
    for (let i = patDeck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[patDeck[i], patDeck[j]] = [patDeck[j] as string, patDeck[i] as string]
    }
    // No line twice in a row across a reshuffle.
    if (patDeck.length > 1 && patDeck[patDeck.length - 1] === lastPat) {
      patDeck.unshift(patDeck.pop() as string)
    }
  }

  lastPat = patDeck.pop() ?? PATTED[0]

  return lastPat
}

/** A pat on the head: he keeps what he was showing, says he liked it, and looks it. */
async function patBear($: EngineInterface): Promise<void> {
  const was = await read($, visit)
  const { line: _line, seq: _seq, ...rest } = was ?? { line: '', seq: 0 }
  await appear($, nextPat(), ANSWER_STAY_MS, { ...rest, kind: rest.kind ?? 'moment', patted: true })
  const pattedSeq = seq

  // The happy face lasts a moment; his line stays.
  void $.clock.after(PAT_FACE_MS, () =>
    update($, visit, now => (now !== null && now.seq === pattedSeq ? { ...now, patted: false } : now)),
  )
}

/** How long his happy face lasts after a pat. */
const PAT_FACE_MS = 2_000

/** The size he is drawn at: a quarter of his drawing's own, so hats and hands keep his scale. */
function drawnSize(svg: string): { width: number; height: number } {
  const size = /width="(\d+)" height="(\d+)"/.exec(svg)

  return size === null ? { width: 60, height: 56 } : { width: Math.round(Number(size[1]) / 4), height: Math.round(Number(size[2]) / 4) }
}

async function appear(
  $: EngineInterface,
  line: string,
  stayMs: number = STAY_MS,
  extra: Omit<Visit, 'line' | 'seq'> = {},
): Promise<void> {
  seq += 1
  const mine: Visit = { ...extra, line, seq }
  await update($, visit, () => mine)

  // 0: he stays until the next prompt.
  if (stayMs === 0) {
    return
  }

  void $.clock.after(stayMs, () =>
    update($, visit, now => (now !== null && now.seq === mine.seq ? null : now)),
  )
}

/**
 * Snowbear pops up with one line the model writes from a fork of the
 * conversation, asked once the turn's dispatch is over so the turn does not
 * wait for it; `fallback` is his line where the fork has no answer.
 */
function remark(
  $: EngineInterface,
  prompt: string,
  fallback: string,
  stayMs: number,
  kind: 'trouble' | 'good',
  aside?: { line: string; offer: Hobby[] },
): void {
  void $.clock.after(0, async () => {
    const reply = await $.model.fork({ prompt, effort: 'low' })
    const line = reply.isAnswered ? reply.text.trim().replace(/\s+/g, ' ') : ''
    const isOwn = line !== '' && line.length <= 280
    const said = isOwn ? line : fallback
    await appear($, aside === undefined ? said : `${said} ${aside.line}`, stayMs, { kind, offer: aside?.offer })
    note(await $.clock.now(), `  he appeared, with ${isOwn ? 'a line about the work' : `a stock line (${reply.isAnswered ? 'the reply was empty or too long' : `no reply: ${reply.reason}`})`}`)
  })
}

const NAME_SHIP = `This is a side request, not part of the task: use no tools and do not continue any work. Snowbear, a stoic polar bear who builds ships in bottles, is giving the user a finished ship, to mark what they just got through in this conversation after a rough stretch. Name the ship after the thing that was hard and now works, plainly, like The Flaky Test or The Missing Semicolon. Two to four words, starting with The. Reply with the name alone.`

/** He gives the person a finished ship, named by the model for what they got through. */
function giveShip($: EngineInterface, number: number): void {
  void $.clock.after(0, async () => {
    const reply = await $.model.fork({ prompt: NAME_SHIP, effort: 'low' })
    const name = shipName(reply.isAnswered ? reply.text : '', pick)
    const hobbies = await loadHobbies($)
    const gift = { number, name, at: await $.clock.now() }
    await $.store.set(HOBBIES_KEY, { ...hobbies, shelf: [...hobbies.shelf, gift] })
    await appear($, giftLine(number, name), 0, { kind: 'moment', picture: { gifts: [gift] } })
  })
}

/** He shows the hobby he is on, or the one asked for, as it stands now. */
async function showHobbies($: EngineInterface, only?: Hobby): Promise<string> {
  const hobbies = await loadHobbies($)
  const onIt = onNow(hobbies)
  const shown = only === undefined ? onIt.show : [progressOf(hobbies, only)]
  const said = only === undefined ? onIt.text : standing(shown)
  const line = shown.length === 0 ? said : `${said} ${pick(PROUD)}`
  await appear($, line, ANSWER_STAY_MS, { kind: 'hobby', show: shown })

  return line
}

/**
 * A quiet spell after a turn: when an update is due, the hobby he is on moves
 * a stage and he says so. Resolves the time he came, or 0 when he stayed away.
 */
async function lull($: EngineInterface, rules: Rules, strain: number): Promise<number> {
  const now = await $.clock.now()
  const hobbies = await loadHobbies($)
  const here = await read($, visit)
  const blocks = [
    now < hobbies.nextAt ? `his next hobby update is due in ${num((hobbies.nextAt - now) / DAY_MS)} days` : '',
    strain >= rules.troubleAt ? 'the work is in trouble' : '',
    here?.kind === 'trouble' ? 'his trouble line is still up' : '',
  ].filter(b => b !== '')

  if (blocks.length > 0) {
    note(now, `quiet for ${num(rules.lull)} min: he stays away (${blocks.join('; ')})`)

    return 0
  }

  const { hobbies: tended, progress: p } = tend(hobbies, now, rules.hobbyEvery, rules.hobbyRest, Math.random())
  await $.store.set(HOBBIES_KEY, tended)
  // The first time, and now and then after, he says what this is, so it is not taken for the work.
  const explains = !hasExplainedHobby || Math.random() < EXPLAIN_CHANCE
  hasExplainedHobby = true
  const said = sittingLine(p)
  const line = explains ? `${hobbyIntro(p.hobby)} ${said}` : said
  const next = tended.turn === 'rest' ? 'a rest' : tended.turn === 'ship' ? 'the ship' : 'the juniper'
  note(now, `quiet for ${num(rules.lull)} min: an update on the ${p.hobby === 'ship' ? 'ship' : 'juniper'}, he comes to say so; next, ${next}, in ${num((tended.nextAt - now) / DAY_MS)} days`)
  // He waits for the person to come back.
  await appear($, line, 0, { kind: 'hobby', offer: [p.hobby] })

  return now
}

export const register: Register = on => {
  let tools = 0
  let failures = 0
  let isFedUp = false
  // How badly the recent turns went: each failed tool call adds one, an errored
  // or interrupted turn and a fed-up prompt add more, and it halves every turn.
  let strain = 0
  let lastVisitAt = 0
  let lastHobbyAt = 0
  let isSmallTalk = false
  // Whether the work has been in trouble since the last good turn: getting through that earns a ship.
  let wasInTrouble = false
  // Started when a turn ends; the next prompt stops it.
  let lullTimer: { cancel: () => void } | undefined
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'snowbear',
      description: 'Summon Snowbear, or ask him a question',
      argumentHint: '[question | hobby | shelf | offer mint|cookies|cocoa | rules | why | set <name> <value> | more | less | reset]',
    })
    await $.tool.register({
      name: 'rules',
      title: "Snowbear's rules",
      description: `Read or change the rules for when Snowbear, the polar bear of the snowbear mod, pops up above the prompt by himself. Use it when the user asks how often or when Snowbear appears, or asks to make him appear more, less, never, or to stay longer or shorter. action "get" returns the rules; "set" applies \`changes\`, an object of rule name to number; "reset" restores the defaults. Rules: ${RULE_KEYS.map(k => `${k}: ${RULE_SPECS[k].help} (default ${DEFAULTS[k]})`).join('; ')}. A change applies in every session from its next turn, and is kept across restarts. Tell the user the rules the tool returns.`,
      searchHint: 'snowbear polar bear appear how often rules settings',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['get', 'set', 'reset'] },
          changes: {
            type: 'object',
            properties: Object.fromEntries(RULE_KEYS.map(k => [k, { type: 'number', description: RULE_SPECS[k].help }])),
            additionalProperties: false,
          },
        },
        required: ['action'],
        additionalProperties: false,
      },
    })
    // A visit left over from before a reload has no timer to end it.
    await update($, visit, () => null)

    return next(e)
  })

  on('tool.run', { tool: RULES_TOOL }, async ($, e) => {
    const input: { action?: unknown; changes?: unknown } = e
    const before = await loadRules($)
    let rules = before
    let refused: string[] = []

    if (input.action === 'reset') {
      rules = DEFAULTS
    } else if (input.action === 'set') {
      const changes = input.changes

      if (changes === null || typeof changes !== 'object' || Object.keys(changes).length === 0) {
        return { deny: `snowbear: "set" needs \`changes\`, such as { "chance": 0.8 }. Names: ${RULE_KEYS.join(', ')}.` }
      }

      ;({ rules, refused } = withChanges(before, changes as Record<string, unknown>))
    } else if (input.action !== 'get') {
      return { deny: 'snowbear: action is "get", "set" or "reset".' }
    }

    if (rules !== before) {
      await saveRules($, rules)
    }

    const said = `${rules !== before ? 'Rules saved; they apply in every session from its next turn. ' : ''}${refused.length > 0 ? `Not changed (unknown name or not a number): ${refused.join(', ')}. ` : ''}${describe(rules)} Settings: ${settingsList(rules)}.`

    return { result: { rules, refused }, content: [{ type: 'text', text: said }] }
  })

  on('command.run', { command: 'snowbear' }, async ($, e) => {
    const question = e.args.trim()

    if (question === '') {
      await appear($, pick(SUMMONED), STAY_MS, { kind: 'summoned' })

      return { text: 'Snowbear has arrived.' }
    }

    const [verb = '', ...rest] = question.toLowerCase().split(/\s+/)
    const current = await loadRules($)
    // He says the rules, and the transcript keeps them with the names to change them by.
    const report = async (rules: Rules, lead: string): Promise<{ text: string }> => {
      await appear($, `${lead}${describe(rules)}`, ANSWER_STAY_MS)

      return { text: `${lead}${describe(rules)}\n\nSettings: ${settingsList(rules)}.\n${HOW_TO_CHANGE}` }
    }

    if (verb === 'why' && rest.length === 0) {
      const version = VERSION
      const text =
        notes.length === 0
          ? `Snowbear ${version} has seen no turn end in this session since it started or reloaded.`
          : `Snowbear ${version}, the last turns in this session, oldest first:\n${notes.join('\n')}`
      await appear($, 'Snowbear wrote his reasons in the transcript.', ANSWER_STAY_MS)

      return { text }
    }

    if ((verb === 'hobby' || verb === 'hobbies' || verb === 'ship' || verb === 'tree') && rest.length === 0) {
      const line = await showHobbies($, verb === 'ship' || verb === 'tree' ? verb : undefined)

      return { text: line }
    }

    // On request he brings a treat now; it does not count against the ones he brings by himself.
    if (verb === 'offer' && rest.length === 1) {
      const what = rest[0]
      const offered =
        what === 'mint' || what === 'mints'
          ? { line: pick(MINT_LINES), visit: { kind: 'moment', picture: 'mints', treat: true } as const }
          : what === 'cookie' || what === 'cookies'
            ? { line: cookieLine(await $.clock.now(), pick), visit: { kind: 'moment', picture: 'cookies', treat: true } as const }
            : what === 'cocoa'
              ? { line: cocoaLine(false, pick), visit: { kind: 'moment', picture: 'cocoa' } as const }
              : undefined

      if (offered !== undefined) {
        await appear($, offered.line, ANSWER_STAY_MS, offered.visit)

        return { text: offered.line }
      }
    }

    if (verb === 'shelf' && rest.length === 0) {
      const hobbies = await loadHobbies($)
      const shelf = hobbies.shelf
      const kept = shipToGive(hobbies)
      const line =
        shelf.length === 0
          ? kept === undefined
            ? 'The shelf is empty. Snowbear has not finished a ship for you yet. He is working on it.'
            : `The shelf is empty. Snowbear is keeping ship number ${kept} for the right day.`
          : `${shelf.length === 1 ? 'One ship' : `${shelf.length} ships`} on your shelf: ${shelf.map(g => g.name).join(', ')}. Snowbear dusts ${shelf.length === 1 ? 'it' : 'them'}.`
      await appear($, line, ANSWER_STAY_MS, shelf.length === 0 ? { kind: 'moment' } : { kind: 'moment', picture: { gifts: shelf.slice(-3) } })

      return { text: line }
    }

    if (verb === 'rules' && rest.length === 0) {
      return report(current, '')
    }

    if (verb === 'reset' && rest.length === 0) {
      await saveRules($, DEFAULTS)

      return report(DEFAULTS, 'Snowbear went back to his usual rules. ')
    }

    if ((verb === 'more' || verb === 'less') && rest.length === 0) {
      const isMore = verb === 'more'
      const { rules } = withChanges(current, {
        chance: current.chance + (isMore ? 0.2 : -0.2),
        gap: isMore ? current.gap / 2 : Math.max(1, current.gap) * 2,
        troubleGap: isMore ? current.troubleGap / 2 : Math.max(1, current.troubleGap) * 2,
      })
      await saveRules($, rules)

      return report(rules, isMore ? 'Snowbear will come more often. ' : 'Snowbear will come less often. ')
    }

    if (verb === 'set') {
      const [name = '', value = ''] = rest
      const { rules, refused } = withChanges(current, { [name]: value })

      if (rest.length !== 2 || refused.length > 0) {
        const text = `Snowbear did not understand. Use /snowbear set <name> <number>. Settings: ${settingsList(current)}.`
        await appear($, 'Snowbear did not understand. The names are in the transcript.', ANSWER_STAY_MS)

        return { text }
      }

      await saveRules($, rules)

      return report(rules, 'Snowbear changed the rule. ')
    }

    await appear($, 'Snowbear is thinking.', ANSWER_STAY_MS)
    const kept = await loadHobbies($)
    const doing = kept.turn === 'rest' ? 'resting his paws between a finished ship and a new juniper' : kept.turn === 'ship' ? 'working on the ship' : 'tending the juniper'
    const hobbies = `${onNow(kept).text} He works on one at a time; right now he is ${doing}.`
    const prompt = `${VOICE}\n\nIf asked when or how often Snowbear appears, these are his real rules, to be put in his voice: ${describe(current)} ${HOW_TO_CHANGE}\n\nOff work, Snowbear builds ships in bottles with long tweezers and keeps a juniper bonsai; both take skill and patience. Where they stand now: ${hobbies} If the user makes small talk or asks about his hobbies or his day, he talks about these, plainly, and may offer /snowbear hobby to see them.\n\nThe user asks Snowbear: ${question}`
    // A fork knows this conversation, so Snowbear can answer about the work; a
    // new session has nothing to fork, and a small model answers alone.
    let reply = await $.model.fork({ prompt, effort: 'low' })

    if (!reply.isAnswered) {
      reply = await $.model.complete({ model: 'haiku', prompt, maxTokens: 300, timeoutMs: 20_000 })
    }

    const answer = reply.isAnswered
      ? reply.text.trim().replace(/\s+/g, ' ')
      : 'Snowbear could not reach his thoughts. Try again.'
    await appear($, answer, ANSWER_STAY_MS)

    return { text: answer }
  })

  on('prompt.submit', async ($, e, next) => {
    // Where the host does not offer the registered command, `/snowbear` arrives
    // as a plain prompt: answer it here, with no turn.
    if (e.text.trim().toLowerCase() === '/snowbear') {
      await appear($, pick(SUMMONED), STAY_MS, { kind: 'summoned' })

      return { drop: 'Snowbear has arrived.' }
    }

    tools = 0
    failures = 0

    if (PERSON_PROMPTS.includes(e.origin.kind)) {
      isFedUp = FED_UP.test(e.text)
      isSmallTalk = SMALL_TALK.test(e.text)
      lullTimer?.cancel()
      lullTimer = undefined
      await update($, visit, () => null)
    } else {
      isFedUp = false
      isSmallTalk = false
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    tools += 1
    const ran = await next(e)

    if (ran.isError) {
      failures += 1
    }

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    // A subagent's run ends with one of these too: only the main turn counts.
    if (e.agentId !== undefined) {
      return next(e)
    }

    const turnStrain =
      failures + (e.reason === 'error' ? 2 : 0) + (e.reason === 'aborted' ? 1 : 0) + (isFedUp ? 1.5 : 0)
    strain = strain / 2 + turnStrain
    const now = await $.clock.now()
    const quietFor = now - lastVisitAt
    const rules = await loadRules($)

    const isGoodTurn = e.reason === 'answer' && tools >= rules.minTools && turnStrain <= rules.maxFailures
    const tally = { ...tallyFrom(await $.store.get(TALLY_KEY)) }
    // When very many things go wrong, rarely, he brings the axe and offers to help.
    const isAxe =
      rules.axe > 0 &&
      strain >= rules.troubleAt * 2 &&
      quietFor >= rules.troubleGap * 60_000 &&
      (tally.axeAt === 0 || now - tally.axeAt >= rules.axe * 86_400_000)
    // Around Christmas, once a day across sessions, a tray of cookies.
    const isCookies = !isAxe && rules.festive >= 1 && isFestive(now) && tally.cookieDay !== dayOf(now)
    // On New Year's Eve, once, confetti and a banner for the year to come.
    const isNewYear = !isAxe && rules.festive >= 1 && isNewYearsEve(now) && tally.newYear !== newYearOf(now)
    // Late at night, once a night across sessions, he brings cocoa; a celebration first, cocoa next turn.
    const isCocoa = !isAxe && !isCookies && !isNewYear && isLate(now, rules.late) && tally.cocoaNight !== nightOf(now)
    // In the evening, every couple of days across sessions, a pink Canada mint.
    const isMint = !isAxe && !isCookies && !isNewYear && !isCocoa && isMintDue(now, tally.mintDay, rules.mint, rules.late)

    if (isAxe) {
      tally.axeAt = now
    }

    if (isCookies) {
      tally.cookieDay = dayOf(now)
    }

    if (isNewYear) {
      tally.newYear = newYearOf(now)
    }

    if (isCocoa) {
      tally.cocoaNight = nightOf(now)
    }

    if (isMint) {
      tally.mintDay = dayNumber(now)
    }

    if (isAxe || isCocoa || isCookies || isNewYear || isMint) {
      await $.store.set(TALLY_KEY, tally)
    }

    // Through a rough stretch, and out the other side: a finished ship, if he has one.
    const hadTrouble = wasInTrouble
    wasInTrouble = strain >= rules.troubleAt || (wasInTrouble && !isGoodTurn)
    const gift = isGoodTurn && hadTrouble && strain < rules.troubleAt ? shipToGive(await loadHobbies($)) : undefined

    // Small talk is the person's choice: he joins in at most every half hour.
    const smallTalkQuiet = lastHobbyAt === 0 || now - lastHobbyAt >= SMALL_TALK_GAP_MS
    // When the turn has ended and nobody writes for a while, he gives a hobby update, if one is due.
    lullTimer?.cancel()
    lullTimer =
      rules.lull === 0
        ? undefined
        : $.clock.after(rules.lull * 60_000, async () => {
            lullTimer = undefined
            const cameAt = await lull($, rules, strain)

            if (cameAt !== 0) {
              lastVisitAt = cameAt
            }
          })

    const facts = `ended "${e.reason}", ${tools} tool calls, ${failures} failed${isFedUp ? ', fed-up prompt' : ''}, strain ${num(strain)}, ${lastVisitAt === 0 ? 'no visit yet' : `${num(quietFor / 60_000)} min since his last visit`}`

    if (isAxe) {
      note(now, `${facts}: very many things went wrong, he brings his axe`)
      lastVisitAt = now
      strain = strain / 2
      await appear($, axeLine(pick), 0, { kind: 'trouble', axe: true })
    } else if (isCookies) {
      // A ship he would have given waits for the next good turn.
      wasInTrouble = wasInTrouble || gift !== undefined
      note(now, `${facts}: it is nearly Christmas, he brings cookies`)
      lastVisitAt = now
      await appear($, cookieLine(now, pick), 0, { kind: 'moment', picture: 'cookies', treat: true })
    } else if (isNewYear) {
      wasInTrouble = wasInTrouble || gift !== undefined
      note(now, `${facts}: it is New Year's Eve, he brings confetti`)
      lastVisitAt = now
      await appear($, newYearLine(now, pick), 0, { kind: 'moment', picture: { newYear: newYearOf(now) } })
    } else if (isCocoa) {
      // A ship he would have given waits for the next good turn.
      wasInTrouble = wasInTrouble || gift !== undefined
      note(now, `${facts}: it is late, he brings cocoa`)
      lastVisitAt = now
      await appear($, cocoaLine(strain >= rules.troubleAt / 2, pick), 0, { kind: 'moment', picture: 'cocoa' })
    } else if (isMint) {
      // A ship he would have given waits for the next good turn.
      wasInTrouble = wasInTrouble || gift !== undefined
      note(now, `${facts}: it is evening, he offers a pink Canada mint`)
      lastVisitAt = now
      await appear($, pick(MINT_LINES), 0, { kind: 'moment', picture: 'mints', treat: true })
    } else if (strain >= rules.troubleAt && quietFor >= rules.troubleGap * 60_000) {
      note(now, `${facts}: trouble, he comes`)
      lastVisitAt = now
      // He has spoken: the same trouble does not bring him straight back.
      strain = strain / 2
      remark($, TROUBLE, pick(ROUGH), rules.troubleStay * 1000, 'trouble')
    } else if (gift !== undefined) {
      note(now, `${facts}: through a rough stretch, he gives ship number ${gift}`)
      lastVisitAt = now
      giveShip($, gift)
    } else if (isSmallTalk && tools === 0 && e.reason === 'answer' && strain < rules.troubleAt && smallTalkQuiet) {
      // Small talk: he joins in with his hobbies, and offers to show them.
      note(now, `${facts}: small talk, he brings up his hobbies`)
      lastVisitAt = now
      lastHobbyAt = now
      const onIt = onNow(await loadHobbies($))
      const canShow = onIt.show.length > 0
      const line = `Off work, Snowbear builds ships in bottles and keeps a juniper, one at a time. ${onIt.text}${canShow ? ' Snowbear can show it.' : ''}`
      await appear($, line, rules.stay * 1000, { kind: 'hobby', offer: canShow ? [onIt.hobby] : [] })
    } else {
      const blocks = [
        strain >= rules.troubleAt ? `trouble, but he came less than ${num(rules.troubleGap)} min ago` : '',
        e.reason !== 'answer' ? 'the turn did not end with an answer' : '',
        tools < rules.minTools ? `fewer than ${num(rules.minTools)} tool calls` : '',
        turnStrain > rules.maxFailures ? 'too much went wrong in the turn' : '',
        quietFor < rules.gap * 60_000 ? `he came less than ${num(rules.gap)} min ago` : '',
      ].filter(b => b !== '')
      const roll = Math.random()

      if (blocks.length > 0) {
        note(now, `${facts}: no visit (${blocks.join('; ')})`)
      } else if (roll >= rules.chance) {
        note(now, `${facts}: a good turn, but the dice said no (rolled ${num(roll)}, needs under ${num(rules.chance)})`)
      } else {
        lastVisitAt = now
        note(now, `${facts}: a good turn, he comes`)
        remark($, GOOD, pick(WELL), rules.stay * 1000, 'good')
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const here = await read($, visit)

    if (e.props.hasSurvey || here === null) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const dismiss = (
      <Button key="dismiss" label="Bye, Snowbear" onPress={() => update($, visit, () => null)} />
    )
    const offer = here.offer ?? []
    const show =
      offer.length === 0 ? null : (
        <Button
          key="show"
          label={offer.length > 1 ? 'Show me' : offer[0] === 'ship' ? 'See the ship' : 'See the juniper'}
          onPress={() => showHobbies($, offer.length > 1 ? undefined : offer[0])}
        />
      )

    const treat =
      here.treat === true ? (
        <Button
          key="take"
          label="Take one"
          onPress={() =>
            here.picture === 'mints'
              ? appear($, pick(MINT_TAKEN), ANSWER_STAY_MS, { kind: 'moment', picture: 'mint-taken' })
              : appear($, pick(TAKEN), ANSWER_STAY_MS, { kind: 'moment', picture: 'cookie-taken' })
          }
        />
      ) : null

    const help = here.axe === true ? <Button key="axe-help" label="Help" onPress={() => helpWithBugs($)} /> : null

    if (e.surface === 'terminal') {
      return (
        <Box>
          <Text>{here.patted === true ? 'ʕ ˘ᴥ˘ʔ' : 'ʕ •ᴥ•ʔ'} {here.line} </Text>
          <Button key="pat" label="Pat" onPress={() => patBear($)} />
          {help}
          {treat}
          {show}
          {dismiss}
        </Box>
      )
    }

    const { Svg } = $.ui.resolve(e)
    const drawnAt = await $.clock.now()
    const isFestiveOn = (await loadRules($)).festive >= 1
    const hat = !isFestiveOn
      ? undefined
      : isFestive(drawnAt)
        ? 'santa'
        : isNewYearsEve(drawnAt)
          ? 'party'
          : isDiwali(drawnAt)
            ? 'diwali'
            : isHoli(drawnAt)
              ? 'holi'
              : undefined
    const hatted =
      hat === 'santa'
        ? withHat(BEAR)
        : hat === 'party'
          ? withPartyHat(BEAR)
          : hat === 'diwali'
            ? withDiwali(BEAR)
            : hat === 'holi'
              ? withHoli(BEAR)
              : BEAR
    const dressed =
      here.axe === true && here.patted !== true
        ? 'Snowbear, a polar bear, holding an axe'
        : hat === 'santa'
          ? 'Snowbear, a polar bear, in a Santa hat and reindeer antlers'
          : hat === 'party'
            ? 'Snowbear, a polar bear, in a party hat, with confetti'
            : hat === 'diwali'
              ? 'Snowbear, a polar bear, in a marigold garland, with a lit diya for Diwali'
              : hat === 'holi'
                ? 'Snowbear, a polar bear, covered in Holi colours'
                : 'Snowbear, a polar bear'
    const face = here.patted === true ? patted(hatted) : here.axe === true ? withAxe(BEAR) : hatted
    const alt = here.patted === true ? `${dressed}, being patted on the head, eyes closed, happy` : dressed
    const pictures = (here.show ?? []).map(p => (
      <Box key={`${p.hobby}-${p.number}-${p.stage}`} flexDirection="column" alignItems="center">
        <Svg source={pictureOf(p)} alt={`${subject(p)}: ${caption(p)}`} width={84} height={70} />
        <Text dimColor>{p.hobby === 'ship' ? `Ship ${p.number}` : 'Juniper'}: {caption(p)}</Text>
      </Box>
    ))

    const picture =
      here.picture === undefined ? null : here.picture === 'cocoa' ? (
        <Svg key="cocoa" source={COCOA} alt="A mug of cocoa with marshmallows" width={72} height={60} />
      ) : here.picture === 'cookies' || here.picture === 'cookie-taken' ? (
        <Svg
          key={here.picture}
          source={cookiesSvg(here.picture === 'cookie-taken')}
          alt={here.picture === 'cookies' ? 'A tray of Christmas cookies' : 'A tray of Christmas cookies, one gone'}
          width={84}
          height={70}
        />
      ) : here.picture === 'mints' || here.picture === 'mint-taken' ? (
        <Svg
          key={here.picture}
          source={mintsSvg(here.picture === 'mint-taken')}
          alt={here.picture === 'mints' ? 'A dish of pink Canada mints' : 'A dish of pink Canada mints, one gone'}
          width={84}
          height={70}
        />
      ) : 'newYear' in here.picture ? (
        <Svg key="new-year" source={newYearSvg(here.picture.newYear)} alt={`A banner: Happy ${here.picture.newYear}`} width={84} height={70} />
      ) : (
        here.picture.gifts.map(g => (
          <Svg key={`gift-${g.number}`} source={giftSvg(g)} alt={`Ship number ${g.number} in a bottle: ${g.name}`} width={84} height={70} />
        ))
      )

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Button key="pat" label="Pat Snowbear on the head" plain onPress={() => patBear($)}>
          <Svg key={`bear-${here.seq}`} source={face} alt={alt} {...drawnSize(face)} />
        </Button>
        {pictures}
        {picture}
        <Text>{here.line} </Text>
        {help}
        {treat}
        {show}
        {dismiss}
      </Box>
    )
  })
}
