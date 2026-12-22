// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

test('every line the model writes for him is told never to flatter', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 5, 10, 14).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 1, lull: 0, late: 24 } }
  const prompts: string[] = []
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
  on('model.fork', (_, e) => {
    prompts.push(e.prompt)

    return { value: { isAnswered: true, text: 'The test passes now. Snowbear noted it.' } }
  })
  on('model.complete', (_, e) => {
    prompts.push(JSON.stringify(e))

    return { value: { isAnswered: true, text: 'Snowbear says no.' } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // A good turn: his line of acknowledgement.
  await $.prompt.submit({ text: 'fix the test', wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'make test' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)

  // A question for him.
  await $.command.run({ command: 'snowbear', args: 'is my code good' })

  expect(prompts.length).toBeGreaterThanOrEqual(2)

  for (const prompt of prompts) {
    expect(prompt).toContain('Never flatter')
  }
})
