import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-master',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 6,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 6 },
    view: {},
  },
} as const

test('the button rewrites the draft and Undo restores it', async ($, on) => {
  let box = 'make me a thing that tracks golf scores'
  const toasts: string[] = []
  const prompts: string[] = []

  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = e.text
    return { isFilled: true }
  })
  on('model.complete', (_, e) => {
    prompts.push(e.prompt)
    return {
      value: {
        isAnswered: true as const,
        text: 'Build a golf score tracker.\n\nGoal: ...',
        usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      },
    }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.status', () => ({ value: undefined }))

  for (const surface of ['terminal', 'desktop'] as const) {
    box = 'make me a thing that tracks golf scores'
    const ui = await $.ui.mount({ ...BAND, surface })

    expect((await ui.find({ key: 'run' }))?.text).toMatch(/Prompt Master/)
    expect(await ui.find({ key: 'undo' })).toBeUndefined()

    await ui.press({ key: 'run' })
    expect(box).toMatch(/^Build a golf score tracker/)
    expect(prompts.at(-1)).toMatch(/tracks golf scores/)
    expect(toasts.at(-1)).toMatch(/rewritten/i)

    await ui.press({ key: 'undo' })
    expect(box).toBe('make me a thing that tracks golf scores')

    await ui.unmount()
  }
})

test('an empty box is left alone and says so', async ($, on) => {
  const toasts: string[] = []
  let calls = 0
  on('prompt.read', () => ({ value: { text: '   ', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1
    return { value: { isAnswered: false as const, reason: 'empty-reply' as const, usage: { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.status', () => ({ value: undefined }))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'run' })
  expect(calls).toBe(0)
  expect(toasts.at(-1)).toMatch(/type a rough prompt/i)
  await ui.unmount()
})

test('a failed model call leaves the draft unchanged', async ($, on) => {
  let box = 'rough idea'
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = e.text
    return { isFilled: true }
  })
  on('model.complete', () => ({
    value: {
      isAnswered: false as const,
      reason: 'api-error' as const,
      status: 529,
      error: 'overloaded' as const,
      usage: { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    },
  }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'run' })
  expect(box).toBe('rough idea')
  expect((await ui.find({ type: 'Text', text: /Could not rewrite/ }))?.text).toMatch(/unchanged/)
  await ui.unmount()
})
