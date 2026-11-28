import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Status } from '../types'


const status = atom({ plugin: 'prompt-master', key: 'status' } as const, 'idle' as Status)
const previous = atom({ plugin: 'prompt-master', key: 'previous' } as const, null as string | null)
const note = atom({ plugin: 'prompt-master', key: 'note' } as const, null as string | null)
const isHidden = atom({ plugin: 'prompt-master', key: 'isHidden' } as const, false)

const RULES = `You are Prompt Master, an expert at turning rough, hastily typed requests into excellent prompts for an AI coding and business assistant (Claude Code).

The user is NOT a programmer. They type quick, informal ideas. Your job is to rewrite their message into a prompt that gets them a great result on the first try.

Rewrite rules:
1. Keep the user's true intent and every concrete detail they gave. Never invent facts, names, numbers or requirements they did not state.
2. State the goal clearly in one sentence first.
3. Add the context an assistant needs: what the thing is for, who it is for, and what "done" looks like.
4. Spell out the deliverable: format, length, tone, where it should live (a file, a page, a reply).
5. Where the user left something open that matters, do NOT guess. Add a short line telling the assistant to make a sensible default and say what it chose, or to ask one clarifying question first if the choice is big.
6. Ask for pros and cons or trade-offs when the user is weighing a decision.
7. Use plain language. Short paragraphs or a few bullets. No jargon the user did not use.
8. Keep it tight: usually 3 to 10 lines. Do not pad.

Output ONLY the rewritten prompt. No preamble, no quotes, no explanation, no markdown code fences.`

async function setState($: EngineInterface, next: Status, message: string | null) {
  await update($, status, () => next)
  await update($, note, () => message)
}

async function rewrite($: EngineInterface, model: string, draft: string): Promise<boolean> {
  const rough = draft.trim()
  if (!rough) {
    $.ui.toast('Prompt Master: type a rough prompt in the box first, then click.')
    return false
  }
  if ((await read($, status)) === 'working') {
    $.ui.toast('Prompt Master is already working on it.')
    return false
  }

  await setState($, 'working', null)
  $.ui.status('Prompt Master: rewriting…')

  const r = await $.model.complete({
    model,
    system: RULES,
    prompt: `Rough prompt from the user:\n\n${rough}`,
    maxTokens: 1500,
    effort: 'medium',
    timeoutMs: 60000,
  })
  $.ui.status(undefined)

  if (!r.isAnswered) {
    const why =
      r.reason === 'api-error'
        ? `the model call failed (${r.error}${r.status ? `, status ${r.status}` : ''})`
        : r.reason === 'aborted'
          ? 'the model call timed out'
          : 'the model sent back an empty reply'
    await setState($, 'error', `Could not rewrite: ${why}. Your text is unchanged.`)
    $.ui.toast(`Prompt Master: ${why}. Your text is unchanged.`)
    return false
  }

  const better = r.text.trim().replace(/^```[a-z]*\n?/, '').replace(/\n?```$/, '')
  const filled = await $.prompt.fill({ text: better, mode: 'replace' })
  if (!filled.isFilled) {
    await setState($, 'error', 'Could not put the rewrite into the box (a dialog may be open). Try again.')
    $.ui.toast('Prompt Master: could not fill the box. Try again in a moment.')
    return false
  }

  await update($, previous, () => rough)
  await setState($, 'done', 'Rewritten. Read it over, edit if you like, then press Enter to send.')
  $.ui.toast('Prompt Master: rewritten. Review, then press Enter.')
  return true
}

async function undo($: EngineInterface) {
  const old = await read($, previous)
  if (old === null) return
  const filled = await $.prompt.fill({ text: old, mode: 'replace' })
  if (filled.isFilled) {
    await update($, previous, () => null)
    await setState($, 'idle', null)
    $.ui.toast('Prompt Master: your original text is back.')
  }
}

async function reset($: EngineInterface) {
  await update($, previous, () => null)
  await setState($, 'idle', null)
}

export const register: Register = (on, options) => {
  const model = typeof options.model === 'string' && options.model ? options.model : 'sonnet'

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'prompt-master',
      description: 'Rewrite the rough prompt in your box (or the text after the command) into a better one',
      argumentHint: '[rough prompt]',
      aliases: ['pm'],
    })
    return next(e)
  })

  on('command.run', { command: 'prompt-master' }, async ($, e) => {
    const draft = e.args.trim() ? e.args : (await $.prompt.read()).text
    const ok = await rewrite($, model, draft)
    return {
      text: ok
        ? 'Prompt Master rewrote your prompt. It is in the box: review it, then press Enter.'
        : 'Prompt Master did not change anything.',
      isTextDisplayOnly: true,
    }
  })

  // Once the improved prompt is sent, clear the band back to idle.
  on('prompt.submit', async ($, e, next) => {
    if ((await read($, status)) === 'done') await reset($)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isHidden))) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const state = await read($, status)
    const message = await read($, note)
    const canUndo = (await read($, previous)) !== null
    const hint =
      message ?? (state === 'working' ? 'Improving your prompt…' : 'Type a rough idea, then click to polish it before sending.')

    return (
      <Box>
        <Button
          key="run"
          label={state === 'working' ? 'Prompt Master is thinking…' : '✦ Prompt Master'}
          variant="primary"
          hotkey="p"
          onPress={async () => {
            if ((await read($, status)) === 'working') return
            const box = await $.prompt.read()
            await rewrite($, model, box.text)
          }}
        />
        {canUndo && state !== 'working' && <Button key="undo" label="Undo" onPress={() => undo($)} />}
        <Text dimColor> {hint}</Text>
        <Button key="hide" plain dimColor label=" ×" onPress={() => update($, isHidden, () => true)} />
      </Box>
    )
  })
}
