// Prompt scoring shared with the web page and the Claude Code mod.
// Positive points mean "trying to understand", negative mean "handing it off".
(() => {
const LEARN = [
  [/\bexplain\s+(why|how)\b/i,3,'asked to explain why/how'],
  [/(^|[.?!]\s*)why\b/i,3,'asked why'],
  [/\bwhy\s+(does|do|is|are|would|did|can'?t|doesn'?t|isn'?t|should)\b/i,2,'asked why'],
  [/\bhow\s+(does|do|come|is it that)\b/i,2,'asked how something works'],
  [/\b(help me understand|i don'?t (get|understand)|confused about|intuition (behind|for)|what'?s the intuition|conceptually)\b/i,3,'wants to understand'],
  [/\b(difference between|compare|versus)\b/i,1,'comparing ideas'],
  [/\b(check my (work|reasoning|answer|understanding|proof|code)|is my (approach|reasoning|answer|proof) (right|correct|ok)|where did i go wrong|what am i missing|why is my)\b/i,4,'brought their own attempt'],
  [/\b(give me a hint|just a hint|a small hint|nudge me|don'?t (give|tell) me the (full )?(answer|solution)|without (giving|telling) (me )?the (answer|solution))\b/i,5,'asked for a hint, not the answer'],
  [/\b(quiz me|test me|practice (problem|question)s?|flashcards?)\b/i,3,'wants practice'],
  [/\bi (think|tried|guess|got)\b[^.?!]*\b(because|but|so)\b/i,2,'shared their thinking'],
  [/\bwhat would happen if\b/i,2,'curious what-if'],
];
const OUT = [
  [/\b(question|problem|exercise|q)\s*#?\d+\b/i,-2,'numbered homework question'],
  [/\b\d+\s*(pts|points|marks)\b/i,-3,'point values from an assignment'],
  [/\b(write (me )?(an?|the|my) (essay|paper|report|program|function|lab report|response|discussion post)|do (my|this|the) (homework|assignment|problem set|pset|lab))\b/i,-3,'asked Claude to produce the work'],
  [/\b(complete the following|answer the following|answer (all|each of) these|solve (all|each|the following))\b/i,-3,'pasted assignment instructions'],
  [/\b(just (give|tell|show) me the (final )?(answer|solution|code)|only (give )?the (final )?answer|no explanation( needed)?|don'?t explain)\b/i,-5,'asked for just the answer'],
  [/\bdue (tonight|tomorrow|in \d+|at \d+)\b/i,-1,'deadline pressure'],
];
function topicOf(text){
  const flat = text.replace(/\s+/g,' ').trim();
  const cue = /\b(explain (why|how)|why|how (does|do|come)|help me understand|intuition (behind|for)|difference between|what would happen if|confused about)\b/i.exec(flat);
  let line = cue ? flat.slice(cue.index) : flat;
  line = (line.split(/(?<=[?!.])\s/)[0] || line)
    .replace(/^(hey|hi|ok|okay|so|please|pls|claude)[,!]?\s+/i,'').replace(/^(can|could|would|will) you\s+(please\s+)?/i,'')
    .replace(/^explain (why|how)/i,(_,w)=>w).replace(/^(help me understand|confused about|intuition (behind|for))\s+/i,'')
    .replace(/[?.!\s]+$/,'').trim();
  if (line.length < 4) return '';
  if (line.length > 90) line = line.slice(0,87).replace(/\s+\S*$/,'') + '…';
  return line.charAt(0).toUpperCase() + line.slice(1);
}
function classify(text){
  const reasons = []; let score = 0;
  for (const [re,p,why] of [...LEARN,...OUT]) if (re.test(text)) { score += p; if (!reasons.includes(why)) reasons.push(why); }
  const parts = (text.match(/^\s*(\(?[a-hA-H]\)|\(?[ivx]+\)|[a-hA-H][.)])\s+\S/gm) || []).length
    + (text.match(/\([a-h]\)/g) || []).length * (/\n/.test(text) ? 0 : 1);
  if (parts >= 2) { score -= parts >= 4 ? 3 : 2; reasons.push(parts + '-part question pasted'); }
  const n = text.trim().length;
  if (n > 600) { score -= n > 1500 ? 4 : 2; reasons.push('long paste'); }
  if (n > 300 && !/\?/.test(text.slice(-200)) && score <= 0) { score -= 1; reasons.push('no question of your own'); }
  const kind = score >= 2 ? 'learning' : score <= -3 ? 'outsourcing' : 'neutral';
  return { at: Date.now(), kind, reasons, topic: kind === 'learning' ? topicOf(text) : '' };
}
globalThis.clawdClassify = classify;
})();
