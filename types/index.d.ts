export type Visit = { line: string; seq: number }

declare module 'claude-code' {
  interface PluginState {
    snowbear: { visit: Visit | null }
  }
}
