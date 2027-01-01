import { BEAT_MS } from './light'
import { CHEVRON_PX, DESK, DESK_GIT, GUT_PX, ICON_PX, ICONS, type IconName, ROW_PX, STEP_PX } from './svg'

export type Glow = { name: string; ink: string; edge: string; off: string; accent: string; head: string; deep: string; read: string; add: string; del: string; commit: string; warn: string; text: string; mute: string }

export const GLOWS: readonly Glow[] = [
  { name: 'ember', ink: '#000000', edge: '#232327', off: '#26262a', accent: '#ff2e2e', head: '#ff6a5c', deep: '#6b1a1a', read: '#8fb0c8', add: '#bbea7a', del: '#e885bf', commit: '#69e4e4', warn: '#ffaa46', text: '#f2f2f2', mute: '#77777d' },
  { name: 'ice', ink: '#000000', edge: '#1e2633', off: '#1f2734', accent: '#3da9ff', head: '#9ad8ff', deep: '#16405f', read: '#c2ad96', add: '#bbea7a', del: '#f2798f', commit: '#76ebc5', warn: '#ffaa46', text: '#eef5ff', mute: '#6f7c8f' },
  { name: 'mint', ink: '#000000', edge: '#1d2a24', off: '#1e2a25', accent: '#22d17c', head: '#93f2c4', deep: '#105234', read: '#8fb0c8', add: '#ece36d', del: '#f2798f', commit: '#78dbf6', warn: '#ffaa46', text: '#effbf5', mute: '#6e8279' },
  { name: 'gold', ink: '#000000', edge: '#2b2619', off: '#2a251a', accent: '#ffb21f', head: '#ffdd92', deep: '#614309', read: '#8fb0c8', add: '#6ce5b5', del: '#f2798f', commit: '#c8aefa', warn: '#ff8051', text: '#fff8ea', mute: '#857c68' },
  { name: 'violet', ink: '#000000', edge: '#262036', off: '#262036', accent: '#a273ff', head: '#d3bdff', deep: '#3d2775', read: '#c2ad96', add: '#bbea7a', del: '#f2798f', commit: '#69e4e4', warn: '#ffaa46', text: '#f5f0ff', mute: '#7d768f' },
  { name: 'mono', ink: '#000000', edge: '#2a2a2e', off: '#26262a', accent: '#d9d9de', head: '#ffffff', deep: '#4a4a50', read: '#c2ad96', add: '#bbea7a', del: '#f2798f', commit: '#82baff', warn: '#ffaa46', text: '#f2f2f2', mute: '#77777d' },
]

export const glowOf = (name: unknown): Glow => GLOWS.find(g => g.name === name) ?? (GLOWS[0] as Glow)

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

export function mix(a: string, b: string, by: number): string {
  const to = channels(b)
  return `#${channels(a).map((v, i) => Math.round(v + ((to[i] ?? 0) - v) * by).toString(16).padStart(2, '0')).join('')}`
}

export const soft = (g: Glow) => mix(g.text, g.mute, 0.3)

export function paint(g: Glow): void {
  Object.assign(DESK, { accent: g.accent, bright: g.head, text: g.text, soft: soft(g), muted: g.mute, ink: g.ink, urgent: g.warn, jump: g.text, addBg: `${g.add}1f`, delBg: `${g.del}1f` })
  Object.assign(DESK_GIT, { A: g.add, '?': g.add, D: g.del, M: soft(g), T: soft(g), R: soft(g), C: soft(g) })
}

export type Kind = 'write' | 'read' | 'commit'

const COOL = [0, 0, 0.12, 0.24]

export function heatInk(g: Glow, level: number, kind: Kind = 'write'): string {
  if (level > 3) return soft(g)
  const tone = kind === 'write' ? (level ? g.head : '#ffffff') : g[kind]
  return mix(tone, g.ink, COOL[level] ?? 0)
}

const HUES: Partial<Record<IconName, string>> = {
  'file-code': '#6aa5ec',
  'file-json': '#d8ac55',
  'file-config': '#d8ac55',
  'file-terminal': '#79c08a',
  'file-data': '#5cbdb4',
  'file-image': '#c78be0',
  'file-video': '#c78be0',
  'file-audio': '#c78be0',
  'file-package': '#d98f61',
  'file-archive': '#d98f61',
  'file-git': '#e07a5f',
}

function hueOf(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex)
  return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI
}

const hueGap = (a: string, b: string) => Math.abs(((hueOf(a) - hueOf(b) + 540) % 360) - 180)

export const typeInk = (g: Glow, icon: IconName): string => {
  const hue = HUES[icon]
  return hue ? mix(hue, g.mute, g.name !== 'mono' && hueGap(hue, g.accent) < 25 ? 0.6 : 0.25) : g.mute
}

export const litInk = (g: Glow): string => mix(mix(g.head, g.accent, 0.35), g.mute, g.name === 'mono' ? 0.2 : 0)

export const echoInk = (g: Glow, level: number): string => (g.name === 'mono' ? mix(g.head, g.mute, 0.42) : heatInk(g, level, 'write'))

export const emberInk = (g: Glow): string => mix(g.text, g.head, 0.35)

export const haloInk = (g: Glow, level: number, isNear = false): string | null => [g.accent, isNear ? mix(g.accent, g.head, 0.5) : g.accent][level] ?? null

const fade = (g: Glow, tone: string, level: number): string => mix(tone, g.mute, [0, 0, 0.25][level] ?? 0.5)

const NS = 'http://www.w3.org/2000/svg'
const MONO = `ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, monospace`
const BURST_LIVE_MS = 1_100
const WINDOW_ROWS = 16

const n1 = (v: number) => +v.toFixed(1)
const n2 = (v: number) => +v.toFixed(2)
const isLive = (at: number, now: number) => at > 0 && now - at < BURST_LIVE_MS
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const CALM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}.once{opacity:0}}'

const svg = (w: number, h: number, defs: string, css: string, body: string) =>
  `<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMinYMin slice">${defs || css ? `<defs>${defs}${css ? `<style>${css}${CALM}</style>` : ''}</defs>` : ''}${body}</svg>`

const BAND_END = 280
const BAND_PX = 230
const bandDefs = (g: Glow) => `<linearGradient id="band"><stop offset="0" stop-color="${g.accent}" stop-opacity=".42"/><stop offset=".45" stop-color="${g.accent}" stop-opacity=".12"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></linearGradient><linearGradient id="rim" x2=".6"><stop offset="0" stop-color="${g.head}" stop-opacity=".5"/><stop offset="1" stop-color="${g.head}" stop-opacity="0"/></linearGradient>`
const band = (x: number, row: number, level: number) => (level <= 2 ? `<g opacity="${[1, 0.55, 0.25][level]}"><rect x="${x}" y="${row * ROW_PX + 1}" width="${BAND_PX}" height="${ROW_PX - 2}" rx="5" fill="url(#band)"/>${level ? '' : `<rect x="${x + 0.5}" y="${row * ROW_PX + 1.5}" width="${BAND_PX - 1}" height="${ROW_PX - 3}" rx="4.5" fill="none" stroke="url(#rim)"/>`}</g>` : '')

export const laneX = (depth: number) => GUT_PX + depth * STEP_PX + STEP_PX / 2
const rowY = (row: number) => row * ROW_PX + ROW_PX / 2

export type Stop = { row: number; depth: number; dir: boolean }

function trail(stops: readonly Stop[], shift: number): string {
  const first = stops[0]
  if (!first) return ''
  let x = laneX(first.depth - 1)
  let d = `M${x} ${shift ? 0 : 2}`
  for (const [i, s] of stops.entries()) {
    const y = rowY(s.row) - shift
    const to = i < stops.length - 1 ? laneX(s.depth) : laneX(s.depth) + (s.dir ? -8 : 5)
    d += `V${Math.max(0, y - 7)}Q${x} ${y} ${x + 7} ${y}H${to}`
    x = to
  }
  return d
}

export function lanes(rows: readonly { depth: number }[]): string {
  let d = ''
  const open = new Map<number, { from: number; to: number }>()
  const shut = (least: number) => {
    for (const [depth, { from, to }] of open) if (depth >= least) {
      if (to > from) d += `M${laneX(depth) + 0.5} ${from}V${to}`
      open.delete(depth)
    }
  }
  for (const [i, r] of rows.entries()) {
    const y = rowY(i)
    shut(r.depth)
    open.set(r.depth - 1, { from: open.get(r.depth - 1)?.from ?? 0, to: y - 6 })
    open.set(r.depth, { from: y + 9, to: 0 })
    const x = laneX(r.depth - 1) + 0.5
    d += `M${x} ${y - 6}Q${x} ${y} ${x + 6} ${y}`
  }
  shut(-Infinity)
  return d
}

export type Node = { depth: number; chevron: 'open' | 'closed' | null; icon: IconName; ink: string; chevronInk: string; isDim: boolean }

export type Wire = { stops: readonly Stop[]; level: number; kind: Kind; isPoured?: boolean }

export function treeSvg(g: Glow, width: number, rows: readonly Node[], wires: readonly Wire[]): string {
  const h = Math.max(1, rows.length * ROW_PX)
  const order = [...wires].sort((a, b) => Number(b.kind === 'read') - Number(a.kind === 'read') || b.level - a.level)
  const bands = order.map(w => {
    const last = w.stops[w.stops.length - 1]
    return last && w.kind === 'write' && !w.isPoured ? band(laneX(last.depth) + 6, last.row, w.level) : ''
  }).join('')
  const warm = order.map(w => {
    const d = trail(w.stops, 0)
    if (w.kind === 'read') return `<path d="${d}" stroke="${heatInk(g, w.level, 'read')}" stroke-dasharray="1 3.5" opacity="${[1, 0.9, 0.7, 0.5][w.level]}"/>`
    if (w.kind === 'commit') return `<path d="${d}" stroke="${g.commit}" stroke-width="1.25" opacity="${[1, 1, 0.6, 0.3][w.level]}"/>`
    if (w.isPoured) return `<path d="${d}" stroke="${g.deep}" stroke-width="1.25"/>`
    const color = [g.head, g.accent, mix(g.accent, g.deep, 0.5), g.deep][w.level] ?? g.deep
    const bloom = w.level < 3 ? `<path d="${d}" stroke="${g.accent}" stroke-width="4" opacity="${[0.32, 0.2, 0.08][w.level]}"/>` : ''
    return `${bloom}<path d="${d}" stroke="${color}" stroke-width="1.25"/>`
  }).join('')
  const used = new Set<IconName>()
  const put = (name: IconName, x: number, y: number, ink: string, rest: string, more = '') => {
    used.add(name)
    return `<use href="#${name}" x="${x}" y="${y}"${ink === rest ? '' : ` stroke="${ink}"`}${more}/>`
  }
  let knots = ''
  let chevrons = ''
  let icons = ''
  for (const [i, r] of rows.entries()) {
    const x = GUT_PX + r.depth * STEP_PX
    const y = i * ROW_PX
    if (r.chevron) {
      knots += `M${x + 1} ${y + 12}a7 7 0 1 0 14 0a7 7 0 1 0-14 0`
      chevrons += put(r.chevron === 'open' ? 'chevron-down' : 'chevron-right', x + (STEP_PX - CHEVRON_PX) / 2, y + (ROW_PX - CHEVRON_PX) / 2, r.chevronInk, g.mute)
    }
    icons += put(r.icon, x + STEP_PX + 1, y + (ROW_PX - ICON_PX) / 2, r.ink, g.mute, r.isDim ? ' opacity=".6"' : '')
  }
  const shapes = [...used].map(name => {
    const isChevron = name.startsWith('chevron')
    return `<g id="${name}" transform="scale(${((isChevron ? CHEVRON_PX : ICON_PX) / 24).toFixed(4)})" stroke-width="${isChevron ? 3.2 : 2}"><path d="${ICONS[name]}"/></g>`
  }).join('')
  return svg(width, h, (bands ? bandDefs(g) : '') + (knots ? `<mask id="holes" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${h}"><rect width="${width}" height="${h}" fill="#fff"/><path d="${knots}" fill="#000"/></mask>` : '') + shapes, '', `${bands}<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g${knots ? ' mask="url(#holes)"' : ''}><path d="${lanes(rows)}" stroke="${mix(g.edge, g.mute, 0.12)}"/>${warm}</g><g stroke="${g.mute}">${chevrons}${icons}</g></g>`)
}

const CHAR_PX = 6.7
const SEGS = 5
const CELL_PX = 5
const METER_PX = SEGS * CELL_PX - 1
const GIT_SLOTS = [42, 35, 36, 49, 16] as const

export type Roll = { from: number; to: number; at: number }

export type Tail = { added: number; removed: number; metric: string; metricInk: string; label: string; labelInk: string; share: number; level: number; isBanned: boolean; meter?: Roll }

export function cellsOf(added: number, removed: number, share: number): { lit: number; adds: number } {
  const total = added + removed
  if (!total || !share) return { lit: 0, adds: 0 }
  const lit = Math.max(added && removed ? 2 : 1, Math.round(Math.min(1, share) * SEGS))
  const adds = Math.round((lit * added) / total)
  return { lit, adds: Math.max(added ? 1 : 0, Math.min(removed ? lit - 1 : lit, adds)) }
}

export function tailSvg(g: Glow, rows: readonly Tail[], isGit: boolean, now: number): { source: string; width: number } {
  const wide = (pick: (r: Tail) => string) => {
    const most = rows.reduce((n, r) => Math.max(n, [...pick(r)].length), 0)
    return most ? Math.ceil(most * CHAR_PX) + 8 : 0
  }
  const plus = (r: Tail) => (r.added ? `+${r.added}` : '')
  const minus = (r: Tail) => (r.removed ? `−${r.removed}` : '')
  const auto = [wide(plus), wide(minus), rows.some(r => r.share > 0) ? METER_PX + 12 : 0, wide(r => r.metric), Math.max(16, wide(r => r.label))]
  const slots = isGit ? auto.map((w, i) => Math.max(w, GIT_SLOTS[i] ?? 0)) : auto
  const right = slots.map((_, i) => slots.slice(0, i + 1).reduce((sum, n) => sum + n, 0))
  const width = (right[4] ?? 0) + 8
  const column = (i: number, rest: string, pick: (r: Tail) => [string, string]) => {
    const body = rows.map((r, k) => {
      const [text, ink] = pick(r)
      return text ? `<text y="${k * ROW_PX + 16}"${ink === rest ? '' : ` fill="${ink}"`}>${escape(text)}</text>` : ''
    }).join('')
    return body ? `<g transform="translate(${right[i]})" fill="${rest}">${body}</g>` : ''
  }
  const from = (right[2] ?? 0) - METER_PX
  const cells = (row: number, a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => `M${from + (a + i) * CELL_PX} ${row * ROW_PX + 10}h4v4h-4z`).join('')
  const fills = new Map<string, string>()
  const fill = (ink: string, d: string) => void (d && fills.set(ink, (fills.get(ink) ?? '') + d))
  let rising = ''
  for (const [k, r] of rows.entries()) {
    if (!r.share) continue
    const { lit, adds } = cellsOf(r.added, r.removed, r.share)
    const rise = r.meter && r.meter.to === lit && lit > r.meter.from && isLive(r.meter.at, now) ? r.meter.from : lit
    fill(fade(g, g.add, r.level), cells(k, 0, Math.min(adds, rise)))
    fill(fade(g, g.del, r.level), cells(k, adds, rise))
    fill(g.off, cells(k, rise, SEGS))
    for (let i = rise; i < lit; i++) rising += `<path class="c${i - rise}" fill="${i < adds ? g.add : g.del}" d="${cells(k, i, i + 1)}"/>`
    if (rise < lit) rising += `<path class="once peak" fill="#ffffff" d="${cells(k, lit - 1, lit)}"/>`
  }
  const bans = rows.map((r, k) => (r.isBanned ? `<use href="#ban" x="${(right[4] ?? 0) - 10}" y="${k * ROW_PX + 7}"/>` : '')).join('')
  const h = Math.max(1, rows.length * ROW_PX)
  const css = rising ? `.peak{animation:peak 700ms linear both}@keyframes peak{0%,28%{opacity:0}30%,60%{opacity:1}100%{opacity:0}}${Array.from({ length: SEGS }, (_, i) => `.c${i}{animation:cell 90ms ${i * 45}ms both}`).join('')}@keyframes cell{from{opacity:0}}` : ''
  const defs = bans ? `<g id="ban" transform="scale(.4167)" stroke-width="2"><path d="${ICONS.ban}"/></g>` : ''
  return { width, source: svg(width, h, defs, css, `<g font-family="${MONO}" font-size="11" text-anchor="end">${column(0, g.add, r => [plus(r), fade(g, g.add, r.level)])}${column(1, g.del, r => [minus(r), fade(g, g.del, r.level)])}${column(3, g.mute, r => [r.metric, r.metricInk])}${column(4, g.mute, r => [r.label, r.labelInk])}</g>${[...fills].map(([ink, d]) => `<path fill="${ink}" d="${d}"/>`).join('')}${rising}${bans ? `<g fill="none" stroke="${g.mute}">${bans}</g>` : ''}`) }
}

export function trailSvg(g: Glow, rows: readonly { level: number; kind: Kind }[], slots: number, x: number, commitAt: number, now: number): string {
  const y = (i: number) => i * ROW_PX + ROW_PX / 2
  const marks = rows.map((r, i) => {
    if (r.kind === 'commit' && r.level < 4) return `<circle cx="${x}" cy="${y(i)}" r="6" fill="${g.ink}"/><path class="tick" d="M${x - 3.2} ${y(i) + 0.2}l2.2 2.2 4.2-4.6" pathLength="1" fill="none" stroke="${g.commit}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    const color = r.level === 0 ? '#ffffff' : r.level === 1 ? g.head : r.level === 2 ? g.accent : mix(g.accent, g.deep, 0.5)
    return `${band(x, i, r.level)}${r.level < 2 ? `<circle cx="${x}" cy="${y(i)}" r="5.5" fill="${g.accent}" opacity="${r.level ? 0.22 : 0.4}"/>` : ''}<circle cx="${x}" cy="${y(i)}" r="${r.level ? 2.25 : 2.75}" fill="${color}"/>`
  }).join('')
  const h = slots * ROW_PX
  const css = isLive(commitAt, now) ? '.tick{stroke-dasharray:1;animation:tick 420ms 120ms cubic-bezier(.2,.7,.3,1) both}@keyframes tick{from{stroke-dashoffset:1;opacity:0}}' : ''
  return svg(BAND_END + x, h, bandDefs(g), css, `${rows.length > 1 ? `<path d="M${x} ${y(0)}V${y(rows.length - 1)}" stroke="${g.deep}"/>` : ''}${marks}`)
}

export function sparkTop(stops: readonly Stop[]): number {
  const last = stops[stops.length - 1]
  return last ? Math.max(0, last.row - WINDOW_ROWS) : 0
}

export type Flow = 'pour' | 'flow' | 'ebb'

export const POUR_MS = 720
export const EBB_MS = 800
const BEATS = 3
const LAND = (POUR_MS / BEAT_MS) * 100
const FALL = 'cubic-bezier(.5,.04,.72,.62)'
const SPLASH = [[-15, -9, 1.5], [-6, -15, 1.1], [7, -13, 1.6], [18, -8, 1.1]] as const

export function pourSvg(g: Glow, stops: readonly Stop[], at: number, mode: Flow, isFull: boolean): { source: string; width: number } {
  const last = stops[stops.length - 1]
  if (!last) return { source: '', width: 0 }
  const top = sparkTop(stops)
  const shift = top * ROW_PX
  const h = (last.row - top + 2) * ROW_PX
  const y = rowY(last.row) - shift
  const x = laneX(last.depth) + (last.dir ? -8 : 5)
  const width = x + 250
  const near = x + 30
  const start = laneX(last.depth) + 6
  const seen = stops.filter(s => s.row >= top)
  const d = trail(seen, shift)
  const joints = seen.filter(s => s.dir && s !== last).map(s => `M${laneX(s.depth) - 7} ${rowY(s.row) - shift}a7 7 0 1 0 14 0a7 7 0 1 0-14 0`).join('')
  const beat = mode === 'flow' ? `${BEAT_MS}ms linear ${BEATS} both` : `${BEAT_MS}ms linear both`
  const tube = (cls: string, w: number, color: string, more = '') => `<path class="${cls}" d="${d}" pathLength="100" stroke="${color}" stroke-width="${w}" ${more}/>`
  const whole = 'stroke-dasharray="100 200"'
  const bead = (cls: string, w: number, color: string) => tube(`once ${cls}`, w, color, 'stroke-dasharray=".01 300"')
  const defs = [
    bandDefs(g),
    `<filter id="goo" filterUnits="userSpaceOnUse" x="0" y="0" width="${near}" height="${h}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.5" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 -3" result="body"/><feGaussianBlur in="body" stdDeviation=".9" result="bump"/><feSpecularLighting in="bump" surfaceScale="2.6" specularConstant="1.1" specularExponent="16" lighting-color="${mix(g.head, '#ffffff', 0.55)}" result="shine"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting><feComposite in="shine" in2="body" operator="in" result="gloss"/><feMerge><feMergeNode in="body"/><feMergeNode in="gloss"/></feMerge></filter>`,
    `<linearGradient id="fluid" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x}" y2="${y}"><stop offset="0" stop-color="${mix(g.accent, g.deep, 0.75)}"/><stop offset=".6" stop-color="${g.accent}"/><stop offset="1" stop-color="${mix(g.accent, g.head, 0.45)}"/></linearGradient>`,
    `<filter id="far" filterUnits="userSpaceOnUse" x="0" y="0" width="${near}" height="${h}"><feGaussianBlur stdDeviation="4"/></filter>`,
    `<linearGradient id="pool" gradientUnits="userSpaceOnUse" x1="${start}" x2="${start + 220}"><stop offset="0" stop-color="${g.accent}" stop-opacity=".5"/><stop offset=".3" stop-color="${g.accent}" stop-opacity=".42"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></linearGradient>`,
    `<clipPath id="row"><rect x="${start}" y="${y - ROW_PX / 2 + 1}" width="240" height="${ROW_PX - 2}" rx="5"/></clipPath>`,
    joints ? `<mask id="joints" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${h}"><rect width="${width}" height="${h}" fill="#fff"/><path d="${joints}" fill="#000"/></mask>` : '',
  ].join('')
  const fill = mode === 'ebb'
    ? `.fill{animation:ebb ${EBB_MS}ms cubic-bezier(.5,0,.8,.6) both}@keyframes ebb{to{stroke-dashoffset:-100}}.pod{animation:sink ${EBB_MS + 200}ms ease-in both}@keyframes sink{70%{opacity:1}100%{opacity:0;transform:scale(.3)}}`
    : isFull ? '' : `.fill{animation:fill ${POUR_MS}ms ${FALL} both}@keyframes fill{from{stroke-dashoffset:100}}`
  const fall = (cls: string, wait: number) => `.${cls}{animation:fall ${beat};animation-delay:${wait}ms}`
  const css = mode === 'ebb' ? fill : [
    fill,
    `@keyframes fall{0%{stroke-dashoffset:0;opacity:1;animation-timing-function:${FALL}}${n1(LAND)}%{stroke-dashoffset:-100;opacity:1}${n1(LAND + 0.1)}%,100%{stroke-dashoffset:-100;opacity:0}}`,
    isFull ? '' : `.row{animation:row ${POUR_MS + 420}ms both}@keyframes row{0%,${n1((POUR_MS / (POUR_MS + 420)) * 100)}%{opacity:.12}100%{opacity:1}}`,
    fall('b0', 0), fall('b1', 90), fall('b2', 210),
    `.pod{animation:pod ${beat}}@keyframes pod{0%,${n1(LAND - 1)}%{transform:scale(${isFull ? 1 : 0.4})}${n1(LAND + 3)}%{transform:scale(1.7,1.25)}${n1(LAND + 9)}%{transform:scale(.88,1.12)}${n1(LAND + 15)}%{transform:scale(1.1,.94)}${n1(LAND + 22)}%,100%{transform:none}}`,
    `.wash{animation:wash ${beat}}@keyframes wash{0%,${n1(LAND)}%{transform:translateX(-250px);opacity:1;animation-timing-function:cubic-bezier(.12,.62,.25,1)}${n1(LAND + 36)}%{transform:none;opacity:.85}100%{transform:translateX(6px);opacity:0}}`,
    ...SPLASH.map(([dx, dy], i) => `.s${i}{animation:s${i} ${beat}}@keyframes s${i}{0%,${n1(LAND)}%{transform:none;opacity:0;animation-timing-function:cubic-bezier(.1,.7,.4,1)}${n1(LAND + 0.5)}%{opacity:1}${n1(LAND + 7)}%{transform:translate(${dx * 0.7}px,${dy}px);opacity:1;animation-timing-function:cubic-bezier(.6,0,.9,.5)}${n1(LAND + 15)}%,100%{transform:translate(${dx}px,${9 + i}px);opacity:0}}`),
  ].join('')
  const isMoving = mode !== 'ebb'
  const row = `<g class="row">${band(start, last.row - top, 0)}</g>`
  const beads = isMoving ? bead('b0', 8.5, 'url(#fluid)') + bead('b1', 6.5, 'url(#fluid)') + bead('b2', 5, 'url(#fluid)') : ''
  const pod = `<circle class="pod" style="transform-origin:${x}px ${y}px" cx="${x}" cy="${y}" r="4" fill="url(#fluid)"/>`
  const splash = isMoving ? SPLASH.map(([, , r], i) => `<circle class="once s${i}" cx="${x}" cy="${y}" r="${r + 1}" fill="url(#fluid)"/>`).join('') : ''
  const front = `M${x - 20} ${y - 12}H${x + 226}q8 2 6 7t5 6q4 4-3 7t-8 4H${x - 20}z`
  const wash = isMoving ? `<g clip-path="url(#row)"><path class="once wash" d="${front}" fill="url(#pool)"/></g>` : ''
  const mask = joints ? ' mask="url(#joints)"' : ''
  return { width, source: svg(width, h, defs, css, `<g id="n${at}"${isMoving ? '' : ' class="once"'}>${isMoving ? row : ''}${wash}<g fill="none" stroke-linecap="round" stroke-linejoin="round"${mask}><g filter="url(#far)" opacity=".6">${tube('fill', 5, 'url(#fluid)', whole)}${isMoving ? bead('b0', 12, g.accent) : ''}</g><g filter="url(#goo)">${tube('fill', 3, 'url(#fluid)', whole)}${beads}${pod}${splash}</g></g></g>`) }
}

export const blankSvg = (w: number, h: number) => `<svg xmlns="${NS}" width="${w}" height="${h}"/>`

export const RING_PX = 72
const FLOOR = RING_PX - 1

export function washSvg(g: Glow, charge: number, commitAt: number, now: number): string {
  const lit = n2(0.1 + charge * 0.24)
  const sealed = isLive(commitAt, now)
  return svg(1200, RING_PX, `<radialGradient id="w" gradientUnits="userSpaceOnUse" cx="36" cy="36" r="260" gradientTransform="translate(36 36) scale(1 .3) translate(-36 -36)"><stop offset="0" stop-color="${g.accent}" stop-opacity="${lit}"/><stop offset=".5" stop-color="${g.accent}" stop-opacity="${n2(lit * 0.3)}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient><linearGradient id="l" gradientUnits="userSpaceOnUse" x1="0" x2="${BAND_END}"><stop offset="0" stop-color="${g.accent}" stop-opacity="${n2(0.25 + charge * 0.6)}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></linearGradient>${sealed ? `<linearGradient id="s"><stop offset="0" stop-color="${g.commit}" stop-opacity="0"/><stop offset=".85" stop-color="${g.commit}"/><stop offset="1" stop-color="#ffffff"/></linearGradient>` : ''}`, sealed ? '.seal{animation:seal 700ms cubic-bezier(.4,0,.3,1) both}@keyframes seal{0%{transform:translateX(-160px);opacity:1}80%{opacity:1}100%{transform:translateX(720px);opacity:0}}' : '', `<rect width="1200" height="${RING_PX}" fill="url(#w)"/><rect y="${FLOOR}" width="1200" height="1" fill="${g.edge}"/><rect y="${FLOOR}" width="${BAND_END}" height="1" fill="url(#l)"/>${sealed ? `<rect class="once seal" y="${FLOOR - 0.5}" width="160" height="1.5" fill="url(#s)"/>` : ''}`)
}

const TICKS = 40
const RING_R = 25
const CORE = 36
const RING_X = CORE - 8 - RING_R - 2.5

export const litTicks = (charge: number): number => (charge > 0 ? Math.max(1, Math.round(charge * TICKS)) : 0)

export function reactorSvg(g: Glow, o: { charge: number; ring: Roll; wroteAt: number; commitAt: number; lapAt: number; now: number }): string {
  const lit = litTicks(o.charge)
  const spin = `transform="rotate(-90 ${CORE} ${CORE})"`
  const arc = (r: number, dash: string, color: string, w: number, more = '') => `<circle cx="${CORE}" cy="${CORE}" r="${r}" pathLength="${TICKS}" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}" ${spin} ${more}/>`
  const run = (count: number) => `${Array.from({ length: count }, () => '.5 .5').join(' ')} 0 ${TICKS}`
  const wave = (at: number, wait: number, far: number, color: string, cls: string) => (isLive(at, o.now) ? { css: `.${cls}{transform-origin:${CORE}px ${CORE}px;animation:${cls} 700ms ${wait}ms cubic-bezier(.12,.7,.3,1) both}@keyframes ${cls}{0%{opacity:.9;transform:scale(.95)}100%{opacity:0;transform:scale(${far})}}`, body: `<circle class="once ${cls}" cx="${CORE}" cy="${CORE}" r="${RING_R}" stroke="${color}" stroke-width="1.4"/>` } : { css: '', body: '' })
  const isLap = isLive(o.lapAt, o.now)
  const waves = [wave(isLap ? 0 : o.wroteAt, 0, 1.4, g.head, 'w1'), wave(o.commitAt, 0, 1.4, g.commit, 'w2'), wave(o.commitAt, 110, 1.2, g.commit, 'w3')]
  const rise = !isLap && isLive(o.ring.at, o.now) && o.ring.to === lit && lit > o.ring.from ? lit - o.ring.from : 0
  const pops = Math.min(rise, 14)
  const travel = 140 + 34 * pops
  const landing = pops ? {
    css: `.go{animation:go ${travel + 140}ms cubic-bezier(.2,.7,.3,1) both}@keyframes go{0%{stroke-dashoffset:${pops - lit};opacity:1}70%{opacity:1}100%{stroke-dashoffset:${-lit};opacity:0}}@keyframes pop{0%{opacity:0;stroke:#fff;stroke-width:9}15%{opacity:1;stroke:#fff}100%{opacity:1}}.end{animation:end 160ms ${travel}ms both}@keyframes end{from{opacity:0}}.old{animation:old 120ms both}@keyframes old{to{opacity:0}}${Array.from({ length: pops }, (_, i) => `.p${i}{animation:pop 380ms ${60 + i * 34}ms ease-out both}`).join('')}`,
    body: `${Array.from({ length: pops }, (_, i) => arc(RING_R, `0 ${lit - pops + i} .5 ${TICKS}`, g.accent, 4.5, `class="p${i}"`)).join('')}${lit > pops ? arc(RING_R, `0 ${lit - pops - 1} .5 ${TICKS}`, '#ffffff', 5.5, 'class="once old"') : ''}${arc(RING_R, `1.2 ${TICKS}`, g.head, 6, 'class="once go"')}`,
  } : isLap ? {
    css: `.lap{animation:lap 900ms cubic-bezier(.3,.1,.3,1) both}@keyframes lap{0%{stroke-dashoffset:0;opacity:0}12%,82%{opacity:1}100%{stroke-dashoffset:-${TICKS};opacity:0}}`,
    body: `${arc(RING_R, `7 ${TICKS - 7}`, g.head, 9, 'class="once lap" stroke-opacity=".35"')}${arc(RING_R, `5 ${TICKS - 5}`, '#ffffff', 4.5, 'class="once lap"')}`,
  } : { css: '', body: '' }
  const defs = `<radialGradient id="core"><stop offset="0" stop-color="${g.accent}" stop-opacity="${n2(0.08 + o.charge * 0.34)}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient>`
  return svg(RING_PX, RING_PX, defs, waves.map(w => w.css).join('') + landing.css, `<g transform="translate(${-RING_X} 0)"><g id="n${Math.max(o.wroteAt, o.commitAt, o.lapAt)}" fill="none"><circle cx="${CORE}" cy="${CORE}" r="20" fill="url(#core)"/><circle cx="${CORE}" cy="${CORE}" r="20.5" stroke="${g.edge}"/>${arc(RING_R, '.5 .5', g.off, 4.5)}${lit ? `${arc(RING_R, `${lit} ${TICKS}`, g.accent, 8, 'opacity=".16"')}${lit > pops ? arc(RING_R, run(lit - pops), g.accent, 4.5) : ''}` : ''}${landing.body}${lit ? arc(RING_R, `0 ${lit - 1} .5 ${TICKS}`, '#ffffff', 5.5, pops ? 'class="end"' : '') : ''}${waves.map(w => w.body).join('')}</g></g>`)
}

export function countSvg(g: Glow, count: number): string {
  const text = String(count)
  const size = text.length > 3 ? 12 : text.length > 2 ? 15 : 18
  return svg(RING_PX, RING_PX, '', '', `<text x="${CORE - RING_X}" y="${n1(CORE + size * 0.355)}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${count ? g.text : g.mute}">${text}</text>`)
}

const DIGIT_W = 13.4
const SMALL_W = 7.9
const ROLL_MS = 520
const TALLY_PX = 28
const PITCH_PX = 40

export function tallySvg(g: Glow, roll: Roll, removed: number, isHot: boolean, now: number): { source: string; width: number } {
  const to = String(roll.to)
  const from = String(roll.from).padStart(to.length, '0').slice(-to.length)
  const isRolling = isLive(roll.at, now)
  const minus = removed ? `−${removed}` : ''
  const end = (to.length + 1) * DIGIT_W
  const width = Math.ceil(end + (minus ? 8 + minus.length * SMALL_W : 0) + 2)
  let css = ''
  const digit = (ch: string, i: number) => {
    const x = n1((i + 1.5) * DIGIT_W)
    const was = Number(from[i] ?? 0)
    if (!isRolling || was === Number(ch)) return `<text x="${x}" y="21">${ch}</text>`
    css += `.d${i}{animation:d${i} ${ROLL_MS}ms ${(to.length - 1 - i) * 45}ms cubic-bezier(.2,1.25,.35,1) both}@keyframes d${i}{from{transform:translateY(${-was * PITCH_PX}px)}to{transform:translateY(${-Number(ch) * PITCH_PX}px)}}`
    return `<g class="d${i}" style="transform:translateY(${-Number(ch) * PITCH_PX}px)">${Array.from({ length: 10 }, (_, k) => `<text x="${x}" y="${21 + k * PITCH_PX}">${k}</text>`).join('')}</g>`
  }
  const body = `<text x="${n1(DIGIT_W / 2)}" y="21" fill="${g.add}">+</text>${[...to].map(digit).join('')}`
  return { width, source: svg(width, TALLY_PX, `<clipPath id="c"><rect width="${width}" height="${TALLY_PX}"/></clipPath>`, css, `<g clip-path="url(#c)" font-family="${MONO}" font-size="22" font-weight="700" text-anchor="middle" fill="${isHot ? '#ffffff' : g.text}">${body}</g>${minus ? `<text x="${n1(end + 8)}" y="21" font-family="${MONO}" font-size="13" font-weight="500" fill="${g.del}">${minus}</text>` : ''}`) }
}

export function comboSvg(g: Glow, combo: number, at: number, lapAt: number, now: number): { source: string; width: number } {
  const label = `×${combo}`
  const w = 20 + label.length * 8
  const mid = 4 + w / 2
  const isLap = isLive(lapAt, now)
  const css = (isLap ? `.glint{animation:glint 460ms 260ms cubic-bezier(.4,0,.3,1) both}@keyframes glint{from{transform:translateX(-14px)}to{transform:translateX(${w + 22}px)}}` : '') + (isLive(at, now) ? `.pop{transform-origin:${mid}px 14px;animation:pop 260ms cubic-bezier(.34,1.56,.64,1) both}@keyframes pop{0%{transform:scale(.86)}55%{transform:scale(1.06)}100%{transform:none}}` : '')
  return { width: w + 8, source: svg(w + 8, 28, `<linearGradient id="p" x2="0" y2="1"><stop offset="0" stop-color="${g.head}"/><stop offset="1" stop-color="${g.accent}"/></linearGradient>${isLap ? `<clipPath id="k"><rect x="4" y="4" width="${w}" height="20" rx="10"/></clipPath>` : ''}`, css, `<g id="n${at}" class="pop"><rect x="4" y="4" width="${w}" height="20" rx="10" fill="url(#p)"/>${isLap ? `<g clip-path="url(#k)"><path class="once glint" d="M4 26l6-24h9l-6 24z" fill="#ffffff" opacity=".75"/></g>` : ''}<rect x="4.5" y="4.5" width="${w - 1}" height="19" rx="9.5" fill="none" stroke="#ffffff" stroke-opacity=".35"/><text x="${mid}" y="18.6" text-anchor="middle" font-family="${MONO}" font-size="13" font-weight="700" fill="${g.ink}">${label}</text></g>`) }
}
