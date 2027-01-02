import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { sharedFolder } from '../hooks/follow'
import { machine } from '../hooks/state'
import { shellPaths } from '../hooks/work'
import { type Ran, type World, has, hostTool, mountPane, opens, texts, treeRows, WORK_WORLD, world } from './world'

const A = '/home/k/a'
const B = '/home/k/b'
const PLAIN = { glyphs: 'plain' } as const

const TWO = (more: Partial<World> = {}): World => ({ ...WORK_WORLD(A, B), noCd: true, ...more })

async function session($: Engine, on: On, w: World, surface: 'terminal' | 'desktop' = 'terminal') {
  const ran: Ran = []
  const clock = world(on, w, ran)
  const ui = await mountPane($, clock, w.cwd, surface)
  const write = async (path: string, wait = 1_000, agentId?: string) => {
    await $.tool.call(hostTool({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b', ...(agentId ? { agentId } : {}) }))
    await clock.settle()
    if (wait) await clock.advance(wait)
    await clock.settle()
  }
  const ids = async () => treeRows(await ui.drawn()).rows.map(r => r.id)
  const root = async () => (await ids())[0]?.replace(/\/[^/]+$/, '') ?? ''
  return { ran, clock, ui, write, ids, root }
}

test('live follow: the first write in another repo moves the tree there while the turn still runs, and lights the file', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root, ran } = await session($, on, TWO())
  await $.turn.start({ text: 'go', turnId: 't1' } as never).catch(() => undefined)
  await write(`${B}/b.ts`, 0)
  expect(await root()).toBe(B)
  expect(await texts(ui)).toContain('"t":"b.ts","sh":"orange"')
  expect(ran.some(r => r[0] === 'cd')).toBe(false)
  await ui.unmount()
})

test('live follow: back home the same folders are open and the same file is selected', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, ids, root, clock } = await session($, on, TWO())
  await ui.post({ press: `${A}/src` }, { in: 'rows' })
  await clock.settle()
  await clock.advance(1_000)
  await ui.post({ press: `${A}/src/x.ts` }, { in: 'rows' })
  await clock.advance(30_000)
  const before = await ids()
  expect(before).toContain(`${A}/src/x.ts`)
  await write(`${B}/b.ts`)
  expect(await root()).toBe(B)
  await clock.advance(7_000)
  await write(`${A}/a.ts`)
  await write(`${A}/a.ts`)
  expect(await ids()).toEqual(before)
  await ui.unmount()
})

test('live follow: the old folder stays on screen until the new one is listed, so the tree is never blank', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, ids, clock } = await session($, on, TWO({ delays: { [B]: [400] } }))
  await $.tool.call({ tool: 'Edit', file_path: `${B}/b.ts`, old_string: 'a', new_string: 'b' })
  await clock.advance(200)
  expect(await ids()).toEqual([`${A}/src`, `${A}/a.ts`])
  await clock.advance(400)
  await clock.settle()
  expect((await ids())[0]).toBe(`${B}/b.ts`)
  await ui.unmount()
})

test('live follow: writes that alternate between two repos leave the tree where it is, and two in a row move it', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root } = await session($, on, TWO())
  await write(`${A}/a.ts`)
  for (let i = 0; i < 4; i++) {
    await write(`${B}/b.ts`)
    await write(`${A}/a.ts`)
    expect(await root()).toBe(A)
  }
  await write(`${B}/b.ts`, 100)
  await write(`${B}/c.ts`, 100)
  expect(await root()).toBe(B)
  await ui.unmount()
})

test('live follow: one write elsewhere moves the tree once the first folder has been quiet for ten seconds', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root, clock } = await session($, on, TWO())
  await write(`${A}/a.ts`)
  await write(`${B}/b.ts`)
  expect(await root()).toBe(A)
  await clock.advance(9_500)
  await clock.settle()
  expect(await root()).toBe(B)
  expect(await texts(ui)).toContain('"t":"b.ts","sh":"orange"')
  await ui.unmount()
})

test('live follow: the tree waits twenty seconds after a click in it, then catches up', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root, clock } = await session($, on, TWO())
  await ui.post({ press: `${A}/a.ts` }, { in: 'rows' })
  await clock.settle()
  await write(`${B}/b.ts`)
  await write(`${B}/c.ts`)
  expect(await root()).toBe(A)
  await clock.advance(20_000)
  await clock.settle()
  expect(await root()).toBe(B)
  await ui.unmount()
})

test('live follow: a folder opened by hand stays for two minutes', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, ids, root, clock } = await session($, on, TWO())
  await $.command.run({ command: 'fuse', args: `${A}/src`, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 200 } })
  await clock.settle()
  await write(`${B}/b.ts`)
  await write(`${B}/c.ts`)
  await clock.advance(100_000)
  await clock.settle()
  expect((await ids())[0]).toBe(`${A}/src/x.ts`)
  await clock.advance(20_000)
  await clock.settle()
  expect((await ids())[0]).toBe(`${A}/src/x.ts`)
  await write(`${B}/b.ts`)
  expect(await root()).toBe(B)
  await ui.unmount()
})

test('live follow: a folder that is not a repo takes two writes to leave one, and two of its subfolders share a root', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const site = '/home/k/work/site'
  const w = TWO()
  Object.assign(w.dirs, { [site]: [['css', 'dir'], ['js', 'dir'], ['index.html', 'file']], [`${site}/css`]: [['a.css', 'file']], [`${site}/js`]: [['b.js', 'file']] })
  const { ui, write, ids } = await session($, on, w)
  await write(`${site}/css/a.css`)
  expect((await ids())[0]).toBe(`${A}/src`)
  await write(`${site}/js/b.js`)
  expect(await ids()).toContain(`${site}/index.html`)
  await ui.unmount()
})

test('live follow: temp folders, caches and Claude\'s own notes never move the tree', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root } = await session($, on, TWO())
  for (const dir of ['/tmp/x', '/private/tmp/claude/s', '/var/folders/ab/T', '/home/k/.claude/projects/p/memory', '/home/k/.cache/z', '/home/k/Library/Caches/q'])
    for (const f of ['one.ts', 'two.ts']) await write(`${dir}/${f}`)
  expect(await root()).toBe(A)
  await ui.unmount()
})

test('live follow: a shell command counts only for files it changed, so copying out of a repo never moves the tree', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const w = TWO()
  const { ui, root, clock } = await session($, on, w)
  const run = async (command: string) => {
    await $.tool.call({ tool: 'Bash', command })
    await clock.settle()
    await clock.advance(1_000)
    await clock.settle()
  }
  for (let i = 0; i < 3; i++) await run(`cp ${B}/b.ts ${B}/c.ts .`)
  expect(await root()).toBe(A)
  w.mtimes = { [`${B}/d.ts`]: 1_900_000_000_000 }
  await run(`cd ${B} && sed -i s/a/b/ d.ts`)
  expect(await root()).toBe(B)
  await ui.unmount()
})

test('live follow: a subagent moves the tree after two writes in one place while nothing else is written', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root } = await session($, on, TWO())
  await write(`${B}/b.ts`, 1_000, 'sub-1')
  expect(await root()).toBe(A)
  await write(`${B}/c.ts`, 1_000, 'sub-1')
  expect(await root()).toBe(B)
  await ui.unmount()
})

test('live follow: a pane the user closed stays closed when the tree moves', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  let isOpen = true
  on('ui.panes', () => ({ value: isOpen ? [{ id: 'fuse-tree', title: 'Files', isFocused: false, isShown: true, isPlaced: true }] : [] }))
  const { ui, write, clock } = await session($, on, TWO())
  const first = opens.length
  isOpen = false
  await write(`${B}/b.ts`)
  expect(opens.length).toBe(first)
  isOpen = true
  await clock.advance(10_000)
  await write(`${A}/a.ts`)
  await write(`${A}/a.ts`)
  expect(opens.slice(first)).toEqual([expect.objectContaining({ id: 'fuse-tree', title: 'Files: a' })])
  expect(has(opens.at(-1), 'focus')).toBe(false)
  await ui.unmount()
})

test('live follow: files at home are not reported as written outside while the tree is away', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, write, root, ran } = await session($, on, TWO())
  await write(`${B}/b.ts`)
  expect(await root()).toBe(B)
  await write(`${A}/a.ts`)
  expect(ran.filter(r => r[0] === 'toast').map(r => r[1])).toEqual(['Claude wrote outside ~/a: ~/b/b.ts. w lists these writes.'])
  await ui.unmount()
})

test('live follow: off with Follow work off', { timeoutMs: 20_000, options: { ...PLAIN, work: 'off' } }, async ($, on) => {
  const { ui, write, root } = await session($, on, TWO())
  for (const f of ['b.ts', 'c.ts', 'd.ts']) await write(`${B}/${f}`)
  expect(await root()).toBe(A)
  await ui.unmount()
})

test('two plain folders share the folder just above them, never the one that holds every project', () => {
  machine.home = '/home/k'
  expect(sharedFolder('/home/k/work/site/css', '/home/k/work/site/js/lib')).toBe('/home/k/work/site')
  expect(sharedFolder('/home/k/work/site', '/home/k/work/site/js')).toBe('/home/k/work/site')
  expect(sharedFolder('/home/k/one', '/home/k/two')).toBe('')
  expect(sharedFolder('/home/k/projects/one', '/home/k/projects/two')).toBe('')
})

test('paths after a leading cd are read from the folder it enters', () => {
  expect(shellPaths('cd ../b && touch lib/x.ts', '/home/k/a', '/home/k')).toEqual(['/home/k/b', '/home/k/b/lib/x.ts'])
  expect(shellPaths('cd ~/b && sed -i s/a/b/ x.ts', '/home/k/a', '/home/k', true)).toContain('/home/k/b/x.ts')
})

test('live follow: a submodule stays part of the tree that shows it, and a repo of its own inside the folder does not', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const w = TWO()
  Object.assign(w, { tops: { ...w.tops, [`${A}/sub`]: `${A}/sub`, [`${A}/own`]: `${A}/own` }, files: { [`${A}/.gitmodules`]: '[submodule "sub"]\n\tpath = sub\n\turl = ../sub\n' } })
  w.dirs[`${A}/sub`] = [['s.ts', 'file'], ['t.ts', 'file']]
  w.dirs[`${A}/own`] = [['o.ts', 'file']]
  const { ui, write, root } = await session($, on, w)
  await write(`${A}/sub/s.ts`)
  await write(`${A}/sub/t.ts`)
  expect(await root()).toBe(A)
  await write(`${A}/own/o.ts`)
  await write(`${A}/own/o.ts`)
  expect(await root()).toBe(`${A}/own`)
  await ui.unmount()
})

test('live follow: a home folder under git never becomes the root', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const w = TWO()
  Object.assign(w, { tops: { ...w.tops, '/home/k': '/home/k' } })
  w.dirs['/home/k'] = [['a', 'dir'], ['b', 'dir'], ['notes', 'dir']]
  w.dirs['/home/k/notes'] = [['n.md', 'file'], ['m.md', 'file']]
  const { ui, write, root } = await session($, on, w)
  await write('/home/k/notes/n.md')
  await write('/home/k/notes/m.md')
  expect(await root()).toBe('/home/k/notes')
  await ui.unmount()
})

const fuse = ($: Engine, args: string) => $.command.run({ command: 'fuse', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 200 } })

test('live follow: picking the folder on screen cancels a move that is still listing', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  const { ui, ids, clock } = await session($, on, TWO({ delays: { [B]: [400] } }))
  await $.tool.call({ tool: 'Edit', file_path: `${B}/b.ts`, old_string: 'a', new_string: 'b' })
  await clock.advance(100)
  await fuse($, A)
  await clock.advance(6_000)
  await clock.settle()
  expect((await ids())[0]).toBe(`${A}/src`)
  await ui.unmount()
})

test('live follow: a folder picked by hand is the one a cleared session comes back to', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  const { ui, write, ids, root, clock } = await session($, on, TWO())
  await fuse($, `${A}/src`)
  await clock.advance(130_000)
  await clock.settle()
  await write(`${B}/b.ts`)
  expect(await root()).toBe(B)
  await $.session.end({ reason: 'clear', sessionId: 'test-session', resume: { id: 'test-session' } })
  await clock.advance(10)
  await clock.settle()
  expect((await ids())[0]).toBe(`${A}/src/x.ts`)
  await ui.unmount()
})

test('live follow: a move still waiting when the turn ends is dropped', { timeoutMs: 20_000, options: PLAIN }, async ($, on) => {
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  const { ui, write, root, clock } = await session($, on, TWO())
  await $.turn.start({ turnId: 't1', text: '' })
  await write(`${A}/a.ts`)
  await write(`${B}/b.ts`, 100)
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 0, isAborted: false, reason: 'answer' })
  await clock.advance(15_000)
  await clock.settle()
  expect(await root()).toBe(A)
  await ui.unmount()
})
