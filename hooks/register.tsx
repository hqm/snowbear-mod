import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Visit } from '../types'

const visit = atom({ plugin: 'snowbear', key: 'visit' } as const, null)

/** How long Snowbear stays when summoned before leaving by himself. */
const STAY_MS = 25_000
/** After a turn he stays until the next prompt: the user is often away when it ends. */
const UNTIL_NEXT_PROMPT = null
/** Strain at which Snowbear steps in (see `strain` below). */
const TROUBLE_AT = 2
/** The least time between two visits when things go badly, and when they go well. */
const TROUBLE_GAP_MS = 8 * 60_000
const GOOD_GAP_MS = 8 * 60_000
/** Chance of a visit after a turn that went well, once GOOD_GAP_MS has passed. */
const GOOD_CHANCE = 0.6
/** A turn still went well with this many tool calls at least, and this many failed at most. */
const GOOD_MIN_TOOLS = 1
const GOOD_MAX_STRAIN = 1
/** Words in a prompt that suggest the user is fed up. */
const FED_UP = /\b(still|again|not working|doesn'?t work|didn'?t work|broken|wrong|ugh+|argh+|wtf|why (is|does|did|won'?t|can'?t)|give up|frustrat\w*)\b/i
/** How long an answer to a question stays. */
const ANSWER_STAY_MS = 90_000

const VOICE = `Answer as Snowbear, a stoic polar bear who helps the user in Claude Code. This is a side question: use no tools and do not continue any task.
Rules: speak only in the third person as "Snowbear", never "I". Short, flat, deadpan sentences. No exclamation marks, no markdown, no lists. Be actually helpful and correct: give the real answer first, then at most one dry remark. Three sentences at most. Do not quote any show.`

const RULES = `Third person only, as "Snowbear", never "I". Flat, calm and deadpan; quietly protective, never gushing. No exclamation marks, no emoji, no markdown, no quotes around the line. Do not quote any show. Reply with the line alone.`

const TROUBLE = `This is a side request, not part of the task: use no tools and do not continue any work. Snowbear, a stoic polar bear who watches over the user in Claude Code, has noticed the work in this conversation is going badly. Write the line he says to keep morale up.
Name the actual trouble in plain words. If the conversation shows one concrete thing worth trying or checking next, say it. End steady and encouraging, in his dry way. Two sentences, three at most, under 40 words. ${RULES}`

const GOOD = `This is a side request, not part of the task: use no tools and do not continue any work. Snowbear, a stoic polar bear who watches over the user in Claude Code, has noticed the work in this conversation is going well. Write the one line of quiet approval he gives.
Name what was actually done in plain words (the file, the fix, the thing that now works). One sentence, two at most, under 22 words. ${RULES}`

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
  'Snowbear reviewed the work. Snowbear has no notes.',
  'Steady progress. Snowbear approves.',
  'Good work. Snowbear suggests water, then more of the same.',
  'Snowbear has been watching. This is how it is done.',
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

async function appear($: EngineInterface, line: string, stayMs: number | null = STAY_MS): Promise<void> {
  seq += 1
  const mine: Visit = { line, seq }
  await update($, visit, () => mine)

  if (stayMs === null) {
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
function remark($: EngineInterface, prompt: string, fallback: string, stayMs: number | null): void {
  void $.clock.after(0, async () => {
    const reply = await $.model.fork({ prompt, effort: 'low' })
    const line = reply.isAnswered ? reply.text.trim().replace(/\s+/g, ' ') : ''
    await appear($, line !== '' && line.length <= 280 ? line : fallback, stayMs)
  })
}

export const register: Register = on => {
  let tools = 0
  let failures = 0
  let isFedUp = false
  // How badly the recent turns went: each failed tool call adds one, an errored
  // or interrupted turn and a fed-up prompt add more, and it halves every turn.
  let strain = 0
  let lastVisitAt = 0
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'snowbear',
      description: 'Summon Snowbear, or ask him a question',
      argumentHint: '[question]',
    })
    // A visit left over from before a reload has no timer to end it.
    await update($, visit, () => null)

    return next(e)
  })

  on('command.run', { command: 'snowbear' }, async ($, e) => {
    const question = e.args.trim()

    if (question === '') {
      await appear($, pick(SUMMONED))

      return { text: 'Snowbear has arrived.' }
    }

    await appear($, 'Snowbear is thinking.', ANSWER_STAY_MS)
    const prompt = `${VOICE}\n\nThe user asks Snowbear: ${question}`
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
      await appear($, pick(SUMMONED))

      return { drop: 'Snowbear has arrived.' }
    }

    tools = 0
    failures = 0
    isFedUp = FED_UP.test(e.text)
    await update($, visit, () => null)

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
    const turnStrain =
      failures + (e.reason === 'error' ? 2 : 0) + (e.reason === 'aborted' ? 1 : 0) + (isFedUp ? 1.5 : 0)
    strain = strain / 2 + turnStrain
    const now = await $.clock.now()
    const quietFor = now - lastVisitAt

    if (strain >= TROUBLE_AT && quietFor >= TROUBLE_GAP_MS) {
      lastVisitAt = now
      // He has spoken: the same trouble does not bring him straight back.
      strain = strain / 2
      remark($, TROUBLE, pick(ROUGH), UNTIL_NEXT_PROMPT)
    } else if (
      turnStrain <= GOOD_MAX_STRAIN &&
      strain < TROUBLE_AT &&
      tools >= GOOD_MIN_TOOLS &&
      e.reason === 'answer' &&
      quietFor >= GOOD_GAP_MS &&
      Math.random() < GOOD_CHANCE
    ) {
      lastVisitAt = now
      remark($, GOOD, pick(WELL), UNTIL_NEXT_PROMPT)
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

    if (e.surface === 'terminal') {
      return (
        <Box>
          <Text>ʕ •ᴥ•ʔ {here.line} </Text>
          {dismiss}
        </Box>
      )
    }

    const { Svg } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Svg key={`bear-${here.seq}`} source={BEAR} alt="Snowbear, a polar bear" width={60} height={56} />
        <Text>{here.line} </Text>
        {dismiss}
      </Box>
    )
  })
}
