// @ts-nocheck: the events below carry only the fields the mod reads, not each event's full input.
import { expect, mock, test } from 'claude-code/testing'

import { finishedShips, hobbiesFrom, shipName, shipToGive } from '../hooks/hobbies'

const ABOVE = { plugin: 'snowbear', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

test('a finished ship waits to be given; names that will not do are replaced', () => {
  expect(finishedShips(hobbiesFrom({ ship: 14 }))).toBe(0)
  expect(finishedShips(hobbiesFrom({ ship: 15 }))).toBe(1)
  expect(shipToGive(hobbiesFrom({ ship: 15 }))).toBe(1)
  expect(shipToGive(hobbiesFrom({ ship: 15, shelf: [{ number: 1, name: 'The Flaky Test', at: 0 }] }))).toBeUndefined()
  expect(shipName('"The Flaky Test."', () => 'x')).toBe('The Flaky Test')
  expect(shipName('Snowbear thinks this ship should be called something long. Like this.', names => names[0])).toBe('The Steady Paw')
})

test('through a rough stretch and out the other side, he gives a finished ship', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 18, 14, 0).getTime() })
  const kept: Record<string, unknown> = { rules: { chance: 0, lull: 0, late: 24 }, hobbies: { ship: 15 } }
  let failing = false
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'snowbear' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__snowbear__rules' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {}, isError: failing }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.fork', (_, e) => ({
    value: { isAnswered: true, text: e.prompt.includes('Name the ship') ? 'The Flaky Test' : 'Snowbear sees the trouble. Steady.' },
  }))
  const turn = async (n: number, fail: boolean) => {
    failing = fail
    await $.prompt.submit({ text: `task ${n}`, wait: false, origin: { kind: 'composer' } })
    await $.tool.call({ tool: 'Bash', command: 'make' })
    await $.tool.call({ tool: 'Bash', command: 'make' })
    await $.turn.complete({ answer: 'Done.', durationMs: 10, isAborted: false, turnId: `t${n}`, reason: 'answer' })
    await clock.advance(10)
    const ui = await $.ui.mount(ABOVE)
    const line = (await ui.find({ type: 'Text', text: /Snowbear/ }))?.text
    const alts = (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.alt)
    await ui.unmount()

    return { line, alts }
  }

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await turn(1, true)).line).toMatch(/trouble/)

  const given = await turn(2, false)
  expect(given.line).toMatch(/^Snowbear finished ship number 1\. It is yours\. He named it The Flaky Test/)
  expect(given.alts).toContain('Ship number 1 in a bottle: The Flaky Test')
  expect(kept.hobbies).toMatchObject({ shelf: [{ number: 1, name: 'The Flaky Test' }] })

  // Another rough stretch: no finished ship left, so no gift.
  await clock.advance(10 * 60_000)
  await turn(3, true)
  expect((await turn(4, false)).line ?? '').not.toMatch(/It is yours/)

  const shelf = await $.command.run({ command: 'snowbear', args: 'shelf' })
  expect(shelf.text).toBe('One ship on your shelf: The Flaky Test. Snowbear dusts it.')
})
