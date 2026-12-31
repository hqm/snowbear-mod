// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { MINT_TAKEN, dayNumber, isEvening, isLate, isMintDue, nightOf } from '../hooks/moments'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

function engine(on, kept: Record<string, unknown>, isFailing: () => boolean = () => false) {
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {}, isError: isFailing() }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Snowbear saw the work. Good.' } }))
}

async function turn($, n: number) {
  await $.prompt.submit({ text: `task ${n}`, wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: `t${n}`, reason: 'answer' })
}

async function shown($) {
  const ui = await $.ui.mount(ABOVE)
  const line = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
  const alts = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)
  await ui.unmount()

  return { line, alts }
}

test('late at night he brings cocoa, once a night across sessions', async ($, on) => {
  const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m).getTime()
  expect(isLate(at(23, 30), 23)).toBe(true)
  expect(isLate(at(2), 23)).toBe(true)
  expect(isLate(at(15), 23)).toBe(false)
  expect(isLate(at(23, 30), 24)).toBe(false)
  expect(nightOf(at(23, 30))).toBe(nightOf(at(2) + 86_400_000))

  const clock = mock.clock(on, { now: at(23, 10) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await turn($, 1)
  const first = await shown($)
  expect(first.line).toMatch(/cocoa/)
  expect(first.alts).toContain('A mug of cocoa with marshmallows')

  // The rest of that night, no more cocoa: one cup.
  await clock.advance(2 * 3_600_000)
  await turn($, 2)
  expect((await shown($)).line).toBeUndefined()

  // The next night, another.
  await clock.advance(22 * 3_600_000)
  await turn($, 3)
  expect((await shown($)).line).toMatch(/cocoa/)
})

test('he does not announce counts of what got done', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 18, 14, 0).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0 }, tally: { good: 24, recoveries: 4 } }
  engine(on, kept, () => false)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await turn($, 1)
  expect((await shown($)).line).toBeUndefined()
})

test('in the evening, every couple of days, he offers a pink Canada mint', async ($, on) => {
  const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m).getTime()
  expect(isEvening(at(5, 17, 30), 23)).toBe(true)
  expect(isEvening(at(5, 16, 59), 23)).toBe(false)
  expect(isEvening(at(5, 23, 10), 23)).toBe(false)
  expect(isEvening(at(5, 21), 21)).toBe(false)
  expect(isMintDue(at(5, 19), dayNumber(at(4, 19)), 2, 23)).toBe(false)
  expect(isMintDue(at(6, 19), dayNumber(at(4, 19)), 2, 23)).toBe(true)
  expect(isMintDue(at(6, 19), 0, 0, 23)).toBe(false)

  const clock = mock.clock(on, { now: at(5, 14) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // Afternoon: no mint.
  await turn($, 1)
  expect((await shown($)).line).toBeUndefined()

  // Evening: the first turn to end brings the dish, and Take one takes one.
  await clock.advance(5 * 3_600_000)
  await turn($, 2)
  const ui = await $.ui.mount(ABOVE)
  expect((await ui.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/mint/)
  expect((await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)).toContain('A dish of pink Canada mints')
  await ui.press({ key: 'take' })
  expect(MINT_TAKEN).toContain((await ui.find({ type: 'Text', text: /\./ }))?.text.trim())
  expect((await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)).toContain('A dish of pink Canada mints, one gone')
  await ui.unmount()

  // The same evening and the next: none.
  await $.prompt.submit({ text: 'thanks', wait: false, origin: { kind: 'composer' } })
  await clock.advance(3_600_000)
  await turn($, 3)
  expect((await shown($)).line).toBeUndefined()
  await clock.advance(24 * 3_600_000)
  await turn($, 4)
  expect((await shown($)).line).toBeUndefined()

  // Two days on, in the evening, another.
  await clock.advance(24 * 3_600_000)
  await turn($, 5)
  expect((await shown($)).line).toMatch(/mint/)

  const rules = await $.command.run({ command: 'snowbear', args: 'rules' })
  expect(rules.text).toMatch(/In the evening, from 5pm, he offers a pink Canada mint, at most once every 2 days\./)
})

test('/snowbear offer mint brings the dish now, and the evening one still comes', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2027, 0, 5, 10).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const offered = await $.command.run({ command: 'snowbear', args: 'offer mint' })
  expect(offered.text).toMatch(/mint/)
  const ui = await $.ui.mount(ABOVE)
  expect((await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)).toContain('A dish of pink Canada mints')
  await ui.press({ key: 'take' })
  expect((await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)).toContain('A dish of pink Canada mints, one gone')
  await ui.unmount()
  expect(kept.tally).toBeUndefined()

  const cocoa = await $.command.run({ command: 'snowbear', args: 'offer cocoa' })
  expect(cocoa.text).toMatch(/cocoa/)
  expect((await shown($)).alts).toContain('A mug of cocoa with marshmallows')

  await clock.advance(8 * 3_600_000)
  await turn($, 1)
  expect((await shown($)).line).toMatch(/mint/)
})
