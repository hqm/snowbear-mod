// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { DAY_MS, hobbiesFrom, onNow, progressOf, shipSvg, tend, treeSvg } from '../hooks/hobbies'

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

test('one hobby at a time: the juniper until grown, then a ship until finished, then a rest, then a new juniper', () => {
  let h = hobbiesFrom(undefined)
  let now = 0
  const said: string[] = []
  const gaps: number[] = []

  for (let i = 0; i < 13; i += 1) {
    const done = tend(h, now, 42, 30, i % 2 === 0 ? 0 : 1)
    said.push(`${done.progress.hobby}${done.progress.number}:${done.progress.stage}`)
    gaps.push((done.hobbies.nextAt - now) / DAY_MS)
    h = done.hobbies
    now = h.nextAt
  }

  expect(said).toEqual([
    'tree1:0', 'tree1:1', 'tree1:2', 'tree1:3', 'tree1:4', 'tree1:5',
    'ship1:0', 'ship1:1', 'ship1:2', 'ship1:3', 'ship1:4', 'ship1:5',
    'tree2:0',
  ])
  // About six weeks between updates, give or take; about a month's rest after the ship.
  expect(gaps.every((d, i) => (i === 11 ? d >= 25.5 && d <= 34.5 : d >= 35.7 && d <= 48.3))).toBe(true)
  expect(new Set(gaps.map(d => Math.round(d))).size).toBeGreaterThan(1)
  expect(progressOf(h, 'ship')).toEqual({ hobby: 'ship', stage: 5, number: 1 })

  // From an older version: a juniper grown past its last stage stays the first, and the ship is next.
  expect(hobbiesFrom({ ship: 7, tree: 40, next: 'tree', lastMentionAt: 5 })).toMatchObject({ ship: 7, tree: 15, turn: 'ship', fresh: true, nextAt: 5 + 42 * DAY_MS })
  expect(hobbiesFrom({ ship: 'x', tree: -3, turn: 'boat' })).toMatchObject({ ship: 0, tree: 0, turn: 'tree', nextAt: 0 })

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
  expect(kept.hobbies).toMatchObject({ tree: 0, ship: 0, turn: 'tree', fresh: false })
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
  expect(why.text).toMatch(/quiet for 15 min: an update on the juniper, he comes to say so; next, the juniper, in \d+(\.\d+)? days/)
})

test('unprompted, he gives an update about once every six weeks, across sessions', async ($, on) => {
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
  expect(await quietTurn(1)).toMatch(/juniper cutting/)

  // Quiet spells over the next month: he says nothing, and the juniper does not move.
  for (let n = 2; n <= 5; n += 1) {
    await clock.advance(7 * DAY_MS)
    expect(await quietTurn(n)).toBeUndefined()
  }

  expect(kept.hobbies).toMatchObject({ tree: 0, ship: 0, turn: 'tree' })
  const why = await $.command.run({ command: 'snowbear', args: 'why' })
  expect(why.text).toMatch(/he stays away \(his next hobby update is due in \d+(\.\d+)? days\)/)

  // Seven weeks on, the next quiet spell brings the juniper's next stage, and only the juniper's.
  await clock.advance(21 * DAY_MS)
  expect(await quietTurn(6)).toMatch(/first copper wire on the juniper/)
  expect(kept.hobbies).toMatchObject({ tree: 3, ship: 0, turn: 'tree' })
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

test('small talk brings up the hobby he is on; /snowbear hobby shows only that one', async ($, on) => {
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
  expect(said).toMatch(/The juniper: trunk bent\./)
  expect(said).not.toMatch(/Ship number/)
  await ui.press({ key: 'show' })
  expect(await ui.findAll({ type: 'Svg' })).toHaveLength(2)
  await ui.unmount()

  const shown = await $.command.run({ command: 'snowbear', args: 'hobby' })
  expect(shown.text).toMatch(/^The juniper: trunk bent\./)
  expect(shown.text).not.toMatch(/Ship number/)

  // /snowbear ship still shows the ship, when asked by name.
  const ship = await $.command.run({ command: 'snowbear', args: 'ship' })
  expect(ship.text).toMatch(/^Ship number 1: in the bottle, masts down\./)

  const rules = await $.command.run({ command: 'snowbear', args: 'rules' })
  expect(rules.text).toMatch(/one at a time: the juniper until it is grown, then a ship until it is finished, then about 30 days of rest, then a new juniper\. Unprompted, he gives an update about once every 42 days, give or take a few, after 15 quiet minutes\./)
})

test('onNow: only the hobby he is on; a finished ship while he rests; nothing drawn before the next is begun', () => {
  const tree = onNow(hobbiesFrom({ ship: 3, tree: 7, turn: 'tree' }))
  expect(tree.text).toBe('The juniper: trunk bent.')
  expect(tree.show.map(p => p.hobby)).toEqual(['tree'])

  const resting = onNow(hobbiesFrom({ ship: 15, tree: 15, turn: 'rest' }))
  expect(resting.text).toBe('Snowbear is resting his paws. Ship number 1: masts raised, finished.')
  expect(resting.show).toHaveLength(1)

  // Juniper 2 grown, ship 1 finished, ship 2 not begun.
  const next = onNow(hobbiesFrom({ ship: 15, tree: 33, turn: 'ship', fresh: true }))
  expect(next.text).toBe('Ship number 2 is next. Snowbear has not started it yet.')
  expect(next.show).toEqual([])
})
