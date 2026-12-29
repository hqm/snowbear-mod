// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { PATTED } from '../hooks/pat'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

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
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Snowbear is here.' } }))
}

/** The pat line he is showing, if any. */
const patLine = async (ui): Promise<string | undefined> =>
  (await ui.findAll({ type: 'Text' })).map(t => t.text.replace(/ ?$/, '')).find(t => (PATTED as readonly string[]).includes(t))

test('a click on his head is a pat, and he likes it', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  engine(on, { rules: { chance: 0, lull: 0, late: 24 } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await $.command.run({ command: 'snowbear', args: 'hobby' })
  const ui = await $.ui.mount(ABOVE)
  const before = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)
  expect(before[0]).toBe('Snowbear, a polar bear')

  await ui.press({ key: 'pat' })
  const bear = (await ui.findAll({ type: 'Svg' }))[0]
  expect(bear.props.alt).toBe('Snowbear, a polar bear, being patted on the head, eyes closed, happy')
  expect(bear.props.source).toContain('class="pat"')
  expect(PATTED).toContain(await patLine(ui))
  // What he was showing stays: his hobby drawings are still there.
  expect((await ui.findAll({ type: 'Svg' })).length).toBe(before.length)
  const said = await patLine(ui)

  // Two seconds on, his face is back to normal; his line stays.
  await clock.advance(1_900)
  expect((await ui.findAll({ type: 'Svg' }))[0].props.alt).toMatch(/being patted/)
  await clock.advance(200)
  expect((await ui.findAll({ type: 'Svg' }))[0].props.alt).toBe('Snowbear, a polar bear')
  expect(await patLine(ui)).toBe(said)

  // After a while, the visit ends as an answer's does.
  await clock.advance(89_000)
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('in the terminal a Pat button does the same', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  engine(on, { rules: { chance: 0, lull: 0, late: 24 } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  await $.command.run({ command: 'snowbear', args: '' })
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  await ui.press({ key: 'pat' })
  expect((await ui.find({ type: 'Text', text: /ʕ/ }))?.text).toMatch(/^ʕ ˘ᴥ˘ʔ /)
  await ui.unmount()
})

test('every pat line comes up once before any comes again', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  engine(on, { rules: { chance: 0, lull: 0, late: 24 } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await $.command.run({ command: 'snowbear', args: '' })
  const ui = await $.ui.mount(ABOVE)
  const seen: (string | undefined)[] = []
  for (let i = 0; i < PATTED.length; i += 1) {
    await ui.press({ key: 'pat' })
    seen.push(await patLine(ui))
  }
  expect([...seen].sort()).toEqual([...PATTED].sort())
  await ui.unmount()
})
