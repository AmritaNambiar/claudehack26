# Clawd Scholar 🎓

A Claude Code mod that puts Clawd, wearing a graduation cap, in a side pane as a study buddy. It looks at each prompt you send and tracks **learning vs. outsourcing**:

- **Happy** (sparkles ✦) when you ask Claude to *explain why*, *help me understand*, check your reasoning, or give a hint.
- **Uneasy** (sweat drop, eyes down) when you paste a whole homework question: numbered problems, (a)/(b)/(c) parts, point values, "answer the following", "just give me the answer".
- Keeps a weekly **"Things I actually learned"** list built from your learning prompts.

Clawd shows up **right under each prompt** you send when it's a learning or outsourcing one (quiet for everything else), as a full card when you run `/clawd` or `/learned`, and in a side pane where your app supports panes (e.g. the terminal's fullscreen layout).

```
  ▗▄▄▄▄▄▄▄▄▖
  ▝▀▀▜██▛▀▀▘┐
   ▐▛███▜▌  ●
   ▝▜█████▛▘  ✦
     ▘▘ ▝▝
```

## Commands

| Command | What it does |
| --- | --- |
| `/clawd` | Open the pane |
| `/learned` | Print this week's "things I actually learned" list and counts |
| `/clawd coach on` / `off` | Coach mode (on by default): when a prompt looks like pasted homework, Clawd adds a hidden note asking Claude to tutor with hints and questions before giving a full solution |
| `/clawd reset` | Clear your history |

The status line also shows `🎓 Clawd · learned N · outsourced M this week`.

## How it works

- `hooks/classify.ts` scores each prompt with simple, readable rules (no extra model calls, nothing leaves your machine). Positive points mean "trying to understand", negative mean "handing it off". Tune the rules there.
- History is kept for 60 days in the plugin's own store (`$.store`), so the weekly list carries across sessions.
- `hooks/register.tsx` holds the hooks: `prompt.submit` (judge + optional coach note), the `Pane` drawing, and the two commands.

## Develop

```bash
claude --plugin-dir ./clawd-scholar
```

```bash
claude plugin test ./clawd-scholar
```
