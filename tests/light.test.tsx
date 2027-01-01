import type { ClientElements, ClientModule, ClientSurface, JsonValue } from 'claude-code'
import { type Engine, expect, test } from 'claude-code/testing'
import { GLOWS, glowOf, litInk } from '../hooks/glow'
import { douse } from '../hooks/heat'
import { crestAt, frameOf, inkAt, runsOf, TICK_MS } from '../hooks/light'
import Lit, { type LitProps } from '../hooks/lit'
import Verb, { type VerbProps, wordAt } from '../hooks/verb'
import { type Ran, type World, has, kids, mountPane, propsOf, texts, world } from './world'

const root = '/home/k/proj'
const PAGE_LIMIT = 400
const BEAT_MS = 2_400

const WORLD = (): World => ({
  os: 'darwin', env: { HOME: '/home/k' }, cwd: root, top: root,
  dirs: { [root]: [['src', 'dir'], ['a.ts', 'file'], ['b.ts', 'file'], ['c.ts', 'file']], [`${root}/src`]: [['d.ts', 'file']] },
  status: '## main\0 M a.ts\0 M b.ts\0', numstat: '12\t3\ta.ts\x001\t0\tb.ts\0', heads: ['abc1234def0'],
})

type Drawn = { module: string; props: unknown }

function clients(node: unknown, out: Drawn[] = []): Drawn[] {
  const props = propsOf(node)
  if (has(node, 'type') && node.type === 'Client' && has(props, 'module')) out.push({ module: String(props.module).replace(/^.*\//, ''), props: has(props, 'props') ? props.props : null })
  for (const c of kids(node)) clients(c, out)
  return out
}

const isLit = (v: unknown): v is LitProps => has(v, 'rows') && has(v, 'count') && has(v, 'isOnce')
const isVerb = (v: unknown): v is VerbProps => has(v, 'word') && has(v, 'seen')
const litOf = (node: unknown) => clients(node).filter(c => c.module === 'lit.tsx').map(c => c.props).filter(isLit)
const verbOf = (node: unknown) => clients(node).filter(c => c.module === 'verb.tsx').map(c => c.props).find(isVerb)
const edit = ($: Engine, f: string) => $.tool.call({ tool: 'Edit', file_path: `${root}/${f}`, old_string: 'a', new_string: 'b' })

function mounted<P extends JsonValue>(module: ClientModule<P, number>, props: P, flags: { isWindowFocused?: boolean; isMotionReduced?: boolean } = {}) {
  let timers = 0
  const elements = new Proxy({}, { get: (_t, tag) => String(tag) }) as ClientElements
  const surface: ClientSurface<number> = {
    elements, columns: 40, rows: 1, isWindowFocused: true, isMotionReduced: false, beneath: [], ...flags,
    state: undefined, setState: () => undefined, post: () => undefined,
    every: () => {
      timers++
      return () => { timers-- }
    },
    onPointer: () => () => undefined, onKey: () => () => undefined,
  }
  const draw = (p: P, now: typeof flags = {}) => JSON.stringify(module(p, Object.assign(surface, now)))
  return { tree: draw(props), draw, timers: () => timers }
}

const changes = (names: { text: string; at: number }[], from: number) => {
  const frames = Array.from({ length: 1_000 / TICK_MS + 1 }, (_, i) => names.map(n => frameOf(runsOf(n.text, from + i * TICK_MS - n.at))).join('|'))
  return frames.filter((f, i) => i && f !== frames[i - 1]).length
}

test('the light crosses a name once a beat, brightest at its front, and rests between passes', () => {
  expect(crestAt(-1, 10)).toBe(null)
  expect(runsOf('CartDrawer.tsx', -1)).toEqual([])
  const peaks = [300, 500, 700, 900].map(ms => {
    const runs = runsOf('CartDrawer.tsx', ms)
    expect(runs.map(r => r.text).join('')).toBe('CartDrawer.tsx')
    const best = Math.max(...runs.map(r => r.alpha))
    expect(best).toBeGreaterThan(0.75)
    return runs.slice(0, runs.findIndex(r => r.alpha === best)).reduce((n, r) => n + r.text.length, 0)
  })
  expect(peaks).toEqual([...peaks].sort((a, b) => a - b))
  expect(new Set(peaks).size).toBe(4)
  expect(runsOf('CartDrawer.tsx', BEAT_MS - 100)).toEqual([])
  expect(runsOf('CartDrawer.tsx', BEAT_MS + 500)).toEqual(runsOf('CartDrawer.tsx', 500))
  expect(runsOf('CartDrawer.tsx', BEAT_MS + 500, true)).toEqual([])
})

test('each letter keeps its own run on every frame, so only colours change as the light moves', () => {
  for (let ms = 200; ms < 1_200; ms += TICK_MS) expect(runsOf('CartDrawer.tsx', ms).map(r => r.text)).toEqual([...'CartDrawer.tsx'])
})

test('a very long name still gets its whole pass and its rest inside one beat', () => {
  const name = 'a-very-long-file-name-that-goes-on-and-on-and-on.component.test.tsx'
  expect(runsOf(name, BEAT_MS - 150)).toEqual([])
  expect(runsOf(name, 1_900).length).toBeGreaterThan(1)
})

test('a name cut short by the pane times its pass by the letters that show', () => {
  const name = 'money-formatting-with-a-really-long-name.test.ts'
  const crossed = (room: number) => Array.from({ length: 48 }, (_, i) => runsOf(name, i * 50, false, room)).filter(runs => (runs[0]?.text.length ?? 99) < 12 || (runs[0]?.alpha ?? 0) > 0).length
  expect(runsOf(name, 1_750, false, 18)).toEqual([])
  expect(crossed(18)).toBeGreaterThan(10)
})

test('letters outside the basic plane are never cut in half', () => {
  for (let ms = 0; ms < BEAT_MS; ms += 50) for (const r of runsOf('🔥fuse-🌲.ts', ms)) expect(!/^[\udc00-\udfff]|[\ud800-\udbff]$/.test(r.text)).toBe(true)
})

test('an alpha is written as two hex digits', () => {
  expect(inkAt('#ffffff', 0)).toBe('#ffffff00')
  expect(inkAt('#ffffff', 1.4)).toBe('#ffffffff')
})

test('the word follows the tool, stays a while after it, then gives way to the resting words', () => {
  const p = { word: 'Reading', at: 0, seen: 0, isHeld: false }
  expect(wordAt(p, 4_000).word).toBe('Reading')
  expect(wordAt({ ...p, isHeld: true }, 60_000).word).toBe('Reading')
  expect(wordAt(p, 6_000).word).toBe('Musing')
  expect(wordAt(p, 15_000).word).toBe('Vibing')
  expect(wordAt({ ...p, word: '' }, 0).word).toBe('Musing')
})

test('the name under the light keeps a readable contrast in every theme', () => {
  const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  for (const name of Object.keys(GLOWS)) {
    const ink = litInk(glowOf(name))
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => channel(parseInt(ink.slice(i, i + 2), 16) / 255))
    expect({ name, isReadable: (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) / 0.05 >= 4.5 }).toEqual({ name, isReadable: true })
  }
})

test('desktop: while Claude works the edited name is lit, warm names echo it, and the verb shows until the turn ends', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [] as Ran)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  const ui = await mountPane($, clock, root, 'desktop')
  expect(litOf(await ui.drawn())).toEqual([])
  expect(verbOf(await ui.drawn())).toBe(undefined)
  await $.turn.start({ turnId: 't1', text: '' })
  await clock.settle()
  expect(verbOf(await ui.drawn())?.word).toBe('')
  await edit($, 'a.ts')
  await clock.advance(2_000)
  await edit($, 'b.ts')
  await clock.advance(400)
  await clock.settle()
  const lights = litOf(await ui.drawn())
  expect(lights.length).toBe(2)
  for (const l of lights) {
    expect(l.isOnce).toBe(false)
    expect(l.rows.map(r => r.text).sort()).toEqual(['a.ts', 'b.ts'])
    expect(l.rows.find(r => r.text === 'b.ts')?.power).toBe(1)
    expect(l.rows.find(r => r.text === 'a.ts')?.power).toBeLessThan(1)
  }
  expect(verbOf(await ui.drawn())?.word).toBe('Writing')
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 0, isAborted: false, reason: 'answer' })
  await clock.settle()
  expect(verbOf(await ui.drawn())).toBe(undefined)
  await clock.advance(400_000)
  await clock.settle()
  expect(litOf(await ui.drawn())).toEqual([])
  await ui.unmount()
})

test('desktop: the last edit stays lit through a long turn while the line count cools, and the next turn does not light it again', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [] as Ran)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  const ui = await mountPane($, clock, root, 'desktop')
  const isWhite = async () => JSON.stringify(await ui.drawn()).includes(JSON.stringify('font-size="22" font-weight="700" text-anchor="middle" fill="#ffffff"').slice(1, -1))
  await $.turn.start({ turnId: 't1', text: '' })
  await edit($, 'a.ts')
  await clock.settle()
  expect(await isWhite()).toBe(true)
  await clock.advance(60_000)
  await clock.settle()
  expect(litOf(await ui.drawn()).length).toBe(2)
  expect(await isWhite()).toBe(false)
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 0, isAborted: false, reason: 'answer' })
  await clock.settle()
  expect(litOf(await ui.drawn())).toEqual([])
  await $.turn.start({ turnId: 't2', text: '' })
  await clock.advance(400)
  await clock.settle()
  expect(verbOf(await ui.drawn())?.word).toBe('')
  expect(litOf(await ui.drawn())).toEqual([])
  await ui.unmount()
})

test('desktop: a commit sends one pass in its own colour over the committed names', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const w = WORLD()
  const clock = world(on, w, [] as Ran)
  const ui = await mountPane($, clock, root, 'desktop')
  await edit($, 'a.ts')
  await clock.advance(3_000)
  w.heads = ['abc1234def0', 'fed4321cba9']
  w.status = '## main\0'
  w.numstat = ''
  await $.tool.call({ tool: 'Bash', command: 'git commit -am x' })
  await clock.settle()
  expect(await texts(ui)).toContain('fed4321')
  const lights = litOf(await ui.drawn())
  expect(lights.length).toBeGreaterThan(0)
  expect(lights.every(l => l.isOnce)).toBe(true)
  await clock.advance(6_000)
  await clock.settle()
  await ui.unmount()
})

test('desktop: two tools finishing together leave no word held, and one that outlives its turn does not bring the word back', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [] as Ran)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  const ui = await mountPane($, clock, root, 'desktop')
  await $.turn.start({ turnId: 't1', text: '' })
  await clock.settle()
  await Promise.all(['a.ts', 'b.ts'].map(f => $.tool.call({ tool: 'Read', file_path: `${root}/${f}` })))
  await clock.settle()
  await edit($, 'c.ts')
  await clock.advance(400)
  await clock.settle()
  expect(verbOf(await ui.drawn())?.isHeld).toBe(false)
  const late = $.tool.call({ tool: 'Read', file_path: `${root}/c.ts` })
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 0, isAborted: true, reason: 'aborted' })
  await late
  await edit($, 'a.ts')
  await clock.advance(400)
  await clock.settle()
  expect(litOf(await ui.drawn()).length).toBeGreaterThan(0)
  expect(verbOf(await ui.drawn())).toBe(undefined)
  await ui.unmount()
})

test('desktop: every part that fills its box stands under a numeric height, which the app needs to give it the whole box', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [] as Ran)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  const ui = await mountPane($, clock, root, 'desktop')
  await $.turn.start({ turnId: 't1', text: '' })
  for (const f of ['a.ts', 'b.ts']) await edit($, f)
  await clock.advance(400)
  await clock.settle()
  const isSized = (props: unknown, parent: unknown): boolean => {
    if (has(props, 'height')) return typeof props.height === 'number' || parent !== undefined
    if (parent === undefined || (has(props, 'position') && props.position === 'absolute')) return false
    const isColumn = has(parent, 'flexDirection') && parent.flexDirection === 'column'
    return isColumn ? has(props, 'flexGrow') && Number(props.flexGrow) > 0 : !has(parent, 'alignItems') || parent.alignItems === 'stretch'
  }
  const filled: string[] = []
  const loose: string[] = []
  const walk = (node: unknown, parent: unknown): void => {
    const props = propsOf(node)
    const sized = isSized(props, parent)
    if (has(node, 'type') && node.type === 'Client' && has(props, 'height') && props.height === '100%') (sized ? filled : loose).push(String(has(props, 'key') ? props.key : ''))
    for (const c of kids(node)) walk(c, sized ? props : undefined)
  }
  walk(await ui.drawn(), undefined)
  expect(loose).toEqual([])
  expect(filled.filter(k => /^(lit|hit|verb)/.test(k)).length).toBe(6)
  await ui.unmount()
})

test('desktop: with the glow off no name is lit and no verb is shown', { timeoutMs: 20_000, options: { shimmer: 'off' } }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [] as Ran)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  const ui = await mountPane($, clock, root, 'desktop')
  await $.turn.start({ turnId: 't1', text: '' })
  await edit($, 'a.ts')
  await clock.advance(400)
  await clock.settle()
  expect(clients(await ui.drawn()).filter(c => /lit|verb/.test(c.module))).toEqual([])
  await ui.unmount()
})

const NAMES = ['CartDrawer.tsx', 'Bundle.tsx', 'money.ts', 'theme.ts']
const PROPS = (at: number): LitProps => ({ rows: NAMES.map((text, row) => ({ row, text, at, power: 1 })), count: 4, peak: '#ffffff', glow: '#9b7bff', isOnce: false, room: 40 })
const WORD = (at: number): VerbProps => ({ word: 'Writing', at, seen: at, isHeld: true, ink: '#777777', peak: '#ffffff', glow: '#9b7bff' })

test('the trail, the tree and the verb together stay under half the page limit of 400 messages a second', () => {
  const list = NAMES.map((text, i) => ({ text, at: i * 160 }))
  const worst = Math.max(...Array.from({ length: 48 }, (_, i) => i * 50).map(from => 2 * (2 * changes(list, from) + changes([{ text: 'Writing…', at: 0 }], from))))
  expect(worst).toBeGreaterThan(50)
  expect(worst).toBeLessThan(PAGE_LIMIT / 2 + 1)
})

test('under reduced motion or in a window without focus the light is gone and its timer stopped, and it comes back with the focus', () => {
  for (const flags of [{ isMotionReduced: true }, { isWindowFocused: false }]) {
    const at = Date.now() - 700
    const lit = mounted(Lit, PROPS(at))
    expect(lit.tree).toContain('"far"')
    expect(lit.timers()).toBe(1)
    expect(lit.draw(PROPS(at), flags)).not.toContain('"far"')
    expect(lit.timers()).toBe(0)
    lit.draw(PROPS(at), { isMotionReduced: false, isWindowFocused: true })
    expect(lit.timers()).toBe(1)
    const moving = mounted(Verb, WORD(at))
    expect(moving.timers()).toBe(1)
    moving.draw(WORD(at), flags)
    expect(moving.timers()).toBe(0)
    moving.draw(WORD(at), { isMotionReduced: false, isWindowFocused: true })
    expect(moving.timers()).toBe(1)
    const verb = mounted(Verb, WORD(at), flags)
    expect(verb.tree).toContain('Writing…')
    expect(verb.tree).not.toContain('#ffffff')
  }
})

test('a single pass takes its timer with it', () => {
  expect(mounted(Lit, { ...PROPS(Date.now()), isOnce: true }).timers()).toBe(1)
  expect(mounted(Lit, { ...PROPS(Date.now() - 9_000), isOnce: true }).timers()).toBe(0)
})
