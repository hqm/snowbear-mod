// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const
const DAY = 86_400_000

function engine(on, kept: Record<string, unknown>, sent: string[]) {
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => {
    if (e.origin?.kind === 'plugin') {
      sent.push(e.text)
    }

    return { text: e.text }
  })
  on('tool.call', () => ({ result: {}, isError: true }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Rough patch. Snowbear has seen worse.' } }))
}

/** A turn where every one of `n` tool calls fails. */
async function badTurn($, id: string, n: number) {
  await $.prompt.submit({ text: `fix it ${id}`, wait: false, origin: { kind: 'composer' } })

  for (let i = 0; i < n; i++) {
    await $.tool.call({ tool: 'Bash', command: 'make' })
  }

  await $.turn.complete({ answer: 'Failed.', durationMs: 10, isAborted: false, turnId: id, reason: 'answer' })
}

async function bear($, clock) {
  // The ordinary trouble visit comes on the clock, once the model has given its line.
  await clock.advance(1)
  const ui = await $.ui.mount(ABOVE)
  const alts = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)
  const line = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text

  return { ui, alts, line }
}

test('when very many things go wrong he brings his axe, and Help sends Claude after the bugs', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 } }
  const sent: string[] = []
  engine(on, kept, sent)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await badTurn($, 't1', 5)
  const visit = await bear($, clock)
  expect(visit.alts[0]).toBe('Snowbear, a polar bear, holding an axe')
  expect(visit.line).toMatch(/axe/)
  await visit.ui.press({ key: 'axe-help' })
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatch(/^Snowbear is helping with the bugs\./)
  expect((await visit.ui.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/^Snowbear is on it\./)
  await visit.ui.unmount()

  // Months later, another storm of bugs: the ordinary trouble visit, no axe.
  await clock.advance(100 * DAY)
  await badTurn($, 't2', 5)
  const again = await bear($, clock)
  expect(again.alts[0]).toBe('Snowbear, a polar bear')
  await again.ui.unmount()

  // Past 150 days, the axe again.
  await clock.advance(60 * DAY)
  await badTurn($, 't3', 5)
  const later = await bear($, clock)
  expect(later.alts[0]).toBe('Snowbear, a polar bear, holding an axe')
  await later.ui.unmount()
})

test('ordinary trouble does not bring the axe, and axe 0 means never', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 } }
  engine(on, kept, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await badTurn($, 't1', 2)
  const trouble = await bear($, clock)
  expect(trouble.alts[0]).toBe('Snowbear, a polar bear')
  await trouble.ui.unmount()

  kept.rules = { chance: 0, lull: 0, late: 24, axe: 0 }
  await clock.advance(DAY)
  await badTurn($, 't2', 8)
  const never = await bear($, clock)
  expect(never.alts[0]).toBe('Snowbear, a polar bear')
  await never.ui.unmount()
})
