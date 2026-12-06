export type Kind = 'learning' | 'outsourcing' | 'neutral'

/** One judged prompt, as kept in the store and shown in the pane. */
export type Entry = { at: number; kind: Kind; topic?: string; reasons: string[] }

/** The last seven days, summed for the pane. */
export type Week = {
  learning: number
  outsourcing: number
  neutral: number
  topics: { at: number; topic: string }[]
}

declare module 'claude-code' {
  interface PluginState {
    'clawd-scholar': {
      last: Shaped<Entry | null>
      week: Shaped<Week>
      coach: boolean
    }
  }
}
