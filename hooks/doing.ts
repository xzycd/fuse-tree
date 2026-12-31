import type { EngineInterface } from 'claude-code'
import { ui, working } from './state'
import { heat } from './heat'
import { redraw } from './redraw'

const HOLD_MS = 150
const WORDS: Record<string, string> = {
  Edit: 'Writing', Write: 'Writing', NotebookEdit: 'Writing', Read: 'Reading', Grep: 'Searching', Glob: 'Searching',
  Bash: 'Running', PowerShell: 'Running', WebFetch: 'Browsing', WebSearch: 'Browsing', Agent: 'Delegating', Task: 'Delegating',
}

export async function startWork($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  if (!working.mainBusy) return
  working.doing = { word: '', at: now, seen: now, held: 0 }
  heat.isBusy = true
  if (ui.nativeScroll) redraw($)
}

export function endWork($: EngineInterface): void {
  working.doing = null
  heat.isBusy = false
  if (ui.nativeScroll) redraw($)
}

export async function during<T>($: EngineInterface, tool: string, isCommit: boolean, run: () => Promise<T>): Promise<T> {
  const word = isCommit ? 'Committing' : WORDS[tool]
  if (!working.doing || !word) return run()
  const now = await $.clock.now()
  const mine = { word, at: working.doing.word === word ? working.doing.at : now, seen: now, held: working.doing.held + 1 }
  working.doing = mine
  let isShown = false
  const timer = $.clock.after(HOLD_MS, () => {
    isShown = working.doing !== null
    if (isShown && ui.nativeScroll) redraw($)
  })
  try {
    return await run()
  } finally {
    timer.cancel()
    if (working.doing) {
      working.doing = { ...working.doing, held: Math.max(0, working.doing.held - 1), seen: await $.clock.now() }
      if (isShown && ui.nativeScroll) redraw($)
    }
  }
}
