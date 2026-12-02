// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, test } from 'claude-code/testing'

test('rules are explained, changed by command and by tool, and reset', async ($, on) => {
  // Each hook here stands for the engine beneath the mod.
  let kept: unknown
  on('store.get', () => ({ value: kept }))
  on('store.set', (_, e) => {
    kept = e.value

    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const said = await $.command.run({ command: 'snowbear', args: 'rules' })
  expect(said.text).toMatch(/comes 60 times in 100/)
  expect(said.text).toMatch(/He stays 25 seconds after a good turn and 45 seconds when work goes badly/)
  expect(said.text).toMatch(/\/snowbear set <name> <value>/)

  const set = await $.command.run({ command: 'snowbear', args: 'set chance 0.9' })
  expect(set.text).toMatch(/comes 90 times in 100/)
  expect((kept as { chance: number }).chance).toBe(0.9)

  const bad = await $.command.run({ command: 'snowbear', args: 'set nonsense 3' })
  expect(bad.text).toMatch(/did not understand/)

  await $.command.run({ command: 'snowbear', args: 'less' })
  expect((kept as { gap: number }).gap).toBe(16)

  await $.command.run({ command: 'snowbear', args: 'set stay 0' })
  const forever = await $.command.run({ command: 'snowbear', args: 'set trouble-stay 0' })
  expect(forever.text).toMatch(/He stays until the next prompt,/)

  const tool = await $.tool.run({ tool: 'mcp__snowbear__rules', action: 'set', changes: { stay: 30, chance: 5 } })
  expect((tool.result as { rules: { stay: number; chance: number } }).rules).toMatchObject({ stay: 30, chance: 1 })

  const reset = await $.tool.run({ tool: 'mcp__snowbear__rules', action: 'reset' })
  expect((reset.result as { rules: { chance: number } }).rules.chance).toBe(0.6)
})
