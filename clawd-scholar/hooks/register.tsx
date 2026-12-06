import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Entry, Week } from '../types'
import { classify } from './classify'

const PANE = 'clawd-scholar'
const TITLE = 'Clawd 🎓'
const DAY = 24 * 60 * 60 * 1000
const KEEP_DAYS = 60

const EMPTY: Week = { learning: 0, outsourcing: 0, neutral: 0, topics: [] }
const last = atom({ plugin: 'clawd-scholar', key: 'last' } as const, null, { shape: 'entry-1' })
const week = atom({ plugin: 'clawd-scholar', key: 'week' } as const, EMPTY, { shape: 'week-1' })
const coach = atom({ plugin: 'clawd-scholar', key: 'coach' } as const, true)

const ORANGE = '#D97757'
const CAP = '#3B3B3B'
const GOLD = '#E8B931'
const GREEN = '#5FA35F'
const RED = '#C9503F'

const NUDGE =
  'Study-buddy note from the student\'s Clawd Scholar plugin: this prompt looks like a whole homework ' +
  'or assignment question pasted in. Act as a tutor. Start by asking what they have tried or which ' +
  'part is confusing, give a hint or the key idea and the first step, and check their understanding. ' +
  'Do not hand over a complete final solution unless they ask again after attempting it. Be warm, not preachy.'

// ---- persistence ---------------------------------------------------------

async function loadLog($: EngineInterface): Promise<Entry[]> {
  const raw = await $.store.get('log')

  return Array.isArray(raw) ? (raw as Entry[]) : []
}

function summarize(log: Entry[], now: number): Week {
  const recent = log.filter(one => one.at > now - 7 * DAY)
  const seen = new Set<string>()
  const topics: Week['topics'] = []
  for (const one of [...recent].reverse()) {
    const key = one.topic?.toLowerCase()
    if (one.kind === 'learning' && one.topic && key && !seen.has(key)) {
      seen.add(key)
      topics.push({ at: one.at, topic: one.topic })
    }
  }

  return {
    learning: recent.filter(one => one.kind === 'learning').length,
    outsourcing: recent.filter(one => one.kind === 'outsourcing').length,
    neutral: recent.filter(one => one.kind === 'neutral').length,
    topics,
  }
}

async function refresh($: EngineInterface) {
  const now = await $.clock.now()
  const summary = summarize(await loadLog($), now)
  await update($, week, () => summary)
  $.ui.status(`🎓 Clawd · learned ${summary.learning} · outsourced ${summary.outsourcing} this week`)

  return summary
}

// ---- words ---------------------------------------------------------------

type Mood = 'happy' | 'calm' | 'uneasy'

function moodOf(entry: Entry | null, summary: Week): Mood {
  if (entry?.kind === 'learning') return 'happy'
  if (entry?.kind === 'outsourcing') return 'uneasy'
  if (summary.outsourcing > summary.learning + 1) return 'uneasy'

  return summary.learning > 0 ? 'happy' : 'calm'
}

function speech(mood: Mood, entry: Entry | null): string {
  if (!entry) return 'Hi! Ask me "why" and watch me light up.'
  if (entry.kind === 'learning') {
    return entry.topic ? `Ooh, good question! Adding it to your list.` : 'Love that you\'re digging in.'
  }
  if (entry.kind === 'outsourcing') {
    return 'Uh… that looks like the whole homework. What part is tripping you up?'
  }

  return mood === 'uneasy' ? 'Try asking *why* next time. Future-you will thank you.' : 'Okay! I\'m listening.'
}

/** Clawd as plain text, for apps that show a command's text but not its drawing. */
function art(mood: Mood, words: string): string {
  const eyes = mood === 'uneasy' ? '▐▙███▟▌' : '▐▛███▜▌'
  const side = mood === 'happy' ? ' ✦' : mood === 'uneasy' ? ' ╹' : ''

  return [
    ' ▗▄▄▄▄▄▄▄▖',
    ' ▝▀▜███▛▀▘┐',
    `  ${eyes} ●    Clawd 🎓`,
    ` ▝▜█████▛▘${side}   “${words}”`,
    '   ▘▘ ▝▝',
  ].join('\n')
}

function weekText(summary: Week): string {
  if (summary.topics.length === 0) {
    return 'Nothing on your "things I actually learned" list yet this week.\nTry a prompt like "explain why …" or "help me understand …".'
  }
  const lines = summary.topics.map(one => {
    const day = new Date(one.at).toLocaleDateString(undefined, { weekday: 'short' })

    return `  • ${one.topic}  (${day})`
  })

  return [
    `🎓 Things I actually learned this week (${summary.topics.length}):`,
    ...lines,
    '',
    `Learning prompts: ${summary.learning} · Outsourcing prompts: ${summary.outsourcing} · Other: ${summary.neutral}`,
  ].join('\n')
}

// ---- hooks ---------------------------------------------------------------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'clawd', description: 'Open Clawd Scholar. Args: coach on|off, reset' })
    await $.command.register({ name: 'learned', description: 'Show this week\'s "things I actually learned" list' })
    const stored = await $.store.get('coach')
    if (typeof stored === 'boolean') await update($, coach, () => stored)
    await refresh($)
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'clawd' }, async ($, e) => {
    const [word, value] = e.args.trim().toLowerCase().split(/\s+/)
    if (word === 'coach' && (value === 'on' || value === 'off')) {
      const isOn = value === 'on'
      await $.store.set('coach', isOn)
      await update($, coach, () => isOn)

      return {
        text: isOn
          ? 'Coach mode on: when you paste a whole homework question, Clawd asks Claude to tutor with hints first.'
          : 'Coach mode off: Clawd only watches and reacts; Claude answers normally.',
      }
    }
    if (word === 'reset') {
      await $.store.delete('log')
      await update($, last, () => null)
      await refresh($)

      return { text: 'Clawd forgot your history. Fresh start!' }
    }
    await $.ui.open({ id: PANE, title: TITLE })

    const summary = await refresh($)
    const entry = await read($, last)
    const mood = moodOf(entry, summary)

    return {
      text:
        art(mood, speech(mood, entry)) +
        '\n\n' +
        weekText(summary) +
        '\n\nCommands: /learned · /clawd coach on|off · /clawd reset',
    }
  })

  on('command.run', { command: 'learned' }, async $ => {
    const summary = await refresh($)
    const entry = await read($, last)
    const mood = moodOf(entry, summary)

    return { text: art(mood, speech(mood, entry)) + '\n\n' + weekText(summary) }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || e.origin?.kind === 'plugin' || !e.text.trim()) {
      return next(e)
    }
    const now = await $.clock.now()
    const entry = classify(e.text, now)
    const log = [...(await loadLog($)), entry].filter(one => one.at > now - KEEP_DAYS * DAY)
    await $.store.set('log', log)
    await update($, last, () => entry)
    await refresh($)

    if (entry.kind === 'outsourcing') {
      $.ui.toast('🎓 Clawd is a little uneasy: that looks like a whole homework question.')
      if (await read($, coach)) {
        return next({ ...e, context: [...(e.context ?? []), NUDGE] })
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const T = $.ui.resolve(e)
    const entry = await read($, last)
    const summary = await read($, week)
    const isCoach = await read($, coach)
    const room = Math.max(3, (e.viewport?.rows ?? 30) - 22)

    return (
      <T.Box flexDirection="column">
        {card(T, moodOf(entry, summary), speech(moodOf(entry, summary), entry), entry)}
        <T.Text> </T.Text>
        {weekView(T, summary, e.props.bodyColumns ?? 32, room)}
        <T.Text> </T.Text>
        <T.Button
          key="coach"
          label={isCoach ? 'Coach mode: on' : 'Coach mode: off'}
          onPress={async () => {
            const flipped = !isCoach
            await $.store.set('coach', flipped)
            await update($, coach, () => flipped)
          }}
        />
      </T.Box>
    )
  })

  // Clawd reacts right under each prompt you send, so it shows up in every app,
  // including ones that don't show side panes.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const row = await next(e)
    const text = e.props.text
    if (e.props.origin.kind !== 'composer' || e.props.task || e.props.from || text.trim().startsWith('/')) {
      return row
    }
    const entry = classify(text, 0)
    if (entry.kind === 'neutral') return row
    const T = $.ui.resolve(e)
    const mood: Mood = entry.kind === 'learning' ? 'happy' : 'uneasy'
    const words =
      entry.kind === 'learning'
        ? entry.topic
          ? `Ooh, a real question! Added to your list: “${entry.topic}”`
          : 'Ooh, a real question! Love that you\'re digging in.'
        : 'Uh… that looks like the whole homework. What part is tripping you up?'

    return (
      <T.Box flexDirection="column">
        {row}
        <T.Box flexDirection="column" borderStyle="round" borderColor={mood === 'happy' ? GREEN : RED} paddingX={1}>
          {card(T, mood, words, entry)}
        </T.Box>
      </T.Box>
    )
  })

  // /clawd and /learned draw Clawd and the weekly list right in the chat.
  on('ui.render', { component: 'CommandOutput', props: { command: 'clawd' } }, async ($, e, next) =>
    e.props.isErrored ? next(e) : commandTree($, $.ui.resolve(e), e.props.args.trim() ? e.props.text : '', e.viewport?.columns),
  )
  on('ui.render', { component: 'CommandOutput', props: { command: 'learned' } }, async ($, e, next) =>
    e.props.isErrored ? next(e) : commandTree($, $.ui.resolve(e), '', e.viewport?.columns),
  )
}

// ---- drawing -------------------------------------------------------------

async function commandTree($: EngineInterface, T: Table, note: string, columns = 60) {
  const entry = await read($, last)
  const summary = await read($, week)
  const mood = moodOf(entry, summary)

  return (
    <T.Box flexDirection="column" borderStyle="round" borderColor={ORANGE} paddingX={1}>
      {card(T, mood, note || speech(mood, entry), null)}
      <T.Text> </T.Text>
      {weekView(T, summary, columns, 50)}
    </T.Box>
  )
}

type Table = ReturnType<EngineInterface['ui']['resolve']>

/** Clawd in a cap, with a speech line beside it. */
function card(T: Table, mood: Mood, words: string, entry: Entry | null) {
  const body = mood === 'uneasy' ? '#C98A5F' : ORANGE
  const eyes = mood === 'uneasy' ? '▐▙███▟▌' : '▐▛███▜▌'
  const side = mood === 'happy' ? ' ✦' : mood === 'uneasy' ? ' ╹' : '  '
  const sideColor = mood === 'happy' ? GOLD : '#6FA8DC'

  return (
    <T.Box flexDirection="row">
      <T.Box flexDirection="column" marginRight={2}>
        <T.Text mono>{' ▗▄▄▄▄▄▄▄▖  '}</T.Text>
        <T.Box flexDirection="row">
          <T.Text mono>{' ▝▀▜███▛▀▘'}</T.Text>
          <T.Text color={GOLD} mono>{'┐ '}</T.Text>
        </T.Box>
        <T.Box flexDirection="row">
          <T.Text color={body} mono>{'  ' + eyes}</T.Text>
          <T.Text color={GOLD} mono>{' ●'}</T.Text>
        </T.Box>
        <T.Box flexDirection="row">
          <T.Text color={body} mono>{' ▝▜█████▛▘'}</T.Text>
          <T.Text color={sideColor} mono>{side}</T.Text>
        </T.Box>
        <T.Text color={body} mono>{'   ▘▘ ▝▝    '}</T.Text>
      </T.Box>
      <T.Box flexDirection="column" flexShrink={1}>
        <T.Text bold>Clawd 🎓</T.Text>
        <T.Text italic>“{words}”</T.Text>
        {entry && entry.reasons.length > 0 && (
          <T.Text dimColor>Why I think so: {entry.reasons.slice(0, 3).join(', ')}</T.Text>
        )}
      </T.Box>
    </T.Box>
  )
}

/** The learning bar and the "things I actually learned" list. */
function weekView(T: Table, summary: Week, columns: number, room: number) {
  const total = summary.learning + summary.outsourcing
  const width = Math.max(10, Math.min(24, columns - 16))
  const filled = total === 0 ? 0 : Math.round((summary.learning / total) * width)
  const pct = total === 0 ? '—' : `${Math.round((summary.learning / total) * 100)}%`

  return (
    <T.Box flexDirection="column">
      <T.Text bold>Learning vs. outsourcing (7 days)</T.Text>
      <T.Box flexDirection="row">
        <T.Text color={GREEN} mono>{'█'.repeat(filled)}</T.Text>
        <T.Text color={RED} mono>{'█'.repeat(total === 0 ? 0 : width - filled)}</T.Text>
        <T.Text dimColor mono>{total === 0 ? '░'.repeat(width) : ''}</T.Text>
        <T.Text> {pct} learning</T.Text>
      </T.Box>
      <T.Text dimColor>
        {summary.learning} learning · {summary.outsourcing} outsourcing · {summary.neutral} other
      </T.Text>
      <T.Text> </T.Text>
      <T.Text bold>Things I actually learned this week</T.Text>
      {summary.topics.length === 0 && <T.Text dimColor>Nothing yet. Ask “explain why …”.</T.Text>}
      {summary.topics.slice(0, room).map(one => (
        <T.Text>• {one.topic}</T.Text>
      ))}
      {summary.topics.length > room && <T.Text dimColor>…and {summary.topics.length - room} more (/learned)</T.Text>}
    </T.Box>
  )
}
