// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { hobbiesFrom, progressOf, shipSvg, sit, treeSvg } from '../hooks/hobbies'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

/** The engine beneath the mod: a store by key, and the calls the mod makes. */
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
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Snowbear saw the listing. Tidy.' } }))
}

test('hobbies grow by sittings, a ship at a time, the juniper for good', () => {
  let h = hobbiesFrom(undefined)
  expect(progressOf(h, 'ship')).toEqual({ hobby: 'ship', stage: 0, number: 1 })

  for (let i = 0; i < 2 * 21; i += 1) {
    h = sit(h, i).hobbies
  }

  // 21 sittings each: the first ship done and the second at its stage 1; the juniper at its last.
  expect(progressOf(h, 'ship')).toEqual({ hobby: 'ship', stage: 1, number: 2 })
  expect(progressOf(h, 'tree').stage).toBe(5)
  expect(hobbiesFrom({ ship: 'x', tree: -3, next: 'boat' })).toMatchObject({ ship: 0, tree: 0, next: 'tree' })

  const pictures = [0, 1, 2, 3, 4, 5].flatMap(s => [shipSvg(s), treeSvg(s)])
  expect(new Set(pictures).size).toBe(12)
  expect(pictures.every(p => p.startsWith('<svg') && p.length < 131_072)).toBe(true)
})

test('after a quiet spell he works on a hobby, offers to show it, and shows it', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  const kept: Record<string, unknown> = { rules: { late: 24, chance: 0, lull: 15 } }
  engine(on, kept)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'list the files', wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })

  await clock.advance(14 * 60_000)
  const early = await $.ui.mount(ABOVE)
  expect(await early.find({ type: 'Text', text: /Snowbear/ })).toBeUndefined()
  await early.unmount()

  await clock.advance(2 * 60_000)
  expect(kept.hobbies).toMatchObject({ tree: 1, ship: 0, next: 'ship' })
  const ui = await $.ui.mount(ABOVE)
  const said = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
  // The first quiet-spell mention says what this is: his hobby, for when things are not busy.
  expect(said).toMatch(/^The juniper bonsai is Snowbear's hobby\. He tends it when things are not busy\. Snowbear potted a juniper cutting/)
  expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
  await ui.press({ key: 'show' })
  const drawn = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)
  expect(drawn).toEqual(['Snowbear, a polar bear', 'The juniper: a cutting in a pot'])
  await ui.unmount()

  // He stays until the person comes back, and their prompt sends him off.
  await $.prompt.submit({ text: 'next thing', wait: false, origin: { kind: 'composer' } })
  const gone = await $.ui.mount(ABOVE)
  expect(await gone.find({ type: 'Text', text: /juniper/ })).toBeUndefined()
  await gone.unmount()

  const why = await $.command.run({ command: 'snowbear', args: 'why' })
  expect(why.text).toMatch(/quiet for 15 min: a sitting on the juniper; he comes to say so/)
})

test('unprompted, he brings up his hobbies about twice a day: at most once in 5 hours, across sessions', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  const kept: Record<string, unknown> = { rules: { late: 24, chance: 0 } }
  engine(on, kept)
  const quietTurn = async (n: number): Promise<string | undefined> => {
    await $.prompt.submit({ text: `task ${n}`, wait: false, origin: { kind: 'composer' } })
    await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: `t${n}`, reason: 'answer' })
    await clock.advance(16 * 60_000)
    const ui = await $.ui.mount(ABOVE)
    const said = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
    await ui.unmount()

    return said
  }

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await quietTurn(1)).toMatch(/hobby/)

  // Lulls an hour apart: he keeps working on them, quietly, and says nothing.
  for (let n = 2; n <= 4; n += 1) {
    await clock.advance(60 * 60_000)
    expect(await quietTurn(n)).toBeUndefined()
  }

  expect((kept.hobbies as { tree: number; ship: number }).tree + (kept.hobbies as { ship: number }).ship).toBe(4)

  // Five hours on, the next lull brings him back.
  await clock.advance(60 * 60_000)
  expect(await quietTurn(5)).toMatch(/Snowbear/)

  const why = await $.command.run({ command: 'snowbear', args: 'why' })
  expect(why.text).toMatch(/he stays away \(he brought up a hobby less than 300 min ago\)/)
})

test('a prompt before the quiet spell ends stops it', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  const kept: Record<string, unknown> = { rules: { late: 24, chance: 0, lull: 15 } }
  engine(on, kept)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(10 * 60_000)
  await $.prompt.submit({ text: 'more work', wait: false, origin: { kind: 'composer' } })
  await clock.advance(10 * 60_000)
  expect(kept.hobbies).toBeUndefined()
})

test('small talk brings up both hobbies; /snowbear hobby shows them', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  const kept: Record<string, unknown> = { rules: { late: 24, chance: 0 }, hobbies: { ship: 13, tree: 7 } }
  engine(on, kept)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'how was your weekend?', wait: false, origin: { kind: 'composer' } })
  await $.turn.complete({ answer: 'Quiet.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(10)

  const ui = await $.ui.mount(ABOVE)
  const said = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
  expect(said).toMatch(/ships in bottles/)
  expect(said).toMatch(/Ship number 1: in the bottle, masts down\./)
  expect(said).toMatch(/The juniper: trunk bent\./)
  await ui.press({ key: 'show' })
  expect(await ui.findAll({ type: 'Svg' })).toHaveLength(3)
  await ui.unmount()

  const shown = await $.command.run({ command: 'snowbear', args: 'hobby' })
  expect(shown.text).toMatch(/Ship number 1: in the bottle, masts down\. The juniper: trunk bent\./)

  const rules = await $.command.run({ command: 'snowbear', args: 'rules' })
  expect(rules.text).toMatch(/Unprompted, he brings them up after 15 quiet minutes, at most once every 300 minutes across all sessions\./)
})

test('now and then a good-turn visit mentions a hobby', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  const kept: Record<string, unknown> = { rules: { late: 24, chance: 1, gap: 0, hobbyChance: 1 }, hobbies: { ship: 9 } }
  engine(on, kept)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'list the files', wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(10)

  const ui = await $.ui.mount(ABOVE)
  const said = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
  expect(said).toMatch(/^Snowbear saw the listing\. Tidy\. Off the clock: (ship number 1, rigging threaded|the juniper, a cutting in a pot)\. ?$/)
  expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
  await ui.unmount()
})
