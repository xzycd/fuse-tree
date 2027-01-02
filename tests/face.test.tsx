import type { ClientElements, ClientPointerEvent, ClientSurface } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import Face, { type FaceProps, poseAt } from '../hooks/face'
import { douse } from '../hooks/heat'
import { BAND_PX, EYES, PET_PX } from '../hooks/pet'
import { foldIgnored } from '../hooks/tree'
import { type Ran, type World, has, kids, mountPane, propsOf, world } from './world'

const root = '/home/k/proj'
const WORLD = (): World => ({
  os: 'darwin', env: { HOME: '/home/k' }, cwd: root, top: root,
  dirs: { [root]: [['a.ts', 'file'], ['b.ts', 'file']] }, status: '## main\0 M a.ts\0', numstat: '12\t3\ta.ts\0',
})
const FACE: FaceProps = { mood: 'awake', word: '', seen: 0, isHeld: false, isBusy: false, isStill: false, eyes: EYES, width: 320, height: BAND_PX, reach: PET_PX, ink: '#ffffff', glow: '#ff2e2e' }

function mounted(props: FaceProps, flags: { isWindowFocused?: boolean; isMotionReduced?: boolean } = {}) {
  const ticks: (() => void)[] = []
  const posts: unknown[] = []
  let frames = 0
  let point: (e: ClientPointerEvent) => void = () => undefined
  const surface: ClientSurface<number> = {
    elements: new Proxy({}, { get: (_t, tag) => String(tag) }) as ClientElements, columns: 40, rows: 4, isWindowFocused: true, isMotionReduced: false, beneath: [], ...flags,
    state: undefined, post: p => posts.push(p), onKey: () => () => undefined,
    setState: () => {
      frames++
      tree = Face(props, surface)
    },
    every: (_ms, fn) => {
      ticks.push(fn)
      return () => void ticks.splice(ticks.indexOf(fn), 1)
    },
    onPointer: fn => {
      point = fn
      return () => undefined
    },
  }
  let tree = Face(props, surface)
  return {
    posts, timers: () => ticks.length, frames: () => frames, tree: () => tree,
    draw: (next: FaceProps) => (tree = Face((props = next), surface)),
    tick: (n: number) => { for (let i = 0; i < n; i++) for (const fn of [...ticks]) fn() },
    point: (type: ClientPointerEvent['type'], px: number) => point({ type, x: Math.floor(px / 8), y: 2, button: 'left', fine: { x: px / 8, y: 2.2 } } as ClientPointerEvent),
  }
}

function eyesOf(tree: unknown): { left: number; right: number; width: number; total: number } {
  const row = (n: unknown): unknown[] | null => (kids(n).length === 5 ? kids(n) : kids(n).map(row).find(Boolean) ?? null)
  const sizes = (row(tree) ?? []).map(n => {
    const p = propsOf(n)
    return (has(p, 'flexGrow') ? Number(p.flexGrow) : 0) + (has(p, 'borderStyle') ? 2 : 0)
  })
  const [a = 0, b = 0, c = 0, d = 0, e = 0] = sizes
  return { left: a + b / 2, right: a + b + c + d / 2, width: b, total: a + b + c + d + e }
}

test('the eyes sit on the visor to the pixel, whatever the pane is doing', () => {
  const still = mounted({ ...FACE, isStill: true })
  const { left, right, width, total } = eyesOf(still.tree())
  expect([left, right, width, total].map(n => Number(n.toFixed(3)))).toEqual([EYES.left, EYES.right, EYES.w, 320])
})

test('the face runs no timer while asleep, happy, still, in the background or under reduced motion', () => {
  expect(mounted(FACE).timers()).toBe(1)
  for (const quiet of [{ mood: 'asleep' }, { mood: 'glad' }, { isStill: true }] as const) expect(mounted({ ...FACE, ...quiet }).timers()).toBe(0)
  for (const flags of [{ isWindowFocused: false }, { isMotionReduced: true }]) expect(mounted(FACE, flags).timers()).toBe(0)
  const face = mounted(FACE)
  face.draw({ ...FACE, mood: 'asleep' })
  face.tick(30)
  expect(face.timers()).toBe(0)
})

test('the eyes follow the work: down for writing, side to side for reading, and they blink', () => {
  const now = Array.from({ length: 300 }, (_, i) => i * 33)
  const at = (word: string) => now.map(ms => poseAt({ ...FACE, word, isHeld: true }, ms, null))
  expect(at('Writing').every(p => p.y > 2)).toBe(true)
  expect(new Set(at('Reading').map(p => Math.sign(p.x)))).toEqual(new Set([-1, 0, 1]))
  expect(at('Running').some(p => p.h === 2)).toBe(true)
  expect(at('Running').filter(p => p.h === 2).length).toBeLessThan(30)
  for (const p of [...at('Reading'), ...at('')]) expect(EYES.left + p.x - p.w / 2).toBeGreaterThan(17)
})

test('a pointer over the header wakes the face and draws its gaze, leaving lets it sleep, and only a click on the creature is a pat', () => {
  const face = mounted({ ...FACE, mood: 'asleep' })
  face.point('move', 300)
  face.tick(40)
  expect(eyesOf(face.tree()).left).toBeGreaterThan(EYES.left + 3)
  face.point('down', 300)
  face.point('up', 300)
  expect(face.posts).toEqual([])
  face.point('down', 30)
  face.point('up', 30)
  expect(face.posts).toEqual([{ pat: true }])
  face.point('leave', 0)
  face.tick(40)
  expect(face.timers()).toBe(0)
})

test('an idle gaze costs no frames once the eyes arrive', () => {
  const face = mounted(FACE)
  face.tick(1_000)
  expect(face.frames()).toBeLessThan(60)
})

test('desktop: a pat makes the creature hop and smile, then it goes back to sleep', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  const pane = async () => JSON.stringify(await ui.drawn())
  expect(await pane()).toContain('"mood":"asleep"')
  await ui.post({ pat: true }, { in: 'face' })
  await clock.settle()
  expect(await pane()).toContain('"mood":"glad"')
  expect(await pane()).toContain('keyframes hop')
  await clock.advance(3_000)
  await clock.settle()
  expect(await pane()).toContain('"mood":"asleep"')
  await ui.unmount()
})

test('desktop: with the pane closed an edit runs no git, and opening it again reads git once', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const ran: Ran = []
  const clock = world(on, WORLD(), ran)
  const closes: unknown[] = []
  on('ui.panes', () => ({ value: [{ id: 'fuse-tree', title: 'Files', isShown: true, isFocused: false, isPlaced: true }] }))
  on('ui.close', (_$, e) => {
    closes.push(e.id)
    return { value: undefined }
  })
  const ui = await mountPane($, clock, root, 'desktop')
  const statuses = () => ran.filter(a => a[0] === 'git' && a.includes('status')).length
  const edit = async () => {
    await $.tool.call({ tool: 'Edit', file_path: `${root}/a.ts`, old_string: 'a', new_string: 'b' })
    await clock.advance(1_000)
    await clock.settle()
  }
  const first = statuses()
  await edit()
  expect(statuses()).toBeGreaterThan(first)
  await $.command.run({ command: 'fuse', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 200 } })
  await clock.settle()
  await ui.unmount()
  expect(closes).toEqual(['fuse-tree'])
  const closed = statuses()
  await edit()
  await edit()
  expect(statuses()).toBe(closed)
  const again = await mountPane($, clock, root, 'desktop')
  await clock.settle()
  expect(statuses()).toBeGreaterThan(closed)
  await again.unmount()
})

for (const shimmer of ['on', 'off'] as const)
  test(`desktop: with glow ${shimmer} a commit ${shimmer === 'on' ? 'draws a smile in place of the eyes' : 'leaves the eyes open'}`, { timeoutMs: 20_000, options: { shimmer } }, async ($, on) => {
    douse()
    const w = WORLD()
    const clock = world(on, w, [])
    const ui = await mountPane($, clock, root, 'desktop')
    await $.tool.call({ tool: 'Edit', file_path: `${root}/a.ts`, old_string: 'a', new_string: 'b' })
    await clock.advance(3_000)
    Object.assign(w, { heads: ['abc1234def0', 'fed4321cba9'], status: '## main\0', numstat: '' })
    await $.tool.call({ tool: 'Bash', command: 'git commit -am x' })
    await clock.settle()
    const pane = JSON.stringify(await ui.drawn())
    expect(pane).toContain('fed4321')
    expect(pane).toContain(`"mood":"${shimmer === 'on' ? 'glad' : 'awake'}"`)
    await ui.unmount()
  })

test('desktop: the first lines after a commit roll up from zero', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const w = WORLD()
  const clock = world(on, w, [])
  const ui = await mountPane($, clock, root, 'desktop')
  Object.assign(w, { heads: ['abc1234def0', 'fed4321cba9'], status: '## main\0', numstat: '' })
  await $.tool.call({ tool: 'Bash', command: 'git commit -am x' })
  await clock.settle()
  expect(JSON.stringify(await ui.drawn())).toContain('All clean')
  Object.assign(w, { status: '## main\0 M b.ts\0', numstat: '3\t0\tb.ts\0' })
  await $.tool.call({ tool: 'Edit', file_path: `${root}/b.ts`, old_string: 'a', new_string: 'b' })
  await clock.settle()
  expect(JSON.stringify(await ui.drawn())).toMatch(/keyframes d0\{from\{transform:translateY\(-?0px\)\}/)
  await ui.unmount()
})

test('a folder git ignores file by file counts as one ignored folder, unless it holds something else', () => {
  const at = (...paths: string[]) => paths.map(p => `${root}/${p}`)
  expect(foldIgnored(at('logs/a.log', 'logs/old/b.log', 'src/x.log', 'src/gen/y.log', '.env'), new Set(at('src')), root)).toEqual(at('logs', 'src/x.log', 'src/gen', '.env'))
})

test('a folder of ignored files is dimmed whole and left out of the scan after a command, with the pane closed too', { timeoutMs: 20_000, options: { glyphs: 'plain' } }, async ($, on) => {
  const ran: Ran = []
  const w = WORLD()
  w.dirs = { [root]: [['a.ts', 'file'], ['logs', 'dir'], ['htmlcov', 'dir']], [`${root}/logs`]: [['a.log', 'file'], ['b.log', 'file']], [`${root}/htmlcov`]: [['i.html', 'file']] }
  const clock = world(on, w, ran)
  await $.session.start({ cwd: root, surface: 'terminal', isInteractive: true })
  await clock.settle()
  w.status = '## main\0 M a.ts\0!! htmlcov/\0!! logs/a.log\0!! logs/b.log\0'
  await $.tool.call({ tool: 'Bash', command: 'npm run build > out.txt' })
  await clock.advance(1_000)
  await clock.settle()
  const find = ran.filter(a => a[0] === 'find' && a.includes('-path')).at(-1) ?? []
  expect([`${root}/logs`, `${root}/htmlcov`, `${root}/logs/a.log`].map(p => find.includes(p))).toEqual([true, true, false])
})

test('a merge that brings tracked files into an ignored folder shows it again, though git status reads the same', { timeoutMs: 20_000, options: { glyphs: 'plain' } }, async ($, on) => {
  const ran: Ran = []
  const w = WORLD()
  w.status = '## main\0!! config/local.env\0'
  w.dirs = { [root]: [['.git', 'dir'], ['a.ts', 'file'], ['config', 'dir']], [`${root}/.git`]: [['index', 'file'], ['HEAD', 'file']], [`${root}/config`]: [['local.env', 'file']] }
  const clock = world(on, w, ran)
  await $.session.start({ cwd: root, surface: 'terminal', isInteractive: true })
  await clock.settle()
  const isPruned = async (command: string) => {
    await $.tool.call({ tool: 'Bash', command })
    await clock.advance(1_000)
    await clock.settle()
    return ran.filter(a => a[0] === 'find' && a.includes('-path')).at(-1)?.includes(`${root}/config`)
  }
  expect(await isPruned('npm run build > out.txt')).toBe(true)
  Object.assign(w, { trackedDirs: ['config'], mtimes: { [`${root}/.git/index`]: 1_800_000_009_000 } })
  expect(await isPruned('git merge feat')).toBe(false)
})
