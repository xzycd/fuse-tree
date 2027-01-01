import type { CommandRunInput, On } from 'claude-code'
import { type Engine, expect, test } from 'claude-code/testing'
import { LIST_MAX } from '../hooks/changes'
import { type Ran, type World, opens, world } from './world'

const root = '/home/k/proj'
const WORLD = (over: Partial<World> = {}): World => ({
  os: 'darwin', env: { HOME: '/home/k' }, cwd: root, top: root,
  dirs: { [root]: [['src', 'dir'], ['a.ts', 'file'], ['clash.ts', 'file'], ['fresh.ts', 'file']], [`${root}/src`]: [['deep.ts', 'file']] },
  status: '## main...origin/main [ahead 2, behind 1]\0 M a.ts\0 M src/deep.ts\0 D gone.ts\0UU clash.ts\0?? fresh.ts\0R  moved.ts\0old.ts\0',
  numstat: '12\t3\ta.ts\x007\t0\tsrc/deep.ts\x000\t9\tgone.ts\0', heads: ['abc1234def0'],
  ...over,
})

const ask = { command: 'fuse', args: 'changes', origin: { kind: 'sdk' }, presentation: { isFullscreen: false, columns: 40 } } satisfies CommandRunInput
const reply = async ($: Engine) => (await $.command.run(ask)).text ?? ''

async function start($: Engine, on: On, w: World, ran: Ran = []) {
  const clock = world(on, w, ran)
  await $.session.start({ cwd: root, surface: null, isInteractive: false })
  await clock.settle()
  return clock
}

test('/fuse changes: every changed file with its counts or what happened to it, and no pane opened, in a narrow terminal too', { timeoutMs: 20_000, options: { start: 'off' } }, async ($, on) => {
  on('session.surfaces', () => ({ value: ['terminal'] }))
  const before = opens.length
  await start($, on, WORLD())
  expect((await reply($)).split('\n')).toEqual([
    '`~/proj`: 6 files changed on `main` ↑2 ↓1 +19 −12',
    '',
    '- `a.ts` +12 −3',
    '- `clash.ts` conflict',
    '- `fresh.ts` new',
    '- `gone.ts` −9 deleted',
    '- `moved.ts` renamed',
    '- `src/deep.ts` +7',
  ])
  expect(opens.length).toBe(before)
})

test('/fuse changes: asks git again each time, so a change nobody reported shows up', { timeoutMs: 20_000 }, async ($, on) => {
  const w = WORLD({ status: '## main\0', numstat: '' })
  await start($, on, w)
  expect(await reply($)).toBe('`~/proj`: no changes on `main`')
  w.status = '## main\0 M a.ts\0'
  w.numstat = '1\t0\ta.ts\0'
  expect(await reply($)).toBe('`~/proj`: 1 file changed on `main` +1\n\n- `a.ts` +1')
})

test('/fuse changes: a renamed file keeps the word after an edit, and a name keeps its markdown characters', { timeoutMs: 20_000 }, async ($, on) => {
  await start($, on, WORLD({ status: '## main\0RM moved.ts\0old.ts\0 M __init__.py\0 M odd`name.ts\0', numstat: '2\t1\t\0old.ts\0moved.ts\0' }))
  expect((await reply($)).split('\n').slice(2)).toEqual(['- `__init__.py`', '- `moved.ts` +2 −1 renamed', '- `` odd`name.ts ``'])
})

test('/fuse changes: a submodule is named as one and its pointer is not counted as a line', { timeoutMs: 20_000 }, async ($, on) => {
  await start($, on, WORLD({ status: '## main\0 M vendor/lib\0R  b\0a\0', numstat: ':100644 100644 8b13789 8b13789 R100\0a\0b\0:160000 160000 2c7184d 0000000 M\0vendor/lib\0' + '4\t0\t\0a\0b\0' + '1\t1\tvendor/lib\0' }))
  expect(await reply($)).toBe('`~/proj`: 2 files changed on `main` +4\n\n- `b` +4 renamed\n- `vendor/lib` submodule')
})

test('/fuse changes: says so when git fails instead of repeating the last list', { timeoutMs: 20_000 }, async ($, on) => {
  const w = WORLD()
  await start($, on, w)
  expect(await reply($)).toContain('a.ts')
  w.exits = { git: [128, ''] }
  expect(await reply($)).toBe('git status did not answer in `~/proj`, so there is no list of changes.')
})

test('/fuse changes: outside git it lists the files Claude touched, the latest edits first', { timeoutMs: 20_000 }, async ($, on) => {
  const clock = await start($, on, WORLD({ top: '', status: '', numstat: '' }))
  expect(await reply($)).toBe('`~/proj`: 0 files touched, no git here')
  for (const f of ['a.ts', 'src/deep.ts', 'a.ts']) {
    await $.tool.call({ tool: 'Edit', file_path: `${root}/${f}`, old_string: 'a', new_string: 'b' })
    await clock.advance(1_000)
  }
  await clock.settle()
  expect(await reply($)).toBe('`~/proj`: 2 files touched, no git here\n\n- `a.ts`\n- `src/deep.ts`')
})

test('/fuse changes: finds a repository made after the session started', { timeoutMs: 20_000 }, async ($, on) => {
  const w = WORLD({ top: '' })
  await start($, on, w)
  expect(await reply($)).toContain('no git here')
  w.top = root
  expect(await reply($)).toContain('6 files changed')
})

test('/fuse changes: leaves a folder picked by hand, and a closed pane, as they are', { timeoutMs: 20_000, options: { root: '/home/k/proj' } }, async ($, on) => {
  on('session.surfaces', () => ({ value: ['desktop'] }))
  const sub = `${root}/src`
  const clock = await start($, on, WORLD())
  await $.command.run({ ...ask, args: sub })
  await clock.settle()
  const before = opens.length
  expect(await reply($)).toContain('`~/proj/src`: ')
  expect(await reply($)).toContain('`~/proj/src`: ')
  await clock.settle()
  expect(opens.length).toBe(before)
})

test(`/fuse changes: lists ${LIST_MAX} files and counts the rest`, { timeoutMs: 20_000 }, async ($, on) => {
  const names = Array.from({ length: LIST_MAX + 5 }, (_, i) => `f${String(i).padStart(3, '0')}.ts`)
  await start($, on, WORLD({ status: `## main\0${names.map(n => ` M ${n}\0`).join('')}`, numstat: '' }))
  const lines = (await reply($)).split('\n')
  expect(lines.length).toBe(LIST_MAX + 3)
  expect(lines.at(-1)).toBe('- and 5 more')
})
