import { DESK, DESK_GIT, GUT_PX, ROW_PX, STEP_PX } from './svg'

export type Glow = { name: string; ink: string; edge: string; off: string; accent: string; head: string; deep: string; alarm: string; text: string; mute: string }

export const GLOWS: readonly Glow[] = [
  { name: 'ember', ink: '#000000', edge: '#232327', off: '#26262a', accent: '#ff2e2e', head: '#ff6a5c', deep: '#6b1a1a', alarm: '#ff2e2e', text: '#f2f2f2', mute: '#77777d' },
  { name: 'ice', ink: '#000000', edge: '#1e2633', off: '#1f2734', accent: '#3da9ff', head: '#9ad8ff', deep: '#16405f', alarm: '#ff5a5a', text: '#eef5ff', mute: '#6f7c8f' },
  { name: 'mint', ink: '#000000', edge: '#1d2a24', off: '#1e2a25', accent: '#22d17c', head: '#93f2c4', deep: '#105234', alarm: '#ff5a5a', text: '#effbf5', mute: '#6e8279' },
  { name: 'gold', ink: '#000000', edge: '#2b2619', off: '#2a251a', accent: '#ffb21f', head: '#ffdd92', deep: '#614309', alarm: '#ff5a4a', text: '#fff8ea', mute: '#857c68' },
  { name: 'violet', ink: '#000000', edge: '#262036', off: '#262036', accent: '#a273ff', head: '#d3bdff', deep: '#3d2775', alarm: '#ff5a7a', text: '#f5f0ff', mute: '#7d768f' },
  { name: 'mono', ink: '#000000', edge: '#2a2a2e', off: '#26262a', accent: '#d9d9de', head: '#ffffff', deep: '#4a4a50', alarm: '#ff4d4d', text: '#f2f2f2', mute: '#77777d' },
]

export const glowOf = (name: unknown): Glow => GLOWS.find(g => g.name === name) ?? (GLOWS[0] as Glow)

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

export function mix(a: string, b: string, by: number): string {
  const to = channels(b)
  return `#${channels(a).map((v, i) => Math.round(v + ((to[i] ?? 0) - v) * by).toString(16).padStart(2, '0')).join('')}`
}

export const soft = (g: Glow) => mix(g.text, g.mute, 0.3)

export function paint(g: Glow): void {
  Object.assign(DESK, { accent: g.accent, bright: g.head, text: g.text, soft: soft(g), muted: g.mute, ink: g.ink, jump: g.head, jumpOn: `${g.head}0f`, jumpSel: `${g.head}1f`, urgent: g.alarm, cursor: `${g.accent}1f`, toolOn: `${g.accent}33` })
  Object.assign(DESK_GIT, { A: g.head, '?': g.head, M: soft(g), T: soft(g), R: soft(g), C: soft(g) })
}

export const heatInk = (g: Glow, level: number): string => [mix(g.text, '#ffffff', 0.9), g.head, mix(g.head, g.ink, 0.12), mix(g.head, g.ink, 0.24)][level] ?? soft(g)

const NS = 'http://www.w3.org/2000/svg'
const MONO = `ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, monospace`
const CYCLE_MS = 1_500
const HIT = 0.68
const WINDOW_ROWS = 16

const n1 = (v: number) => +v.toFixed(1)
const since = (ms: number) => `-${(Math.max(0, ms) / 1000).toFixed(2)}s`
const lag = (now: number, period: number) => since(now % period)
const CALM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}.once{opacity:0}}'

const svg = (w: number, h: number, defs: string, css: string, body: string) =>
  `<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs || css ? `<defs>${defs}${css ? `<style>${css}${CALM}</style>` : ''}</defs>` : ''}${body}</svg>`

const haze = (id: string, by: number) => `<filter id="${id}" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${by}"/></filter>`
const hazeIn = (id: string, by: number, w: number, h: number) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><feGaussianBlur stdDeviation="${by}"/></filter>`

export const laneX = (depth: number) => GUT_PX + depth * STEP_PX + STEP_PX / 2
const rowY = (row: number) => row * ROW_PX + ROW_PX / 2

export type Stop = { row: number; depth: number; dir: boolean }

function trail(stops: readonly Stop[], shift: number): string {
  const first = stops[0]
  if (!first) return ''
  let x = laneX(first.depth - 1)
  let d = `M${x} 0`
  for (const [i, s] of stops.entries()) {
    const y = rowY(s.row) - shift
    const to = i < stops.length - 1 ? laneX(s.depth) : laneX(s.depth) + (s.dir ? -6 : 5)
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

export function guideSvg(g: Glow, width: number, rows: readonly { depth: number }[], fuses: readonly { stops: readonly Stop[]; level: number }[]): string {
  const h = Math.max(1, rows.length * ROW_PX)
  const warm = [...fuses].sort((a, b) => b.level - a.level).map(f => {
    const last = f.stops[f.stops.length - 1]
    const d = trail(f.stops, 0)
    const color = [g.accent, mix(g.accent, g.deep, 0.3), mix(g.accent, g.deep, 0.65), g.deep][f.level] ?? g.deep
    const band = last && f.level <= 2 ? `<rect x="${laneX(last.depth) + 6}" y="${last.row * ROW_PX}" width="220" height="${ROW_PX}" fill="url(#band)" opacity="${[0.6, 0.3, 0.14][f.level]}"/>` : ''
    return `${band}<path d="${d}" stroke="${color}" stroke-width="4" opacity="${[0.3, 0.16, 0.08, 0][f.level] ?? 0}"/><path d="${d}" stroke="${color}" stroke-width="1.4"/>`
  }).join('')
  const defs = fuses.length ? `<linearGradient id="band"><stop offset="0" stop-color="${g.accent}" stop-opacity=".34"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></linearGradient>` : ''
  return svg(width, h, defs, '', `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${lanes(rows)}" stroke="${mix(g.edge, g.mute, 0.18)}"/>${warm}</g>`)
}

export function sparkTop(stops: readonly Stop[]): number {
  const last = stops[stops.length - 1]
  return last ? Math.max(0, last.row - WINDOW_ROWS) : 0
}

export function sparkSvg(g: Glow, width: number, stops: readonly Stop[], now: number): string {
  const last = stops[stops.length - 1]
  if (!last) return ''
  const top = sparkTop(stops)
  const seen = stops.filter(s => s.row >= top)
  const shift = top * ROW_PX
  const h = (last.row - top + 2) * ROW_PX
  const y = rowY(last.row) - shift
  const x = laneX(last.depth) + (last.dir ? -6 : 5)
  const d = trail(seen, shift)
  const at = lag(now, CYCLE_MS)
  const run = `${CYCLE_MS}ms cubic-bezier(.45,.02,.75,.7) ${at} infinite`
  const pct = Math.round(HIT * 100)
  const flecks = [[13, -9], [20, -3], [17, 7], [8, 10], [24, 3]] as const
  const css = [
    `.tail{animation:tail ${run}}.core{animation:core ${run}}`,
    `@keyframes tail{0%{stroke-dashoffset:26}${pct}%,100%{stroke-dashoffset:-100}}`,
    `@keyframes core{0%{stroke-dashoffset:5}${pct}%,100%{stroke-dashoffset:-121}}`,
    `.hit{animation:hit ${CYCLE_MS}ms ease-out ${at} infinite}@keyframes hit{0%{opacity:.5}${pct - 6}%{opacity:.4}${pct}%{opacity:1}100%{opacity:.5}}`,
    ...flecks.map(([dx, dy], i) => `.f${i}{animation:f${i} ${CYCLE_MS}ms cubic-bezier(.1,.7,.3,1) ${at} infinite}@keyframes f${i}{0%,${pct - 1}%{opacity:0;transform:none}${pct}%{opacity:1;transform:none}100%{opacity:0;transform:translate(${dx}px,${dy}px)}}`),
  ].join('')
  const defs = `${hazeIn('far', 5, width, h)}${hazeIn('near', 2, width, h)}<radialGradient id="bloom" cx=".12" cy=".5" r=".9"><stop offset="0" stop-color="${g.accent}" stop-opacity=".62"/><stop offset=".45" stop-color="${g.accent}" stop-opacity=".2"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient>`
  const dash = (cls: string, len: number, color: string, w: number) => `<path class="${cls}" d="${d}" pathLength="100" stroke-dasharray="${len} 300" stroke-dashoffset="${-(100 - len)}" stroke="${color}" stroke-width="${w}"/>`
  return svg(width, h, defs, css, `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><rect class="hit" x="${x - 14}" y="${y - 22}" width="250" height="44" rx="22" fill="url(#bloom)"/><path d="${d}" stroke="${g.accent}" stroke-width="5" opacity=".55" filter="url(#far)"/><path d="${d}" stroke="${g.accent}" stroke-width="1.6"/><g filter="url(#near)">${dash('tail', 26, g.accent, 6)}</g>${dash('tail', 26, g.head, 2)}<g filter="url(#near)">${dash('core', 5, '#ffffff', 5)}</g>${dash('core', 5, '#ffffff', 2.4)}<circle class="hit" cx="${x}" cy="${y}" r="7" fill="${g.head}" filter="url(#near)"/><circle cx="${x}" cy="${y}" r="2.2" fill="#ffffff"/>${flecks.map((_, i) => `<circle class="once f${i}" cx="${x + 2}" cy="${y}" r="${i % 2 ? 1 : 1.4}" fill="${i % 2 ? '#ffffff' : g.head}"/>`).join('')}</g>`)
}

export const blankSvg = (h: number) => svg(1, h, '', '', '')

export function washSvg(g: Glow, charge: number, isHot: boolean, now: number): string {
  const css = isHot ? `.wash{animation:wash ${CYCLE_MS}ms ease-in-out ${lag(now, CYCLE_MS)} infinite}@keyframes wash{0%,100%{opacity:.72}${Math.round(HIT * 100)}%{opacity:1}}` : ''
  const lit = n1(0.1 + charge * 0.4)
  return svg(1200, 92, `<radialGradient id="w" gradientUnits="userSpaceOnUse" cx="46" cy="46" r="${Math.round(130 + charge * 120)}"><stop offset="0" stop-color="${g.accent}" stop-opacity="${lit}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient><linearGradient id="l"><stop offset="0" stop-color="${mix(g.edge, g.accent, 0.25 + charge * 0.75)}"/><stop offset="${n1(0.15 + charge * 0.2)}" stop-color="${g.edge}"/><stop offset="1" stop-color="${g.edge}"/></linearGradient>`, css, `<rect class="wash" width="1200" height="92" fill="url(#w)"/><rect y="91" width="1200" height="1" fill="url(#l)"/>`)
}

const TICKS = 40
const RING_R = 29
const CORE = 46

export function reactorSvg(g: Glow, o: { count: number; charge: number; isHot: boolean; wroteAt: number; commitAt: number; now: number }): string {
  const lit = o.charge > 0 ? Math.max(1, Math.round(o.charge * TICKS)) : 0
  const spin = `transform="rotate(-90 ${CORE} ${CORE})"`
  const arc = (dash: string, color: string, w: number, more = '') => `<circle cx="${CORE}" cy="${CORE}" r="${RING_R}" pathLength="${TICKS}" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}" ${spin} ${more}/>`
  const run = (count: number) => `${Array.from({ length: count }, () => '.62 .38').join(' ')} 0 ${TICKS}`
  const wave = (at: number, ms: number, color: string, cls: string) => (at && o.now - at < ms ? { css: `.${cls}{transform-origin:${CORE}px ${CORE}px;animation:${cls} ${ms}ms cubic-bezier(.12,.7,.3,1) ${since(o.now - at)} both}@keyframes ${cls}{0%{opacity:.95;transform:scale(.92)}100%{opacity:0;transform:scale(1.55)}}`, body: `<circle class="once ${cls}" cx="${CORE}" cy="${CORE}" r="${RING_R}" stroke="${color}" stroke-width="2.4"/>` } : { css: '', body: '' })
  const hit = wave(o.wroteAt, 900, g.head, 'w1')
  const boom = wave(o.commitAt, 1_600, '#ffffff', 'w2')
  const orbit = o.isHot ? `<g class="orbit"><circle cx="${CORE}" cy="${CORE}" r="${RING_R}" pathLength="100" stroke="${g.head}" stroke-width="7" stroke-dasharray="14 86" stroke-linecap="round" filter="url(#mid)" opacity=".9"/><circle cx="${CORE}" cy="${CORE}" r="${RING_R}" pathLength="100" stroke="#ffffff" stroke-width="2.2" stroke-dasharray="6 94" stroke-dashoffset="-8" stroke-linecap="round"/></g>` : ''
  const css = `${o.isHot ? `.orbit{transform-origin:${CORE}px ${CORE}px;animation:orbit ${CYCLE_MS}ms linear ${lag(o.now, CYCLE_MS)} infinite}@keyframes orbit{to{transform:rotate(360deg)}}` : ''}${hit.css}${boom.css}`
  const text = String(o.count)
  const size = text.length > 3 ? 14 : text.length > 2 ? 17 : 21
  const defs = `${haze('far', 5)}${haze('mid', 2.4)}<radialGradient id="core"><stop offset="0" stop-color="${g.accent}" stop-opacity="${n1(o.charge * 0.55)}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient>`
  return svg(CORE * 2, CORE * 2, defs, css, `<g fill="none"><circle cx="${CORE}" cy="${CORE}" r="24" fill="url(#core)"/>${arc('.62 .38', g.off, 6)}${lit ? `${arc(`${lit} ${TICKS}`, g.accent, 7, `filter="url(#far)" opacity="${n1(0.5 + o.charge * 0.5)}"`)}${arc(run(lit), g.accent, 6)}${arc(`0 ${lit - 1} .62 ${TICKS}`, g.head, 6)}` : ''}${orbit}${hit.body}${boom.body}</g><text x="${CORE}" y="${CORE + size * 0.36}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${o.count ? g.text : g.mute}">${text}</text>`)
}

const DIGIT_W = 15.4
const ROLL_MS = 700

export function tallySvg(g: Glow, roll: { from: number; to: number; at: number }, isHot: boolean, now: number): { source: string; width: number } {
  const to = String(roll.to)
  const from = String(roll.from).padStart(to.length, '0').slice(-to.length)
  const isRolling = roll.at > 0 && now - roll.at < ROLL_MS + 400
  const step = 28
  const width = Math.ceil((to.length + 1) * DIGIT_W + 12)
  let css = ''
  const digit = (ch: string, i: number) => {
    const x = n1(6 + (i + 1.5) * DIGIT_W)
    const was = Number(from[i] ?? 0)
    if (!isRolling || was === Number(ch)) return `<text x="${x}" y="23">${ch}</text>`
    css += `.d${i}{animation:d${i} ${ROLL_MS + i * 90}ms cubic-bezier(.2,1.25,.35,1) ${since(now - roll.at)} both}@keyframes d${i}{from{transform:translateY(${-was * step}px)}to{transform:translateY(${-Number(ch) * step}px)}}`
    return `<g class="d${i}" style="transform:translateY(${-Number(ch) * step}px)">${Array.from({ length: 10 }, (_, k) => `<text x="${x}" y="${23 + k * step}">${k}</text>`).join('')}</g>`
  }
  const body = `<text x="${n1(6 + DIGIT_W / 2)}" y="23" fill="${g.accent}">+</text>${[...to].map(digit).join('')}`
  const type = `font-family="${MONO}" font-size="25" font-weight="700" text-anchor="middle" fill="${isHot ? '#ffffff' : g.text}"`
  return { width, source: svg(width, 32, `<clipPath id="c"><rect width="${width}" height="32"/></clipPath>${hazeIn('far', 4, width, 32)}`, css, `<g clip-path="url(#c)" ${type}><g filter="url(#far)" opacity="${isHot ? 0.95 : 0.4}" style="fill:${g.accent}">${body}</g>${body}</g>`) }
}

export function comboSvg(g: Glow, combo: number, at: number, windowMs: number, now: number): { source: string; width: number } {
  const label = `×${combo}`
  const w = 26 + label.length * 9
  const tier = combo >= 10 ? 2 : combo >= 5 ? 1 : 0
  const size = [14, 15, 16][tier] ?? 14
  const [a, b] = [[g.head, g.accent], [mix(g.head, '#ffffff', 0.6), g.accent], ['#ffffff', g.head]][tier] ?? [g.head, g.accent]
  const x = 8
  const age = since(now - at)
  const css = `.pop{transform-origin:${x + w / 2}px 20px;animation:pop 520ms cubic-bezier(.34,1.56,.64,1) ${age} both}@keyframes pop{0%{transform:scale(.3) rotate(-14deg);opacity:0}45%{opacity:1}60%{transform:scale(1.22) rotate(4deg)}100%{transform:none;opacity:1}}.ray{transform-origin:${x + w / 2}px 20px;animation:ray 620ms ease-out ${age} both}@keyframes ray{0%{opacity:1;transform:scale(.6)}100%{opacity:0;transform:scale(1.35)}}.left{transform-origin:${x + 4}px 0;animation:left ${windowMs}ms linear ${age} both}@keyframes left{from{transform:scaleX(1)}to{transform:scaleX(0)}}`
  const rays = Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2 + 0.3
    const [cx, cy] = [x + w / 2, 20]
    return `M${n1(cx + Math.cos(t) * (w / 2 + 1))} ${n1(cy + Math.sin(t) * 13)}L${n1(cx + Math.cos(t) * (w / 2 + 8))} ${n1(cy + Math.sin(t) * 19)}`
  }).join('')
  return { width: w + 16, source: svg(w + 16, 48, `${haze('far', 5)}<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`, css, `<path class="once ray" d="${rays}" stroke="${g.head}" stroke-width="1.6" stroke-linecap="round"/><g class="pop"><rect x="${x}" y="9" width="${w}" height="22" rx="11" fill="${b}" filter="url(#far)" opacity="${[0.75, 0.9, 1][tier]}"/><rect x="${x}" y="9" width="${w}" height="22" rx="11" fill="url(#p)"/><rect x="${x + 5}" y="10" width="${w - 10}" height="1" rx=".5" fill="#ffffff" opacity=".65"/><text x="${x + w / 2}" y="${20 + size * 0.35}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="800" fill="${g.ink}">${label}</text></g><rect x="${x + 4}" y="38" width="${w - 8}" height="2" rx="1" fill="${g.off}"/><rect class="left" x="${x + 4}" y="38" width="${w - 8}" height="2" rx="1" fill="${g.head}"/>`) }
}

const SEGS = 5
export const METER_PX = 30

export function meterSvg(g: Glow, share: number, level: number, age: number): string {
  const lit = Math.max(1, Math.round(Math.min(1, share) * SEGS))
  const color = level <= 1 ? g.accent : level === 2 ? mix(g.accent, g.deep, 0.4) : mix(g.deep, g.accent, 0.25)
  const tip = level === 0 ? '#ffffff' : level <= 2 ? g.head : mix(g.deep, g.head, 0.5)
  const at = (i: number) => n1(2 + i * 5.2)
  const cells = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => `M${at(from + i)} 10h4v4h-4z`).join('')
  const off = `<path fill="${g.off}" d="${cells(lit, SEGS)}"/>`
  if (level > 1) return svg(METER_PX, ROW_PX, '', '', `${off}<path fill="${color}" d="${cells(0, lit - 1)}"/><path fill="${tip}" d="${cells(lit - 1, lit)}"/>`)
  const isNew = level === 0 && age < 900
  const css = isNew ? Array.from({ length: lit }, (_, i) => `.s${i}{transform-box:fill-box;transform-origin:center;animation:s 320ms cubic-bezier(.34,1.56,.64,1) ${((i * 70 - age) / 1000).toFixed(2)}s both}`).join('') + '@keyframes s{from{opacity:0;transform:scale(0)}to{opacity:1;transform:none}}' : ''
  const on = Array.from({ length: lit }, (_, i) => `<path${isNew ? ` class="s${i}"` : ''} fill="${i === lit - 1 ? tip : color}" d="${cells(i, i + 1)}"/>`).join('')
  return svg(METER_PX, ROW_PX, hazeIn('h', 2.2, METER_PX, ROW_PX), css, `${off}<path filter="url(#h)" opacity="${level ? 0.6 : 1}" fill="${g.accent}" d="${cells(0, lit)}"/>${on}`)
}
