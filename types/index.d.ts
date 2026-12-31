export type Visit = {
  line: string
  seq: number
  /** What brought him: trouble keeps its line up over a hobby mention. */
  kind?: 'trouble' | 'good' | 'hobby' | 'summoned' | 'moment'
  /** Hobbies he offers to show, as a button. */
  offer?: ('ship' | 'tree')[]
  /** Hobbies he is showing, with the stage each stood at. */
  show?: { hobby: 'ship' | 'tree'; stage: number; number: number }[]
  /** He was just patted on the head, and is happy about it. */
  patted?: boolean
  /** He holds his axe and offers to help with the bugs, as a button. */
  axe?: boolean
  /** He offers what he brought (the cookies or the mints), as a button. */
  treat?: boolean
  /** A small drawing he brings: cocoa, cookies, mints, a New Year's banner, or the ships he gave. */
  picture?:
    | 'cocoa'
    | 'cookies'
    | 'cookie-taken'
    | 'mints'
    | 'mint-taken'
    | { newYear: number }
    | { gifts: { number: number; name: string; at: number }[] }
}

declare module 'claude-code' {
  interface PluginState {
    snowbear: { visit: Visit | null }
  }
  /** The mod's own tool (`$.tool.register` in hooks/register.tsx): its arguments. */
  interface McpToolInputs {
    mcp__snowbear__rules: { action: 'get' | 'set' | 'reset'; changes?: Record<string, number> }
  }
}
