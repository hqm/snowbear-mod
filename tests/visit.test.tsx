// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

test('after a good turn Snowbear comes by himself and stays', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000_000 })
  let stay = 0
  on('store.get', (_, e) => ({ value: e.key === 'rules' ? { chance: 1, gap: 0, stay, late: 24 } : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.fork', () => ({ value: { isAnswered: true, text: 'Snowbear saw the listing. Tidy.' } }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'list the files', wait: false, origin: { kind: 'composer' } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(10)

  const ui = await $.ui.mount(ABOVE)
  expect((await ui.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/Snowbear saw the listing/)
  await ui.unmount()

  // rules.stay is 0: he is still there much later, and leaves at the next prompt.
  await clock.advance(10 * 60_000)
  const later = await $.ui.mount(ABOVE)
  expect((await later.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/Snowbear saw the listing/)
  await later.unmount()

  // A background task's notification starts a turn and does not send him away.
  await $.prompt.submit({ text: 'task done', wait: false, origin: { kind: 'task-notification' } })
  const kept = await $.ui.mount(ABOVE)
  expect((await kept.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/Snowbear saw the listing/)
  await kept.unmount()

  const why = await $.command.run({ command: 'snowbear', args: 'why' })
  expect(why.text).toMatch(/a good turn, he comes/)
  expect(why.text).toMatch(/he appeared, with a line about the work/)

  // The person's next prompt does.
  await $.prompt.submit({ text: 'thanks', wait: false, origin: { kind: 'composer' } })
  const gone = await $.ui.mount(ABOVE)
  expect(await gone.find({ type: 'Text', text: /Snowbear saw/ })).toBeUndefined()
  await gone.unmount()

  // With a stay in seconds he leaves by himself.
  stay = 25
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: 't2', reason: 'answer' })
  await clock.advance(10)
  const back = await $.ui.mount(ABOVE)
  expect((await back.find({ type: 'Text', text: /Snowbear/ }))?.text).toMatch(/Snowbear saw the listing/)
  await back.unmount()
  await clock.advance(26_000)
  const left = await $.ui.mount(ABOVE)
  expect(await left.find({ type: 'Text', text: /Snowbear saw/ })).toBeUndefined()
  await left.unmount()
})
