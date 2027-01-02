import { expect, test } from 'claude-code/testing'
import { BRANCH_ROW } from '../hooks/consts'
import { hitProps } from '../hooks/deskrows'
import { fusesOf } from '../hooks/fuse'
import { rowAt } from '../hooks/hit'
import { cellsOf, GLOWS, glowOf, heatInk, pourSvg, soft, tailSvg, treeSvg, trailSvg, typeInk } from '../hooks/glow'
import { comboSvg, GLAD_MS, levelOf, lineSvg, petSvg, tallySvg } from '../hooks/pet'
import { COLD, chargeAt, comboNow, douse, focusAt, heat, ignite, latestWrite, levelAt, rolled, warmest } from '../hooks/heat'
import { type Ran, type World, has, kids, mountPane, propsOf, texts, world } from './world'

const T0 = 1_800_000_000_000
const root = '/home/k/proj'
const file = `${root}/src/a.ts`

const WORLD = (): World => ({
  os: 'darwin', env: { HOME: '/home/k' }, cwd: root, top: root,
  dirs: { [root]: [['src', 'dir'], ['b.md', 'file']], [`${root}/src`]: [['a.ts', 'file'], ['c.ts', 'file']] },
  status: '## main\0 M src/a.ts\0', numstat: '12\t3\tsrc/a.ts\0',
})

type Drawing = { alt: string; source: string }

function drawings(node: unknown, out: Drawing[] = []): Drawing[] {
  const props = propsOf(node)
  if (has(node, 'type') && node.type === 'Svg' && has(props, 'alt') && has(props, 'source')) out.push({ alt: String(props.alt), source: String(props.source) })
  for (const c of kids(node)) drawings(c, out)
  return out
}

const moving = (all: Drawing[]) => all.filter(d => d.source.includes('animation:')).map(d => d.alt)
const drawn = (all: Drawing[], alt: RegExp) => all.find(d => alt.test(d.alt))?.source
const FUSE = 'Claude is editing here'

test('a written file cools from blazing to cold over ten minutes, a read one never blazes', () => {
  douse()
  ignite({ [file]: 'orange', [`${root}/b.md`]: 'purple' }, T0)
  expect([0, 7_000, 60_000, 300_000, 700_000].map(ms => levelAt(file, T0 + ms))).toEqual([0, 1, 2, 3, COLD])
  expect([0, 7_000, 30_000, 61_000].map(ms => levelAt(`${root}/b.md`, T0 + ms))).toEqual([1, 2, 3, COLD])
  expect(latestWrite(root, T0)?.id).toBe(file)
  expect(latestWrite(root, T0 + 7_000)).toBe(null)
})

test('reading a file Claude just wrote does not cool it', () => {
  douse()
  ignite({ [file]: 'orange' }, T0)
  ignite({ [file]: 'purple' }, T0 + 1_000)
  expect(levelAt(file, T0 + 1_000)).toBe(0)
})

test('edits within 45 seconds chain into a combo, reads do not count, and a pause starts it over', () => {
  douse()
  for (const ms of [0, 20_000, 60_000]) ignite({ [file]: 'orange' }, T0 + ms)
  ignite({ [file]: 'purple' }, T0 + 61_000)
  expect(comboNow(T0 + 61_000)).toBe(3)
  expect(comboNow(T0 + 105_000)).toBe(0)
  ignite({ [file]: 'orange' }, T0 + 110_000)
  expect(comboNow(T0 + 110_000)).toBe(1)
})

test('a commit lets the heat out of every written file', () => {
  douse()
  ignite({ [file]: 'orange', [`${root}/b.md`]: 'orange' }, T0)
  const before = chargeAt(root, T0)
  ignite({ [BRANCH_ROW]: 'green' }, T0 + 1_000)
  expect(before).toBeGreaterThan(chargeAt(root, T0 + 1_000))
  expect(chargeAt(root, T0 + 7_000)).toBe(0)
  douse()
})

test('every colour set keeps names, cooling names and quiet text at 4.5:1 or better on its ground', () => {
  const lum = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0)
  const low = GLOWS.flatMap(g => [g.text, g.mute, g.head, soft(g), g.read, g.add, g.del, g.commit, g.warn, ...[0, 1, 2, 3].flatMap(l => (['write', 'read', 'commit'] as const).map(k => heatInk(g, l, k)))].map(c => ({ glow: g.name, c, ratio: (lum(c) + 0.05) / (lum(g.ink) + 0.05) }))).filter(x => x.ratio < 4.5)
  expect(low).toEqual([])
})

test('desktop: an edit runs a fuse to the file and fills the creature, chained edits pop the badge, and everything is still once it cools', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  expect(drawn(drawings(await ui.drawn()), /files? changed/)).toBeDefined()
  expect(moving(drawings(await ui.drawn()))).toEqual([])
  const edit = async () => {
    await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
    await clock.settle()
  }
  await edit()
  const lit = drawings(await ui.drawn())
  expect(moving(lit)).toEqual(expect.arrayContaining(['1 file changed', FUSE]))
  expect(drawn(lit, /in a row/)).toBeUndefined()
  await edit()
  expect(drawn(drawings(await ui.drawn()), /^2 edits in a row/)).toBeDefined()
  await clock.advance(6_100)
  await clock.settle()
  expect(drawn(drawings(await ui.drawn()), /editing here/)).toBeUndefined()
  await clock.advance(700_000)
  await clock.settle()
  const cold = drawings(await ui.drawn())
  expect(moving(cold)).toEqual([])
  expect(drawn(cold, /in a row/)).toBeUndefined()
  expect(heat.timer).toBe(null)
  await ui.unmount()
})

test('desktop: glow off colours the touched file and moves nothing', { timeoutMs: 20_000, options: { shimmer: 'off' } }, async ($, on) => {
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
  await clock.settle()
  expect(await texts(ui)).toContain('a.ts')
  const all = drawings(await ui.drawn())
  expect(drawn(all, /lines changed/)).toBeDefined()
  expect(moving(all)).toEqual([])
  await ui.unmount()
})

for (const [option, hud, accent] of [['match', 'ice', '#3da9ff'], ['match', undefined, '#ff2e2e'], ['violet', 'ice', '#a273ff']] as const)
  test(`desktop: glow colour ${option} with the usage HUD on ${hud ?? 'nothing'} draws ${accent}`, { timeoutMs: 20_000, options: { theme: option } }, async ($, on) => {
    on('state.get', (_$, e, next) => (e.plugin === 'usage-hud' ? { value: { value: hud, version: 1 } } : next(e)) as never)
    const clock = world(on, WORLD(), [])
    const ui = await mountPane($, clock, root, 'desktop')
    expect(drawn(drawings(await ui.drawn()), /files? changed/)).toContain(accent)
    await ui.unmount()
  })

test('a click lands on the row under the pointer at the app\'s line height, and at most one row off at its other text sizes', () => {
  const click = (row: number, part: number, count: number, line: number) => rowAt(((row + part) * 24) / line, count, Math.floor((count * 24) / line))
  const missed: string[] = []
  for (let count = 1; count <= 200; count++)
    for (let row = 0; row < count; row++) {
      if ([0.01, 0.5, 0.99].some(part => click(row, part, count, 20) !== row)) missed.push(`row ${row} of ${count}`)
      for (const line of [17, 19, 22]) if (Math.abs(click(row, 0.5, count, line) - row) > 1) missed.push(`row ${row} of ${count} at ${line}px`)
    }
  expect(missed).toEqual([])
  expect(rowAt(3, 10, 0)).toBe(3)
  expect(rowAt(99, 10, 12)).toBe(9)
})

test('the click zone shares its longest common folder, and copes with rows that carry no path', () => {
  expect(hitProps(['/a/b/x', '/a/b/c/y', '/a/b'])).toEqual({ base: '/a/', ids: ['b/x', 'b/c/y', 'b'] })
  expect(hitProps(['/a/x', ''])).toEqual({ base: '', ids: ['/a/x', ''] })
  expect(hitProps(['', '/a/x'])).toEqual({ base: '', ids: ['', '/a/x'] })
  expect(hitProps(['C:/k/x', 'C:/k/y'])).toEqual({ base: 'C:/k/', ids: ['x', 'y'] })
})

test('the spark stays on a file for over a second before it moves, and the last three files keep their places', () => {
  douse()
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(n => `${root}/${n}.ts`) as [string, string, string, string]
  ignite({ [a]: 'orange' }, T0)
  expect(focusAt(root, T0)?.id).toBe(a)
  ignite({ [b]: 'orange' }, T0 + 300)
  expect(focusAt(root, T0 + 300)?.id).toBe(a)
  expect(focusAt(root, T0 + 1_300)?.id).toBe(b)
  ignite({ [c]: 'orange' }, T0 + 2_000)
  ignite({ [a]: 'orange' }, T0 + 3_000)
  expect(heat.trail.map(t => t.id)).toEqual([a, b, c])
  ignite({ [d]: 'orange' }, T0 + 4_000)
  expect(heat.trail.map(t => t.id)).toEqual([a, d, c])
  douse()
})

test('the pour runs three beats and stops by itself, and every beat lands when the name lights', () => {
  const stops = [{ row: 0, depth: 0, dir: true }, { row: 3, depth: 1, dir: false }]
  for (const g of GLOWS) for (const mode of ['pour', 'flow', 'ebb'] as const) for (const isFull of [true, false]) {
    const { source } = pourSvg(g, stops, T0, mode, isFull)
    expect(source).not.toContain('infinite')
    expect(source).not.toMatch(/undefined|NaN/)
    expect(source).toContain('prefers-reduced-motion')
    expect(source.includes(`<g id="n${T0}" class="once">`)).toBe(mode === 'ebb')
  }
  expect(pourSvg(GLOWS[0]!, stops, T0, 'flow', false).source).toContain('2400ms linear 3 both')
  expect(pourSvg(GLOWS[0]!, stops, T0, 'flow', false).source).toContain('30%{stroke-dashoffset:-100;opacity:1}')
  expect(pourSvg(GLOWS[0]!, [], T0, 'flow', false)).toEqual({ source: '', width: 0 })
})

test('a drained file stays dry until it is written again, and a running pour is never restarted', () => {
  douse()
  heat.isBusy = true
  heat.busyAt = T0
  ignite({ [file]: 'orange' }, T0)
  const first = focusAt(root, T0 + 100)
  expect(first).toMatchObject({ mode: 'flow', isFull: false })
  expect(focusAt(root, T0 + 5_000)).toBe(first)
  heat.isBusy = false
  expect(focusAt(root, T0 + 5_100)?.mode).toBe('ebb')
  expect(focusAt(root, T0 + 5_500)?.ebbAt).toBe(T0 + 5_100)
  expect(focusAt(root, T0 + 5_950)).toBe(null)
  heat.isBusy = true
  heat.busyAt = T0 + 5_960
  expect(focusAt(root, T0 + 5_970)).toBe(null)
  ignite({ [file]: 'orange' }, T0 + 7_000)
  expect(focusAt(root, T0 + 7_000)).toMatchObject({ mode: 'flow', isFull: false })
  ignite({ [file]: 'orange' }, T0 + 8_000)
  expect(focusAt(root, T0 + 8_000)).toMatchObject({ mode: 'flow', isFull: true })
  douse()
  ignite({ [file]: 'orange' }, T0)
  const loose = focusAt(root, T0)
  heat.isBusy = true
  heat.busyAt = T0 + 1_000
  expect(focusAt(root, T0 + 1_000)).toBe(loose)
  douse()
})

test('turning the glow off forgets the pour, so turning it on again drains nothing', () => {
  douse()
  heat.isBusy = true
  heat.busyAt = T0
  ignite({ [file]: 'orange' }, T0)
  focusAt(root, T0)
  fusesOf(root, [], T0 + 1_000, false)
  heat.isBusy = false
  expect(fusesOf(root, [], T0 + 60_000, true).spark).toBe(null)
  expect(heat.focus).toBe(null)
  douse()
})

test('desktop: liquid pours to the edited file, keeps one drawing while it runs, stays full for the next edit, and drains when the turn ends', { timeoutMs: 20_000, options: { follow: 'on' } }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  const ui = await mountPane($, clock, root, 'desktop')
  const pour = async () => drawn(drawings(await ui.drawn()), /editing here/) ?? ''
  const edit = async (ms: number) => {
    await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
    await clock.advance(ms)
    await clock.settle()
  }
  await $.turn.start({ turnId: 't1', text: '' })
  await edit(200)
  const first = await pour()
  expect(first).toContain('@keyframes fill')
  await clock.advance(40_000)
  await clock.settle()
  expect(await pour()).toBe(first)
  await edit(200)
  const second = await pour()
  expect(second).toContain('@keyframes fall')
  expect(second).not.toContain('@keyframes fill')
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 0, isAborted: false, reason: 'answer' })
  await clock.settle()
  expect(await pour()).toContain('@keyframes ebb')
  await clock.advance(700_000)
  await clock.settle()
  expect(await pour()).toBe('')
  await ui.unmount()
})

test('desktop: edits in a closed folder leave every row where it was and light the folder', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  const rows = async () => JSON.stringify(await ui.drawn()).match(/"key":"row:[^"]+"/g)
  const before = await rows()
  await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Read', file_path: `${root}/src/c.ts` })
  await clock.settle()
  expect(await rows()).toEqual(before)
  expect(before).toEqual([`"key":"row:${root}/src"`, `"key":"row:${root}/b.md"`])
  expect(JSON.stringify(await ui.drawn())).toContain(`"key":"trail:${file}"`)
  await ui.post({ press: file }, { in: 'hit:trail' })
  await clock.settle()
  expect(await rows()).toContain(`"key":"row:${file}"`)
  await ui.unmount()
})

test('desktop: an edit reads git once and scans no folder it already dated', { timeoutMs: 20_000, options: { follow: 'on', column: 'date' } }, async ($, on) => {
  douse()
  const ran: Ran = []
  const clock = world(on, WORLD(), ran)
  const ui = await mountPane($, clock, root, 'desktop')
  const edit = async (path: string) => {
    await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b' })
    await clock.advance(300)
    await clock.settle()
  }
  await edit(file)
  const from = ran.length
  await edit(file)
  await edit(`${root}/src/c.ts`)
  const kinds = ran.slice(from).map(a => (a[0] === 'git' ? a.find(x => ['status', 'diff', 'rev-parse'].includes(x)) : a[0]))
  expect(kinds).toEqual(['status', 'diff', 'status', 'diff'])
  await ui.unmount()
})

test('desktop: a click on a fixed row whose file is gone drops the row and leaves the cursor alone', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const ran: Ran = []
  const lost = `${root}/src/lost.ts`
  const clock = world(on, WORLD(), ran)
  const ui = await mountPane($, clock, root, 'desktop')
  await $.tool.call({ tool: 'Edit', file_path: lost, old_string: 'a', new_string: 'b' })
  await clock.settle()
  await ui.post({ press: lost }, { in: 'hit:trail' })
  await clock.settle()
  expect(JSON.stringify(await ui.drawn())).not.toContain('"key":"trail"')
  expect(JSON.stringify(await ui.drawn())).not.toContain(`"key":"sel:${lost}"`)
  expect(ran.some(a => a[0] === 'toast' && (a[1] ?? '').endsWith('src/lost.ts is gone'))).toBe(true)
  await ui.unmount()
})

test('desktop: a pane narrower than a drawing crops it at the edge and never shrinks it off its rows', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
  await clock.settle()
  const wide = drawings(await ui.drawn()).filter(d => d.source.includes('viewBox') && Number(/width="(\d+)"/.exec(d.source)?.[1]) > 100)
  expect(wide.length).toBeGreaterThan(3)
  for (const d of wide) expect(d.source).toContain('preserveAspectRatio="xMinYMin slice"')
  await ui.unmount()
})

const g = glowOf('violet')
const PET = { level: { from: 12, to: 12, at: 0 }, wroteAt: 0, commitAt: 0, gladAt: 0, now: T0 }
const TAIL = { added: 9, removed: 1, metric: '', metricInk: '', label: '', labelInk: '', share: 1, level: 0, isBanned: false }
const EFFECTS: [string, (at: number) => string][] = [
  ['liquid rising', at => petSvg(g, { ...PET, level: { from: 2, to: 12, at } })],
  ['liquid stirring', at => petSvg(g, { ...PET, wroteAt: at })],
  ['commit ring', at => petSvg(g, { ...PET, commitAt: at })],
  ['happy hop', at => petSvg(g, { ...PET, gladAt: at })],
  ['pill glint', at => comboSvg(g, 10, at, at, T0).source],
  ['rolling digits', at => tallySvg(g, { from: 9, to: 120, at }, 3, false, T0).source],
  ['meter cells', at => tailSvg(g, [{ ...TAIL, meter: { from: 1, to: 5, at } }], true, T0).source],
  ['commit sweep', at => lineSvg(g, at, T0)],
  ['trail check', at => trailSvg(g, [{ level: 1, kind: 'commit' }], 1, 24, at, T0)],
]

for (const [name, draw] of EFFECTS)
  test(`effect: ${name} moves once, stops for reduced motion, and draws nothing extra a moment later`, () => {
    const live = draw(T0)
    expect(live).toContain('animation:')
    expect(live).toContain('prefers-reduced-motion:reduce')
    expect(live).not.toContain('infinite')
    expect(draw(T0 - 2_000)).not.toContain('animation:')
    expect(draw(T0 - 2_000)).not.toContain('class="once')
  })

test('a chain makes the creature happy only as it crosses 10, 25, 50 or 100, and a commit always does', () => {
  douse()
  ignite({ [file]: 'orange' }, T0, 9)
  expect([heat.milestoneAt, heat.gladAt]).toEqual([0, 0])
  ignite({ [file]: 'orange' }, T0 + 1_000, 3)
  ignite({ [file]: 'orange' }, T0 + 2_000)
  expect([heat.milestoneAt, heat.gladAt]).toEqual([T0 + 1_000, T0 + 1_000])
  ignite({ [BRANCH_ROW]: 'green' }, T0 + 3_000)
  expect([heat.milestoneAt, heat.gladAt]).toEqual([T0 + 1_000, T0 + 3_000])
  douse()
})

test('the creature fills with heat, always shows a little once anything is warm, and a redraw never restarts its moves', () => {
  expect([0, 0.01, 0.5, 1].map(levelOf)).toEqual([0, 2, 12, 24])
  const busy = { ...PET, level: { from: 2, to: 12, at: T0 }, wroteAt: T0, commitAt: T0, gladAt: T0 }
  expect(petSvg(g, { ...busy, now: T0 + 900 })).toBe(petSvg(g, busy))
  const smiles = (ms: number) => petSvg(g, { ...PET, gladAt: T0, now: T0 + ms }).includes('stroke-width="2.3"')
  expect([smiles(0), smiles(GLAD_MS - 1), smiles(GLAD_MS)]).toEqual([true, true, false])
})

test('a rolled value starts still, moves from the last one, and holds until it changes again', () => {
  douse()
  expect(rolled('x', 4, T0)).toEqual({ from: 4, to: 4, at: 0 })
  expect(rolled('x', 7, T0 + 1)).toEqual({ from: 4, to: 7, at: T0 + 1 })
  expect(rolled('x', 7, T0 + 2)).toEqual({ from: 4, to: 7, at: T0 + 1 })
  douse()
  expect(rolled('x', 9, T0 + 3).at).toBe(0)
})

test('the change meter shows both colours whenever lines were added and removed', () => {
  expect([cellsOf(0, 0, 1), cellsOf(500, 1, 1), cellsOf(1, 500, 1), cellsOf(3, 0, 0.1), cellsOf(0, 3, 0.1), cellsOf(1, 1, 0.01)])
    .toEqual([{ lit: 0, adds: 0 }, { lit: 5, adds: 4 }, { lit: 5, adds: 1 }, { lit: 1, adds: 1 }, { lit: 1, adds: 0 }, { lit: 2, adds: 1 }])
})

test('a folder keeps the heat of a write inside it, however fresh a read next to it is', () => {
  douse()
  ignite({ [`${root}/src/c.ts`]: 'purple' }, T0)
  expect(warmest(`${root}/src`, true, T0)).toEqual({ level: 1, kind: 'read' })
  ignite({ [file]: 'orange' }, T0 - 60_000)
  expect(warmest(`${root}/src`, true, T0)).toEqual({ level: 2, kind: 'write' })
  ignite({ [BRANCH_ROW]: 'green' }, T0 + 100)
  expect(warmest(file, false, T0 + 100).kind).toBe('commit')
  expect(warmest(`${root}/b.md`, false, T0)).toEqual({ level: COLD, kind: 'write' })
  douse()
})

test('a band starts at full strength however deep the file sits', () => {
  const at = (depth: number) => treeSvg(g, 600, [{ depth, chevron: null, icon: 'file', ink: g.mute, chevronInk: g.mute, isDim: false }], [{ stops: [{ row: 0, depth, dir: false }], level: 0, kind: 'write' }])
  for (const depth of [0, 5, 18]) expect(at(depth)).toMatch(/<rect x="[0-9]+" y="1" width="230"/)
  expect(at(5)).not.toMatch(/id="(band|rim)" gradientUnits/)
})

test('reads, writes and commits each draw their branch in their own colour, and guides run to the last row', () => {
  const rows = [0, 0, 0].map(() => ({ depth: 0, chevron: 'closed' as const, icon: 'folder' as const, ink: g.mute, chevronInk: g.mute, isDim: false }))
  const stops = [{ row: 2, depth: 0, dir: true }]
  const branch = (kind: 'read' | 'write' | 'commit') => treeSvg(g, 300, rows, [{ stops, level: 1, kind }])
  expect([branch('read').includes(heatInk(g, 1, 'read')), branch('commit').includes(g.commit), branch('write').includes('url(#band)')]).toEqual([true, true, true])
  expect(branch('read')).not.toContain('url(#band)')
  expect(branch('write')).toContain('<mask id="holes" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="72">')
})

test('file icons carry a colour for their type, and plain files stay quiet', () => {
  for (const glow of GLOWS) {
    const inks = (['file-code', 'file-json', 'file-terminal', 'file-image', 'file-package', 'file-data'] as const).map(i => typeInk(glow, i))
    expect(new Set(inks).size).toBe(6)
    expect(typeInk(glow, 'file')).toBe(glow.mute)
  }
})

test('desktop: outside git the last files sit in the header, and the search field keeps its text above its background', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, { ...WORLD(), tops: {} }, [])
  const ui = await mountPane($, clock, root, 'desktop')
  expect(await texts(ui)).toContain('no edits yet')
  await $.tool.call({ tool: 'Edit', file_path: file, old_string: 'a', new_string: 'b' })
  await clock.settle()
  const tree = JSON.stringify(await ui.drawn())
  expect(tree.indexOf('"key":"trail"')).toBeGreaterThan(tree.indexOf('"key":"pet"'))
  expect(tree).not.toContain('"key":"trail-bar"')
  expect(tree).not.toContain('no edits yet')
  const search = tree.slice(tree.indexOf('"key":"search-bar"'), tree.indexOf('"key":"search-icon-box"'))
  expect(search.lastIndexOf('"position":"relative"')).toBeGreaterThan(search.lastIndexOf('"position":"absolute"'))
  await ui.unmount()
})

test('desktop: the drawing of the creature carries no count, so a new count never replays its moves, and a hovered button explains itself by the search text', { timeoutMs: 20_000 }, async ($, on) => {
  douse()
  const clock = world(on, WORLD(), [])
  const ui = await mountPane($, clock, root, 'desktop')
  expect(drawn(drawings(await ui.drawn()), /files? changed/)).not.toContain('<text')
  expect(drawings(await ui.drawn()).some(d => d.alt === '12 lines added, 3 removed')).toBe(true)
  await ui.post({ over: true }, { in: 'button-refresh' })
  await clock.settle()
  const tree = JSON.stringify(await ui.drawn())
  expect(tree.indexOf('reload tree and git')).toBeGreaterThan(tree.indexOf('"key":"search-bar"'))
  expect(tree.indexOf('reload tree and git')).toBeLessThan(tree.indexOf('"key":"tree"'))
  await ui.unmount()
})
