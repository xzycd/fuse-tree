import type { On } from 'claude-code'
import { type Engine, expect, test } from 'claude-code/testing'
import { GLOWS } from '../hooks/glow'
import { PHONE_FILES } from '../hooks/phone'
import { emptyTree } from '../hooks/tree'
import { type Ran, type World, has, kids, mountPane, paneProps, propsOf, world } from './world'

const root = '/home/k/proj'
const WORLD = (): World => ({
  os: 'darwin', env: { HOME: '/home/k' }, cwd: root, top: root,
  dirs: { [root]: [['src', 'dir'], ['a.ts', 'file'], ['b.ts', 'file'], ['clash.ts', 'file'], ['fresh.ts', 'file']], [`${root}/src`]: [['deep.ts', 'file']] },
  status: '## main...origin/main [ahead 2, behind 1]\0 M a.ts\0 M b.ts\0 M src/deep.ts\0 D gone.ts\0UU clash.ts\0?? fresh.ts\0',
  numstat: '12\t3\ta.ts\x001\t0\tb.ts\x007\t0\tsrc/deep.ts\x000\t9\tgone.ts\0', heads: ['abc1234def0'],
})

const edit = ($: Engine, f: string) => $.tool.call({ tool: 'Edit', file_path: `${root}/${f}`, old_string: 'a', new_string: 'b' })

function said(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(said).join('')
  const text = kids(node).map(said).join('')
  return has(node, 'type') && node.type === 'Box' ? `${text}\n` : text
}

function every(node: unknown, is: (n: unknown) => boolean, out: unknown[] = []): unknown[] {
  if (is(node)) out.push(node)
  for (const c of kids(node)) every(c, is, out)
  return out
}

const typed = (node: unknown) => [...new Set(every(node, n => has(n, 'type')).map(n => (has(n, 'type') ? String(n.type) : '')))].sort()
const keyed = (node: unknown, key: string) => every(node, n => { const p = propsOf(n); return has(p, 'key') && p.key === key })[0]
const groundOf = (node: unknown) => { const p = propsOf(node); return has(p, 'backgroundColor') ? p.backgroundColor : undefined }

async function phone($: Engine, on: On, w: World, ran: Ran = []) {
  const clock = world(on, w, ran)
  await $.session.start({ cwd: root, surface: 'mobile', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ plugin: 'fuse-tree', surface: 'mobile', component: 'Pane', requestId: 'fuse-tree', props: paneProps(42) })
  await clock.settle()
  return { clock, ui }
}

test('phone: line totals, branch, and every changed file with its own counts, drawn with nothing but boxes and text', { timeoutMs: 20_000 }, async ($, on) => {
  const { ui } = await phone($, on, WORLD())
  const tree = await ui.drawn()
  expect(typed(tree)).toEqual(['Box', 'Text'])
  expect(said(keyed(tree, 'phone-lines')).trim()).toBe('+20  −12')
  expect(said(keyed(tree, 'phone-state')).trim()).toBe('6 files changed on main  ↑2  ↓1')
  expect(keyed(tree, 'phone-last')).toBe(undefined)
  expect(said(keyed(tree, `phone-file-${root}/a.ts`)).split('\n').filter(Boolean)).toEqual(['a.ts', '+12', '−3'])
  expect(said(keyed(tree, `phone-file-${root}/clash.ts`))).toContain('conflict')
  expect(said(keyed(tree, `phone-file-${root}/fresh.ts`))).toContain('new')
  expect(said(keyed(tree, 'phone-folder-src'))).toContain('src/')
  expect(JSON.stringify(keyed(tree, `phone-file-${root}/gone.ts`))).toContain('"strikethrough":true')
  await ui.unmount()
})

test('phone: the last three edited files come first, glow by age, and cool down by themselves', { timeoutMs: 20_000 }, async ($, on) => {
  const { ui, clock } = await phone($, on, WORLD())
  for (const f of ['a.ts', 'src/deep.ts']) {
    await edit($, f)
    await clock.advance(1_000)
  }
  await clock.settle()
  let tree = await ui.drawn()
  expect(said(keyed(tree, 'phone-last-0'))).toContain('a.ts')
  expect(said(keyed(tree, 'phone-last-1'))).toContain('deep.ts')
  expect(said(keyed(tree, 'phone-chain')).trim()).toBe('×2')
  const hot = groundOf(keyed(tree, 'phone-last-1'))
  expect(typeof hot).toBe('string')
  await clock.advance(10_000)
  await clock.settle()
  tree = await ui.drawn()
  expect(groundOf(keyed(tree, 'phone-last-1'))).not.toBe(hot)
  expect(typeof groundOf(keyed(tree, 'phone-last-1'))).toBe('string')
  await clock.advance(700_000)
  await clock.settle()
  tree = await ui.drawn()
  expect(groundOf(keyed(tree, 'phone-last-1'))).toBe(undefined)
  expect(keyed(tree, 'phone-chain')).toBe(undefined)
  await ui.unmount()
})

test('phone: a commit ticks its files off and empties the list', { timeoutMs: 20_000 }, async ($, on) => {
  const w = WORLD()
  const { ui, clock } = await phone($, on, w)
  await edit($, 'a.ts')
  await clock.advance(2_000)
  w.heads = ['abc1234def0', 'fed4321cba9']
  w.status = '## main\0'
  w.numstat = ''
  await $.tool.call({ tool: 'Bash', command: 'git commit -am x' })
  await clock.settle()
  const tree = await ui.drawn()
  expect(said(keyed(tree, 'phone-last-0'))).toContain('✓')
  expect(said(keyed(tree, 'phone-state')).trim()).toBe('on main')
  expect(said(keyed(tree, 'phone-lines')).trim()).toBe('No changes')
  expect(keyed(tree, 'phone-changed')).toBe(undefined)
  await ui.unmount()
})

test('phone: outside git it says so and still lists the last files', { timeoutMs: 20_000 }, async ($, on) => {
  const { ui, clock } = await phone($, on, { ...WORLD(), top: '', status: '', numstat: '' })
  expect(said(await ui.drawn())).toContain('Files show up here when Claude edits them.')
  await edit($, 'a.ts')
  await clock.settle()
  const tree = await ui.drawn()
  expect(keyed(tree, 'phone-lines')).toBe(undefined)
  expect(said(keyed(tree, 'phone-state')).trim()).toBe('1 file touched, no git here')
  expect(said(keyed(tree, 'phone-last-0'))).toContain('a.ts')
  await ui.unmount()
})

test('phone: a very long list is cut and says how many are left', { timeoutMs: 20_000 }, async ($, on) => {
  const names = Array.from({ length: PHONE_FILES + 7 }, (_, i) => `f${String(i).padStart(3, '0')}.ts`)
  const { ui } = await phone($, on, { ...WORLD(), dirs: { [root]: names.map(n => [n, 'file']) }, status: `## main\0${names.map(n => ` M ${n}\0`).join('')}`, numstat: names.map(n => `1\t0\t${n}\0`).join('') })
  const tree = await ui.drawn()
  expect(every(tree, n => { const p = propsOf(n); return has(p, 'key') && String(p.key).startsWith('phone-file-') }).length).toBe(PHONE_FILES)
  expect(said(tree)).toContain('and 7 more')
  await ui.unmount()
})

test('phone: joining a desktop session leaves the desktop drawing exactly as it was', { timeoutMs: 20_000 }, async ($, on) => {
  const clock = world(on, WORLD(), [] as Ran)
  const desk = await mountPane($, clock, root, 'desktop')
  await edit($, 'a.ts')
  await clock.advance(3_000)
  await clock.settle()
  await desk.redraw()
  const before = JSON.stringify(await desk.drawn())
  const ui = await $.ui.mount({ plugin: 'fuse-tree', surface: 'mobile', component: 'Pane', requestId: 'fuse-tree', props: paneProps(42) })
  await clock.settle()
  expect(said(await ui.drawn())).toContain('Last files')
  await desk.redraw()
  expect(JSON.stringify(await desk.drawn())).toBe(before)
  await ui.unmount()
  await desk.unmount()
})

test('phone: a session resumed with a saved tree still lists its changed files, and asks git for them once', { timeoutMs: 20_000 }, async ($, on) => {
  const node = { id: `${root}/a.ts`, parent: root, name: 'a.ts', kind: 'file' as const, hidden: false, mtime: 1, size: 1, loaded: false }
  const saved = { ...emptyTree(root), nodes: [node], top: root, branch: { head: 'main', upstream: '', ahead: 0, behind: 0 }, diff: { [root]: [0, 12] as [number, number] } }
  on('state.get', (_$, e, next) => (e.key === 'tree' ? { value: { value: saved, version: 1 } } : e.key === 'root' ? { value: { value: { root, mode: 'cwd', pin: '', warned: '' }, version: 1 } } : next(e)) as never)
  const ran: Ran = []
  const { ui, clock } = await phone($, on, WORLD(), ran)
  await clock.settle()
  const tree = await ui.drawn()
  expect(said(keyed(tree, 'phone-state')).trim()).toContain('6 files changed')
  expect(said(keyed(tree, `phone-file-${root}/a.ts`))).toContain('+12')
  const asked = ran.filter(a => a.includes('status')).length
  await ui.redraw()
  await clock.settle()
  expect(ran.filter(a => a.includes('status')).length).toBe(asked)
  await ui.unmount()
})

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const light = (hex: string) => [1, 3, 5].reduce((sum, i, k) => sum + channel(parseInt(hex.slice(i, i + 2), 16) / 255) * ([0.2126, 0.7152, 0.0722][k] ?? 0), 0)
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

function pairs(node: unknown, ground: string, out: { ink: string; ground: string; says: string }[] = []) {
  const p = propsOf(node)
  const mine = has(p, 'backgroundColor') && typeof p.backgroundColor === 'string' ? p.backgroundColor : ground
  if (has(node, 'type') && node.type === 'Text' && has(p, 'color') && typeof p.color === 'string') out.push({ ink: p.color, ground: mine, says: said(node) })
  for (const c of kids(node)) pairs(c, mine, out)
  return out
}

for (const { name } of GLOWS) test(`phone: every word stays readable on its row in ${name}`, { timeoutMs: 20_000, options: { theme: name } }, async ($, on) => {
  const { ui, clock } = await phone($, on, WORLD())
  for (const f of ['a.ts', 'gone.ts', 'src/deep.ts']) await edit($, f)
  for (const wait of [100, 10_000, 40_000]) {
    await clock.advance(wait)
    await clock.settle()
    const weak = pairs(await ui.drawn(), '#000000').filter(x => contrast(x.ink, x.ground) < (x.says === '●' ? 3 : 4.5) && x.says.trim())
    expect(weak).toEqual([])
  }
  await ui.unmount()
})
