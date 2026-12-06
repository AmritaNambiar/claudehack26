import { expect, mock, test } from 'claude-code/testing'

import type { On } from 'claude-code'

import { classify } from './classify'

const ME = { kind: 'composer' } as const
const CMD = { origin: ME, presentation: { isFullscreen: false, columns: 80 } }

const PANE = {
  plugin: 'clawd-scholar',
  component: 'Pane',
  requestId: 'clawd-scholar',
  props: {
    title: 'Clawd 🎓',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const HOMEWORK = `Problem 3 (15 points). A ball is thrown upward at 20 m/s from a 30 m cliff.
(a) Find the maximum height reached.
(b) Find the time it takes to hit the ground.
(c) Find the velocity just before impact.
(d) Sketch the position vs. time graph.
Answer the following and show all work.`

test('classifier: why questions are learning, pasted homework is outsourcing', async () => {
  const why = classify('Can you explain why the derivative of e^x is e^x?', 0)
  expect(why.kind).toBe('learning')
  expect(why.topic).toBe('Why the derivative of e^x is e^x')

  expect(classify('help me understand recursion, I think base cases matter because the stack', 0).kind).toBe('learning')
  expect(classify('give me a hint for this proof, dont tell me the answer', 0).kind).toBe('learning')

  expect(classify(HOMEWORK, 0).kind).toBe('outsourcing')
  expect(classify('write me an essay on the causes of WW1, just give me the answer', 0).kind).toBe('outsourcing')

  expect(classify('rename this variable to count', 0).kind).toBe('neutral')
})

function engine(on: On) {
  mock.store(on)
  on('clock.now', () => ({ value: 1_765_000_000_000 }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
}

test('the pane reacts and the weekly list fills, on every surface', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'Explain why the sky is blue?', wait: false, origin: ME })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /Ooh, good question/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Why the sky is blue/ })).toBeDefined()
    await ui.unmount()
  }

  const sent = await $.prompt.submit({ text: HOMEWORK, wait: false, origin: ME })
  expect(sent.context?.some(one => /Act as a tutor/.test(one))).toBe(true)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /whole homework/ })).toBeDefined()
  await ui.unmount()

  const listed = await $.command.run({ command: 'learned', args: '', ...CMD })
  expect(listed.text).toMatch(/Why the sky is blue/)
  expect(listed.text).toMatch(/Outsourcing prompts: 1/)
})

test('coach off leaves the prompt untouched', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'clawd', args: 'coach off', ...CMD })
  const sent = await $.prompt.submit({ text: HOMEWORK, wait: false, origin: ME })
  expect(sent.context ?? []).toEqual([])
})

test('Clawd shows up under your prompt in the chat, on every surface', async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>your message</Text>
  })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const happy = await $.ui.mount({
      plugin: 'clawd-scholar',
      surface,
      component: 'UserMessage',
      requestId: 'm1',
      props: { text: 'explain why ice floats', origin: ME, isExpanded: false },
    })
    expect(await happy.find({ type: 'Text', text: /your message/ })).toBeDefined()
    expect(await happy.find({ type: 'Text', text: /Why ice floats/ })).toBeDefined()
    await happy.unmount()

    const uneasy = await $.ui.mount({
      plugin: 'clawd-scholar',
      surface,
      component: 'UserMessage',
      requestId: 'm2',
      props: { text: HOMEWORK, origin: ME, isExpanded: false },
    })
    expect(await uneasy.find({ type: 'Text', text: /whole homework/ })).toBeDefined()
    await uneasy.unmount()

    const plain = await $.ui.mount({
      plugin: 'clawd-scholar',
      surface,
      component: 'UserMessage',
      requestId: 'm3',
      props: { text: 'rename this variable', origin: ME, isExpanded: false },
    })
    expect(await plain.find({ type: 'Text', text: /Clawd/ })).toBeUndefined()
    await plain.unmount()

    const learned = await $.ui.mount({
      plugin: 'clawd-scholar',
      surface,
      component: 'CommandOutput',
      requestId: 'c1',
      props: { command: 'learned', args: '', text: '', isErrored: false },
    })
    expect(await learned.find({ type: 'Text', text: /Things I actually learned/ })).toBeDefined()
    await learned.unmount()
  }
})
