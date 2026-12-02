export type Visit = { line: string; seq: number }

declare module 'claude-code' {
  interface PluginState {
    snowbear: { visit: Visit | null }
  }
  /** The mod's own tool (`$.tool.register` in hooks/register.tsx): its arguments. */
  interface McpToolInputs {
    mcp__snowbear__rules: { action: 'get' | 'set' | 'reset'; changes?: Record<string, number> }
  }
}
