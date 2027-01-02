import type { EngineInterface } from 'claude-code'
import type { FileTree, RootMode, RootState } from '../types'
import { get, put } from './store'
import { flashing, following, metrics, ui, marking, linking, tree, settings, vcs, zjump, machine } from './state'
import { clearAutoCollapse } from './activity'
import { heat } from './heat'
import { emptyTree, isAbsolute, posix } from './tree'
import { listNodes, openDirs, watchTree } from './listing'
import { refreshGit, repoAt } from './gitstate'
import { PANE } from './consts'
import { cwdOf, openPane, shortPath } from './util'
import { grepClear } from './grep'
import { jumpClose, recordVisit } from './jump'
import { resolve } from './git'
import { redraw } from './redraw'

const ROOT = { plugin: 'fuse-tree', key: 'root' } as const

export async function readRoot($: EngineInterface): Promise<RootState | undefined> {
  return (await $.state.get(ROOT)).value
}

async function writeRoot($: EngineInterface, next: RootState): Promise<void> {
  const changed = tree.mode !== next.mode
  tree.mode = next.mode
  if (next.mode !== 'live') tree.home = null
  // A followed folder lasts only as long as the work in it, so what is saved is the root to go back to.
  await $.state.set(ROOT, tree.home ? { ...next, ...tree.home } : next)
  if (changed) redraw($)
}

type View = { t: FileTree; marks: string[]; anchor: string; base: string[]; trail: typeof heat.trail }

const VIEWS = 8
const views = new Map<string, View>()
let asked = 0

function keepView(t: FileTree): void {
  views.delete(t.root)
  views.set(t.root, { t, marks: marking.marks, anchor: marking.markAnchor, base: marking.markBase, trail: heat.trail })
  if (views.size > VIEWS) views.delete(views.keys().next().value ?? '')
}

// Listing before the swap keeps the old folder on screen until the new one can be drawn whole.
export async function reset($: EngineInterface, root: string, focus = false, ready?: Promise<void>, isAuto = false): Promise<void> {
  const mine = ++asked
  tree.goal = root
  const kept = views.get(root)
  const [nodes, repo] = await Promise.all([listNodes($, [root, ...(kept ? openDirs(kept.t) : [])], kept?.t.nodes ?? []), repoAt($, root)])
  if (mine !== asked) return
  const prev = await get($)
  if (prev.root && prev.root !== root) keepView(prev)
  flashing.generation += 1
  flashing.blink?.cancel()
  flashing.blink = null
  if (root) void recordVisit($, root)
  clearAutoCollapse()
  metrics.dirTimes.clear()
  metrics.timeFailed.clear()
  metrics.timeTries.clear()
  metrics.locTries.clear()
  metrics.fileCounts.clear()
  metrics.countTries.clear()
  metrics.countQueue = []
  metrics.timeQueue = []
  ui.hintRoot = ''
  marking.marks = kept?.marks ?? []
  marking.markAnchor = kept?.anchor ?? ''
  marking.markBase = kept?.base ?? []
  if (prev.root !== root) heat.trail = kept?.trail ?? []
  linking.linkStates.clear()
  tree.searchIndex = null
  grepClear()
  metrics.sizeEpoch += 1
  metrics.sizeQueue = []
  vcs.gitStamp = null
  const { expanded = [], cursor = '', selected = '', scroll = null, git = {}, diff = {}, counts = {}, ignored = [], untrackedDirs = [], branch = null } = kept?.t ?? {}
  await put($, () => ({
    ...emptyTree(root), nodes, ...repo, expanded, cursor, selected, scroll,
    ...(repo.top ? { git, diff, counts, ignored, untrackedDirs, branch } : {}),
    showHidden: prev.root ? prev.showHidden : settings.showHiddenDefault, touched: prev.touched, touchedOnly: prev.root ? prev.touchedOnly : settings.touchedOnlyDefault, column: prev.root ? prev.column : settings.columnDefault, split: prev.split, searchCase: Boolean(prev.searchCase), searchRegex: Boolean(prev.searchRegex), searchContent: Boolean(prev.searchContent),
  }))
  void watchTree($)
  if (isAuto && !focus) ui.isOpen = (await $.ui.panes().catch(() => [])).some(p => p.id === PANE)
  const isSeen = focus || (isAuto ? ui.isOpen : !settings.noDock)
  if (isSeen || ui.isOpen) void refreshGit($)
  else vcs.isBehind = true
  await ready
  if (isSeen) await openPane($, root, focus)
}

export function pinnedRoot(home: string): string {
  const raw = settings.pinnedRoot
  if (!raw) return ''
  const out = resolve('.', raw, home)
  return isAbsolute(out) ? out : ''
}

async function checkPin($: EngineInterface, warned: string): Promise<{ dir: string; warned: string }> {
  const raw = settings.pinnedRoot
  if (!raw) return { dir: '', warned: '' }
  const pin = pinnedRoot(machine.home)
  const stat = pin ? await $.fs.stat(pin, { resolve: true }).catch(() => undefined) : undefined
  const dir = stat?.kind === 'dir' ? (stat.realPath ? posix(stat.realPath) : pin) : ''
  if (dir) return { dir, warned: '' }
  if (warned !== raw) void $.ui.toast(pin ? `fuse-tree: Pinned root ${shortPath(pin)} is not a folder; showing the working directory` : `fuse-tree: Pinned root ${raw} is not an absolute path (start it with / or ~); showing the working directory`)
  return { dir: '', warned: raw }
}

async function pinOrCwd($: EngineInterface, warned: string): Promise<RootState> {
  const checked = await checkPin($, warned)
  return { root: checked.dir || (await cwdOf($)), mode: checked.dir ? 'pinned' : 'cwd', pin: settings.pinnedRoot, warned: checked.warned }
}

async function keepSaved($: EngineInterface, saved: RootState): Promise<RootState> {
  if (saved.mode === 'hand' && saved.root) return { ...saved, pin: settings.pinnedRoot }
  if (saved.mode === 'pinned') return pinOrCwd($, saved.warned)
  return { root: await cwdOf($), mode: 'cwd', pin: settings.pinnedRoot, warned: saved.warned }
}

export async function bootRoot($: EngineInterface, t: FileTree, ready: Promise<void>): Promise<void> {
  const saved = await readRoot($)
  const next = saved && saved.pin === settings.pinnedRoot ? await keepSaved($, saved) : await pinOrCwd($, saved?.warned ?? '')
  await writeRoot($, next)
  if (!t.root || t.nodes.length === 0 || t.root !== next.root) await reset($, next.root, false, ready)
  else {
    await ready
    if (!settings.noDock) await openPane($, t.root)
  }
}

// True when the root is already on screen; a listing still on its way to another one is dropped.
async function isShown($: EngineInterface, root: string): Promise<boolean> {
  const t = await get($)
  if (t.root !== root || t.nodes.length === 0) return false
  if (tree.goal !== root) {
    asked += 1
    tree.goal = root
  }
  return true
}

export async function reroot($: EngineInterface, root: string, mode: Exclude<RootMode, 'pinned'>, focus = false, isAuto = false): Promise<void> {
  const prev = await readRoot($)
  await writeRoot($, { root, mode, pin: settings.pinnedRoot, warned: prev?.warned ?? '' })
  if (!(await isShown($, root))) await reset($, root, focus, undefined, isAuto)
  else if (focus) await openPane($, root, focus)
}

export async function openTree($: EngineInterface, arg: string, focus: boolean): Promise<string> {
  if (arg) {
    const root = resolve(await cwdOf($), arg, machine.home)
    await pickRoot($, root, 'hand', focus)
    return root
  }
  const saved = await readRoot($)
  if (tree.mode === 'live') {
    const { root } = await get($)
    await openPane($, root, focus)
    return root
  }
  const next: RootState = !settings.pinnedRoot
    ? { root: await cwdOf($), mode: 'cwd', pin: '', warned: '' }
    : saved
      ? await keepSaved($, saved)
      : await pinOrCwd($, '')
  await writeRoot($, next)
  if (!(await isShown($, next.root))) await reset($, next.root, focus)
  else await openPane($, next.root, focus)
  return next.root
}

export async function followCwd($: EngineInterface): Promise<boolean> {
  if (tree.mode === 'pinned') {
    const saved = await readRoot($)
    const checked = await checkPin($, saved?.warned ?? '')
    if (checked.dir) {
      if (saved?.warned) await writeRoot($, { root: checked.dir, mode: 'pinned', pin: settings.pinnedRoot, warned: '' })
      return false
    }
    const cwd = await cwdOf($)
    await writeRoot($, { root: cwd, mode: 'cwd', pin: settings.pinnedRoot, warned: checked.warned })
    if ((await get($)).root !== cwd) await reset($, cwd)
    return true
  }
  if (tree.mode !== 'cwd' && !(tree.mode === 'live' && tree.home?.mode === 'cwd')) return false
  const cwd = await cwdOf($)
  if (cwd === (tree.mode === 'live' ? tree.home?.root : tree.goal || (await get($)).root)) return false
  await reroot($, cwd, 'cwd', false, true)
  return true
}

export async function homeOf($: EngineInterface): Promise<{ root: string; mode: 'cwd' | 'hand' }> {
  return (tree.mode === 'live' && tree.home) || { root: (await get($)).root, mode: tree.mode === 'hand' ? 'hand' : 'cwd' }
}

export async function moveTo($: EngineInterface, root: string): Promise<void> {
  const home = await homeOf($)
  if (root === home.root) return reroot($, root, home.mode, false, true)
  tree.home = home
  await reroot($, root, 'live', false, true)
}

export async function pickRoot($: EngineInterface, root: string, mode: 'hand' | 'cwd' = 'hand', focus = false): Promise<void> {
  following.pickedAt = await $.clock.now()
  following.want = null
  await reroot($, root, mode, focus)
}

export async function applyStart($: EngineInterface): Promise<void> {
  const shown = (await $.ui.panes().catch(() => [])).find(p => p.id === PANE)?.isShown ?? false
  if (settings.noDock && shown) {
    if (zjump.on) jumpClose($)
    await $.ui.close({ id: PANE }).catch(() => undefined)
    return
  }
  if (settings.noDock || shown) return
  const t = await get($)
  if (t.root) await openPane($, t.root)
}

export async function settleRoot($: EngineInterface): Promise<void> {
  const saved = await readRoot($)
  const checked = await checkPin($, saved?.warned ?? '')
  let root: string
  let mode: RootMode
  if (checked.dir) {
    root = checked.dir
    mode = 'pinned'
  } else if (saved?.mode === 'hand' && saved.root) {
    root = saved.root
    mode = 'hand'
  } else {
    root = await cwdOf($)
    mode = 'cwd'
  }
  await writeRoot($, { root, mode, pin: settings.pinnedRoot, warned: checked.warned })
  if (!(await isShown($, root))) await reset($, root)
}
