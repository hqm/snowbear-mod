// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { isLate, nightOf } from '../hooks/moments'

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

test('he counts what gets done, and says so only at milestones', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 18, 14, 0).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0 }, tally: { good: 23, recoveries: 0 } }
  let failing = false
  engine(on, kept, () => failing)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await turn($, 1)
  expect((await shown($)).line).toBeUndefined()
  await clock.advance(60_000)

  await turn($, 2)
  const said = await shown($)
  expect(said.line).toMatch(/25/)
  expect(said.alts).toContain('A tally card: 25')
  expect(kept.tally).toMatchObject({ good: 25 })

  // A turn that went badly, then one that went well: a turnaround, counted.
  await $.prompt.submit({ text: 'fix it', wait: false, origin: { kind: 'composer' } })
  failing = true
  await $.tool.call({ tool: 'Bash', command: 'make' })
  await $.tool.call({ tool: 'Bash', command: 'make' })
  await $.turn.complete({ answer: 'Failed.', durationMs: 10, isAborted: false, turnId: 't3', reason: 'answer' })
  failing = false
  await turn($, 4)
  expect(kept.tally).toMatchObject({ good: 26, recoveries: 1 })

  const count = await $.command.run({ command: 'snowbear', args: 'count' })
  expect(count.text).toMatch(/26 things done since he started, 1 of them after the work had gone badly/)
})
