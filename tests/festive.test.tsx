// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { isDiwali, isFestive, isHoli, isNewYearsEve, newYearOf } from '../hooks/moments'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const
const at = (month: number, day: number, hour = 14, year = 2026) => new Date(year, month - 1, day, hour).getTime()

function engine(on, kept: Record<string, unknown>) {
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Snowbear saw the work. Good.' } }))
}

async function turn($, n: number) {
  await $.prompt.submit({ text: `task ${n}`, wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: `t${n}`, reason: 'answer' })
  const ui = await $.ui.mount(ABOVE)
  const line = (await ui.find({ type: 'Text', text: /\w/ }))?.text
  const alts = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)

  return { ui, line, alts }
}

test('the Christmas days are December 22 to 26', () => {
  expect(isFestive(at(12, 21))).toBe(false)
  expect(isFestive(at(12, 22, 0))).toBe(true)
  expect(isFestive(at(12, 26, 23))).toBe(true)
  expect(isFestive(at(12, 27, 0))).toBe(false)
})

test('around Christmas he wears a Santa hat and brings cookies once a day', async ($, on) => {
  const clock = mock.clock(on, { now: at(12, 23) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const first = await turn($, 1)
  expect(first.line).toMatch(/cookies/)
  expect(first.alts).toEqual(['Snowbear, a polar bear, in a Santa hat and reindeer antlers', 'A tray of Christmas cookies'])
  await first.ui.press({ key: 'take' })
  expect((await first.ui.find({ type: 'Text', text: /\w/ }))?.text).toMatch(/Snowbear|cookie/)
  expect((await first.ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)).toContain('A tray of Christmas cookies, one gone')
  await first.ui.unmount()

  // Once a day: no second tray the same afternoon.
  await clock.advance(2 * 3_600_000)
  const again = await turn($, 2)
  expect(again.line).toBeUndefined()
  await again.ui.unmount()

  // Christmas Day has its own line; the hat stays on when he is summoned.
  await clock.advance(2 * 86_400_000)
  const christmas = await turn($, 3)
  expect(christmas.line).toMatch(/^Merry Christmas\./)
  await christmas.ui.unmount()
  await $.command.run({ command: 'snowbear', args: '' })
  const summoned = await $.ui.mount(ABOVE)
  expect((await summoned.findAll({ type: 'Svg' }))[0].props.alt).toBe('Snowbear, a polar bear, in a Santa hat and reindeer antlers')
  await summoned.unmount()

  // After the 26th, the hat comes off and the cookies stop.
  await clock.advance(2 * 86_400_000)
  const after = await turn($, 4)
  expect(after.line).toBeUndefined()
  await after.ui.unmount()
  await $.command.run({ command: 'snowbear', args: '' })
  const plain = await $.ui.mount(ABOVE)
  expect((await plain.findAll({ type: 'Svg' }))[0].props.alt).toBe('Snowbear, a polar bear')
  await plain.unmount()
})

test('festive 0 turns the hat and the cookies off', async ($, on) => {
  mock.clock(on, { now: at(12, 24) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24, festive: 0 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const done = await turn($, 1)
  expect(done.line).toBeUndefined()
  await done.ui.unmount()
  await $.command.run({ command: 'snowbear', args: '' })
  const plain = await $.ui.mount(ABOVE)
  expect((await plain.findAll({ type: 'Svg' }))[0].props.alt).toBe('Snowbear, a polar bear')
  await plain.unmount()
})

test("New Year's Eve is December 31 and the small hours after", () => {
  expect(isNewYearsEve(at(12, 30, 23))).toBe(false)
  expect(isNewYearsEve(at(12, 31, 9))).toBe(true)
  expect(isNewYearsEve(at(1, 1, 2, 2027))).toBe(true)
  expect(isNewYearsEve(at(1, 1, 6, 2027))).toBe(false)
  expect(newYearOf(at(12, 31, 9))).toBe(2027)
  expect(newYearOf(at(1, 1, 2, 2027))).toBe(2027)
})

test("on New Year's Eve he wears a party hat and brings confetti, once", async ($, on) => {
  const clock = mock.clock(on, { now: at(12, 31, 20) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const eve = await turn($, 1)
  expect(eve.line).toMatch(/2026|2027/)
  expect(eve.alts).toEqual(['Snowbear, a polar bear, in a party hat, with confetti', 'A banner: Happy 2027'])
  await eve.ui.unmount()

  // Past midnight it is the same celebration: no second banner, but the hat stays on.
  await clock.advance(5 * 3_600_000)
  const late = await turn($, 2)
  expect(late.line).toBeUndefined()
  await late.ui.unmount()
  await $.command.run({ command: 'snowbear', args: '' })
  const summoned = await $.ui.mount(ABOVE)
  expect((await summoned.findAll({ type: 'Svg' }))[0].props.alt).toBe('Snowbear, a polar bear, in a party hat, with confetti')
  await summoned.unmount()
})

test('a celebration that starts after midnight says the new year has come', async ($, on) => {
  mock.clock(on, { now: at(1, 1, 1, 2027) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const newYear = await turn($, 1)
  expect(newYear.line).toMatch(/^It is 2027\. Snowbear stayed up\. Happy new year\./)
  await newYear.ui.unmount()
})

test('for Diwali he wears a marigold garland and brings a diya; for Holi he comes covered in colour', async ($, on) => {
  expect(isDiwali(at(10, 29, 20, 2027))).toBe(true)
  expect(isDiwali(at(10, 28, 9, 2027))).toBe(true)
  expect(isDiwali(at(10, 30, 9, 2027))).toBe(false)
  expect(isHoli(at(3, 1, 12, 2029))).toBe(true)
  expect(isHoli(at(3, 2, 12, 2029))).toBe(false)

  const clock = mock.clock(on, { now: at(10, 29, 14, 2027) })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24, mint: 0 } }
  engine(on, kept)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const bear = async (): Promise<string | undefined> => {
    await $.command.run({ command: 'snowbear', args: '' })
    const ui = await $.ui.mount(ABOVE)
    const alt = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)[0]
    await ui.unmount()

    return alt
  }

  expect(await bear()).toBe('Snowbear, a polar bear, in a marigold garland, with a lit diya for Diwali')

  await clock.advance(at(3, 22, 14, 2028) - at(10, 29, 14, 2027) - 11 * 86_400_000)
  expect(await bear()).toBe('Snowbear, a polar bear, covered in Holi colours')

  await clock.advance(5 * 86_400_000)
  expect(await bear()).toBe('Snowbear, a polar bear')

  kept.rules = { chance: 0, lull: 0, late: 24, mint: 0, festive: 0 }
  await clock.advance(at(10, 17, 14, 2028) - at(3, 16, 14, 2028))
  expect(await bear()).toBe('Snowbear, a polar bear')
})
