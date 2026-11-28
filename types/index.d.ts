export type Status = 'idle' | 'working' | 'done' | 'error'

declare module 'claude-code' {
  interface PluginState {
    'prompt-master': {
      status: Status
      previous: string | null
      note: string | null
      isHidden: boolean
    }
  }
}
