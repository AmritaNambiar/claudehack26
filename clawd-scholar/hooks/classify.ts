// Pure prompt scoring: no engine calls, so it is easy to test and tune.
// Positive points mean "trying to understand", negative mean "handing it off".

import type { Entry, Kind } from '../types'

type Rule = { re: RegExp; points: number; reason: string }

const LEARNING: Rule[] = [
  { re: /\bexplain\s+(why|how)\b/i, points: 3, reason: 'asked to explain why/how' },
  { re: /(^|[.?!]\s*)why\b/i, points: 3, reason: 'asked why' },
  { re: /\bwhy\s+(does|do|is|are|would|did|can'?t|doesn'?t|isn'?t|should)\b/i, points: 2, reason: 'asked why' },
  { re: /\bhow\s+(does|do|come|is it that)\b/i, points: 2, reason: 'asked how something works' },
  { re: /\b(help me understand|i don'?t (get|understand)|confused about|intuition (behind|for)|what'?s the intuition|conceptually)\b/i, points: 3, reason: 'wants to understand' },
  { re: /\b(difference between|compare|vs\.?|versus)\b/i, points: 1, reason: 'comparing ideas' },
  { re: /\b(check my (work|reasoning|answer|understanding|proof|code)|is my (approach|reasoning|answer|proof) (right|correct|ok)|where did i go wrong|what am i missing|why is my)\b/i, points: 4, reason: 'brought their own attempt' },
  { re: /\b(give me a hint|just a hint|a small hint|nudge me|don'?t (give|tell) me the (full )?(answer|solution)|without (giving|telling) (me )?the (answer|solution))\b/i, points: 5, reason: 'asked for a hint, not the answer' },
  { re: /\b(quiz me|test me|practice (problem|question)s?|flashcards?)\b/i, points: 3, reason: 'wants practice' },
  { re: /\bi (think|tried|guess|got)\b[^.?!]*\b(because|but|so)\b/i, points: 2, reason: 'shared their thinking' },
  { re: /\bwhat would happen if\b/i, points: 2, reason: 'curious what-if' },
]

const OUTSOURCING: Rule[] = [
  { re: /\b(question|problem|exercise|q)\s*#?\d+\b/i, points: -2, reason: 'numbered homework question' },
  { re: /\b\d+\s*(pts|points|marks)\b/i, points: -3, reason: 'point values from an assignment' },
  { re: /\b(write (me )?(an?|the|my) (essay|paper|report|program|function|lab report|response|discussion post)|do (my|this|the) (homework|assignment|problem set|pset|lab))\b/i, points: -3, reason: 'asked Claude to produce the work' },
  { re: /\b(complete the following|answer the following|answer (all|each of) these|solve (all|each|the following))\b/i, points: -3, reason: 'pasted assignment instructions' },
  { re: /\b(just (give|tell|show) me the (final )?(answer|solution|code)|only (give )?the (final )?answer|no explanation( needed)?|don'?t explain)\b/i, points: -5, reason: 'asked for just the answer' },
  { re: /\bdue (tonight|tomorrow|in \d+|at \d+)\b/i, points: -1, reason: 'deadline pressure' },
]

const LEAD = /^(hey|hi|ok|okay|so|please|pls|claude)[,!]?\s+/i
const ASK = /^(can|could|would|will) you\s+(please\s+)?/i

/** Counts lines that look like the parts of a multi-part question: (a) (b) or a. b. or A) B) choices. */
function partCount(text: string): number {
  return (text.match(/^\s*(\(?[a-hA-H]\)|\(?[ivx]+\)|[a-hA-H][.)])\s+\S/gm) ?? []).length
}

/** A short "things I learned" line pulled from a learning prompt. */
export function topicOf(text: string): string | undefined {
  const flat = text.replace(/\s+/g, ' ').trim()
  const cue =
    /\b(explain (why|how)|why|how (does|do|come)|help me understand|intuition (behind|for)|difference between|what would happen if|confused about)\b/i.exec(flat)
  let line = cue ? flat.slice(cue.index) : flat
  line = line.split(/(?<=[?!.])\s/)[0] ?? line
  line = line
    .replace(LEAD, '')
    .replace(ASK, '')
    .replace(/^explain (why|how)/i, (_, w: string) => w)
    .replace(/^(help me understand|confused about|intuition (behind|for))\s+/i, '')
    .replace(/[?.!\s]+$/, '')
    .trim()
  if (line.length < 4) return undefined
  if (line.length > 90) line = line.slice(0, 87).replace(/\s+\S*$/, '') + '…'

  return line.charAt(0).toUpperCase() + line.slice(1)
}

export function classify(text: string, at: number): Entry {
  const reasons: string[] = []
  let score = 0
  const hit = (rule: Rule) => {
    if (rule.re.test(text)) {
      score += rule.points
      if (!reasons.includes(rule.reason)) reasons.push(rule.reason)
    }
  }
  LEARNING.forEach(hit)
  OUTSOURCING.forEach(hit)

  const length = text.trim().length
  const parts = partCount(text)
  if (parts >= 2) {
    score -= parts >= 4 ? 3 : 2
    reasons.push(`${parts}-part question pasted`)
  }
  if (length > 600) {
    score -= length > 1500 ? 4 : 2
    reasons.push('long paste')
  }
  // A long paste with no question of the student's own is the classic "whole homework" move.
  if (length > 300 && !/\?/.test(text.slice(-200)) && score <= 0) {
    score -= 1
    reasons.push('no question of your own')
  }

  const kind: Kind = score >= 2 ? 'learning' : score <= -3 ? 'outsourcing' : 'neutral'
  const topic = kind === 'learning' ? topicOf(text) : undefined

  return topic ? { at, kind, topic, reasons } : { at, kind, reasons }
}
