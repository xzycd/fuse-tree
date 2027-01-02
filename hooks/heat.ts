import type { EngineInterface, Timer } from 'claude-code'
import { BRANCH_ROW } from './consts'
import { settings, ui } from './state'
import { inside } from './tree'
import { redraw } from './redraw'
import { EBB_MS, type Flow, type Kind, type Roll } from './glow'
import { GLAD_MS } from './pet'

type Touch = { at: number; kind: Kind }
type Focus = { id: string; at: number; since: number; mode: Flow; isFull: boolean; ebbAt: number }

export const COLD = 4
const COMBO_MS = 45_000

const COOLS: Record<Kind, readonly number[]> = {
  write: [6_000, 30_000, 120_000, 600_000],
  read: [0, 6_000, 20_000, 60_000],
  commit: [0, 5_000, 5_000, 5_000],
}
const CHARGE = [3, 2, 1, 0.4, 0]
const FULL = 12
const DWELL_MS = 1_200
const TRAIL = 3
const MILESTONES = [10, 25, 50, 100]

export const heat = {
  touches: new Map<string, Touch>(),
  combo: 0,
  comboAt: 0,
  commitAt: 0,
  timer: null as Timer | null,
  isBusy: false,
  busyAt: 0,
  milestoneAt: 0,
  gladAt: 0,
  rolls: new Map<string, Roll>(),
  trail: [] as { id: string; at: number }[],
  slots: { root: '', count: 0 },
  focus: null as Focus | null,
}

function levelOf(t: Touch, now: number): number {
  const step = COOLS[t.kind].findIndex(ms => now - t.at < ms)
  return step < 0 ? COLD : step
}

export function levelAt(id: string, now: number): number {
  const t = heat.touches.get(id)
  return t ? levelOf(t, now) : COLD
}

export const byHeat = (a: { level: number; kind: Kind }, b: { level: number; kind: Kind }): number =>
  Number(a.kind === 'read') - Number(b.kind === 'read') || a.level - b.level || Number(b.kind === 'write') - Number(a.kind === 'write')

export function warmest(id: string, isDir: boolean, now: number): { level: number; kind: Kind } {
  let best: { level: number; kind: Kind } = { level: COLD, kind: 'write' }
  for (const [path, t] of heat.touches) {
    if (isDir ? !inside(id, path) : path !== id) continue
    const next = { level: levelOf(t, now), kind: t.kind }
    if (next.level < COLD && (best.level === COLD || byHeat(next, best) < 0)) best = next
  }
  return best
}

export function comboNow(now: number): number {
  return now - heat.comboAt < COMBO_MS ? heat.combo : 0
}

export function chargeAt(root: string, now: number): number {
  let sum = 0
  for (const [id, t] of heat.touches) if (inside(root, id)) sum += CHARGE[levelOf(t, now)] ?? 0
  return Math.min(1, sum / FULL)
}

export function latestWrite(root: string, now: number, isHeld = false): { id: string; at: number } | null {
  let last: { id: string; at: number } | null = null
  for (const [id, t] of heat.touches) if (t.kind === 'write' && inside(root, id) && levelOf(t, now) <= (isHeld && heat.isBusy && t.at >= heat.busyAt ? 2 : 0) && (!last || t.at >= last.at)) last = { id, at: t.at }
  return last
}

export function focusAt(root: string, now: number): Focus | null {
  const last = latestWrite(root, now, true)
  const held = heat.focus && inside(root, heat.focus.id) ? heat.focus : null
  if (held && (!last || last.at <= held.at)) {
    if (held.mode === 'flow' && !(last && heat.isBusy)) return (heat.focus = { ...held, mode: 'ebb', ebbAt: now })
    if (held.mode === 'ebb') return now - held.ebbAt < EBB_MS ? held : null
  }
  if (!last) return (heat.focus = null)
  if (held && held.id !== last.id && held.mode !== 'ebb' && now - held.since < DWELL_MS) return held
  const at = heat.touches.get(last.id)?.at ?? last.at
  const same = held?.id === last.id && held.mode !== 'ebb' ? held : null
  if (same?.at === at) return same
  heat.focus = { id: last.id, at, since: same?.since ?? now, mode: heat.isBusy ? 'flow' : 'pour', isFull: Boolean(same), ebbAt: 0 }
  return heat.focus
}

function noteTrail(id: string, at: number): void {
  const known = heat.trail.find(t => t.id === id)
  if (known) known.at = at
  else if (heat.trail.length < TRAIL) heat.trail.push({ id, at })
  else heat.trail[heat.trail.reduce((old, t, i) => (t.at < (heat.trail[old]?.at ?? 0) ? i : old), 0)] = { id, at }
}

export function dropTrail(id: string): void {
  heat.trail = heat.trail.filter(t => t.id !== id)
}

export function ignite(tones: Record<string, string>, now: number, edits = 1): void {
  let wrote = false
  if (tones[BRANCH_ROW] === 'green') {
    heat.commitAt = now
    heat.gladAt = now
    for (const [id, t] of heat.touches) if (t.kind === 'write') heat.touches.set(id, { at: now, kind: 'commit' })
  }
  for (const [id, tone] of Object.entries(tones)) {
    if (id === BRANCH_ROW) continue
    const next: Touch = { at: now, kind: tone === 'green' ? 'commit' : tone === 'orange' ? 'write' : 'read' }
    wrote ||= next.kind === 'write'
    if (next.kind === 'write') noteTrail(id, now)
    if (next.kind !== 'read' || levelOf(next, now) < levelAt(id, now)) heat.touches.set(id, next)
  }
  if (!wrote) return
  const before = comboNow(now)
  heat.combo = before + edits
  if (MILESTONES.some(m => before < m && heat.combo >= m)) heat.milestoneAt = heat.gladAt = now
  heat.comboAt = now
}

function latestId(): string {
  let last = { id: '', at: -1 }
  for (const [id, t] of heat.touches) if (t.kind === 'write' && t.at >= last.at) last = { id, at: t.at }
  return last.id
}

function nextStep(now: number): number {
  let next = Infinity
  for (const [id, t] of heat.touches) {
    const step = COOLS[t.kind].find(ms => t.at + ms > now)
    if (step === undefined) heat.touches.delete(id)
    else next = Math.min(next, t.at + step)
  }
  if (heat.focus && heat.focus.since + DWELL_MS > now && latestId() !== heat.focus.id) next = Math.min(next, heat.focus.since + DWELL_MS)
  if (heat.gladAt + GLAD_MS > now) next = Math.min(next, heat.gladAt + GLAD_MS)
  return comboNow(now) ? Math.min(next, heat.comboAt + COMBO_MS) : next
}

export async function coolDown($: EngineInterface): Promise<void> {
  if (!ui.nativeScroll) return
  const now = await $.clock.now()
  const next = nextStep(now)
  heat.timer?.cancel()
  heat.timer = null
  if (next === Infinity) return
  heat.timer = $.clock.after(Math.max(50, next - now), () => {
    heat.timer = null
    redraw($)
    void coolDown($)
  })
}

export async function cheer($: EngineInterface): Promise<void> {
  if (!settings.shimmerOn) return
  heat.gladAt = await $.clock.now()
  redraw($)
  void coolDown($)
}

export function rolled(id: string, value: number, now: number): Roll {
  const last = heat.rolls.get(id)
  if (last?.to === value) return last
  const next = last ? { from: last.to, to: value, at: now } : { from: value, to: value, at: 0 }
  heat.rolls.set(id, next)
  return next
}

export function douse(): void {
  heat.touches.clear()
  heat.combo = 0
  heat.comboAt = 0
  heat.commitAt = 0
  heat.milestoneAt = 0
  heat.gladAt = 0
  heat.rolls.clear()
  heat.trail = []
  heat.slots = { root: '', count: 0 }
  heat.focus = null
  heat.isBusy = false
  heat.timer?.cancel()
  heat.timer = null
}
