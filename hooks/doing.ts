import type { EngineInterface } from 'claude-code'
import { ui, working } from './state'
import { heat } from './heat'
import { redraw } from './redraw'

const HOLD_MS = 150
const WORDS: Record<string, string> = {
  Edit: 'Writing', Write: 'Writing', NotebookEdit: 'Writing', Read: 'Reading', Grep: 'Searching', Glob: 'Searching',
  Bash: 'Running', PowerShell: 'Running', WebFetch: 'Browsing', WebSearch: 'Browsing', Agent: 'Delegating', Task: 'Delegating',
}

let turn = 0

export async function startWork($: EngineInterface): Promise<void> {
  const mine = ++turn
  const now = await $.clock.now()
  if (mine !== turn || !working.mainBusy) return
  working.doing = { word: '', at: now, seen: now, held: 0 }
  heat.isBusy = true
  heat.busyAt = now
  if (ui.nativeScroll) redraw($)
}

export function endWork(): void {
  turn++
  working.doing = null
  heat.isBusy = false
}

export async function during<T>($: EngineInterface, tool: string, isCommit: boolean, run: () => Promise<T>): Promise<T> {
  const word = isCommit ? 'Committing' : WORDS[tool]
  const mine = turn
  if (!working.doing || !word) return run()
  const now = await $.clock.now()
  if (mine !== turn || !working.doing) return run()
  working.doing = { word, at: working.doing.word === word ? working.doing.at : now, seen: now, held: working.doing.held + 1 }
  let isShown = false
  const timer = $.clock.after(HOLD_MS, () => {
    isShown = mine === turn
    if (isShown && ui.nativeScroll) redraw($)
  })
  try {
    return await run()
  } finally {
    timer.cancel()
    const seen = await $.clock.now()
    if (mine === turn && working.doing) {
      working.doing = { ...working.doing, held: Math.max(0, working.doing.held - 1), seen }
      if (isShown && ui.nativeScroll) redraw($)
    }
  }
}
