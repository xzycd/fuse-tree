import { type Glow, isLive, mix, n1, n2, type Roll, svg } from './glow'

export const BAND_PX = 72
export const PET_PX = 64
export const GLAD_MS = 2_600
export const EYES = { left: 25, right: 39, y: 41, w: 4.8, h: 9.2 } as const

const BODY = 'M36.4 10.2C36 18.4 52.5 24 52.5 41A20.5 20.5 0 0 1 11.5 41C11.5 27.4 28.8 23.4 32.6 10C33.3 7.6 36.5 7.7 36.4 10.2Z'
const FLOOR = 61.5
const LEAST = 4
const DEPTH = 45
const LEVELS = 24
const SETTLE = 'cubic-bezier(.3,1.5,.5,1)'

export const levelOf = (charge: number): number => (charge > 0 ? Math.max(2, Math.round(charge * LEVELS)) : 0)
const surfaceAt = (level: number): number => FLOOR - LEAST - (level / LEVELS) * DEPTH

export function petSvg(g: Glow, o: { level: Roll; wroteAt: number; commitAt: number; gladAt: number; now: number }): string {
  const top = surfaceAt(o.level.to)
  const isRising = isLive(o.level.at, o.now) && o.level.from !== o.level.to
  const isStirred = isRising || isLive(o.wroteAt, o.now)
  const isGlad = o.gladAt > 0 && o.now - o.gladAt < GLAD_MS
  const isHop = isLive(o.gladAt, o.now)
  const isSealed = isLive(o.commitAt, o.now)
  const css = [
    isRising ? `.rise{animation:rise 900ms ${SETTLE} both}@keyframes rise{from{transform:translateY(${n1(surfaceAt(o.level.from) - top)}px)}}` : '',
    isStirred ? `.wave{animation:wave 1s cubic-bezier(.2,.6,.3,1) both}@keyframes wave{from{transform:translateX(-64px)}}${[0, 1, 2].map(i => `.b${i}{animation:bub 700ms ${i * 110}ms ease-out both}`).join('')}@keyframes bub{0%{opacity:0;transform:translateY(12px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-${n1(Math.max(4, FLOOR - top - 12))}px)}}` : '',
    isHop ? `.hop{transform-origin:32px ${FLOOR}px;animation:hop 620ms ease-out both}@keyframes hop{0%{transform:none}16%{transform:scale(1.07,.9)}44%{transform:translateY(-5px) scale(.97,1.03)}70%{transform:scale(1.05,.94)}86%{transform:translateY(-1.5px)}100%{transform:none}}` : '',
    isSealed ? '.ring{transform-origin:32px 41px;animation:ring 800ms cubic-bezier(.12,.7,.3,1) both}@keyframes ring{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(1.45)}}' : '',
  ].join('')
  const wave = (d: string, more: string) => `<path${isStirred ? ' class="wave"' : ''} d="M0 ${n1(top)}Q16 ${n1(top - 2.6)} 32 ${n1(top)}T64 ${n1(top)}T96 ${n1(top)}T128 ${n1(top)}${d}" ${more}/>`
  const smile = (x: number) => `M${x - 3.6} ${EYES.y + 1.8}Q${x} ${EYES.y - 4.2} ${x + 3.6} ${EYES.y + 1.8}`
  const level = o.level.to / LEVELS
  const defs = `<clipPath id="in"><path d="${BODY}"/></clipPath><linearGradient id="liq" gradientUnits="userSpaceOnUse" x1="0" y1="${n1(top)}" x2="0" y2="${FLOOR}"><stop offset="0" stop-color="${g.head}"/><stop offset=".4" stop-color="${g.accent}"/><stop offset="1" stop-color="${mix(g.accent, g.deep, 0.7)}"/></linearGradient><radialGradient id="glass" cx=".5" cy=".6" r=".6"><stop offset=".5" stop-color="#17171b"/><stop offset="1" stop-color="#34343c"/></radialGradient><linearGradient id="rim" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".8"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".14"/><stop offset="1" stop-color="${g.head}" stop-opacity=".45"/></linearGradient><radialGradient id="cast"><stop offset="0" stop-color="${g.accent}" stop-opacity="${n2(0.16 + level * 0.5)}"/><stop offset="1" stop-color="${g.accent}" stop-opacity="0"/></radialGradient>`
  const liquid = `<g clip-path="url(#in)"><g${isRising ? ' class="rise"' : ''}>${wave(`V${BAND_PX + 40}H0Z`, 'fill="url(#liq)"')}${wave('', 'fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width=".9"')}</g>${isStirred ? [[22, 1.5], [41, 1.9], [34, 1.2]].map(([x, r], i) => `<circle class="once b${i}" cx="${x}" cy="55" r="${r}" fill="#ffffff"/>`).join('') : ''}</g>`
  const visor = `<rect x="16" y="31.6" width="32" height="18.8" rx="9.4" fill="#060608" fill-opacity=".9"/><rect x="16.5" y="32.1" width="31" height="17.8" rx="8.9" fill="none" stroke="#ffffff" stroke-opacity=".13"/>`
  const face = isGlad ? `<path d="${smile(EYES.left)}${smile(EYES.right)}" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round"/>` : ''
  return svg(PET_PX, BAND_PX, defs, css, `<ellipse cx="32" cy="63.5" rx="27" ry="4.5" fill="url(#cast)"/>${isSealed ? `<circle class="once ring" cx="32" cy="41" r="21" fill="none" stroke="${g.commit}" stroke-width="1.4"/>` : ''}<g id="n${Math.max(o.wroteAt, o.gladAt, o.commitAt)}"${isHop ? ' class="hop"' : ''}><path d="${BODY}" fill="url(#glass)"/>${liquid}${visor}<path d="${BODY}" fill="none" stroke="url(#rim)"/><path d="M17.4 34.2C18.8 28.8 22.6 25.8 26.6 22.8" fill="none" stroke="#ffffff" stroke-opacity=".62" stroke-width="1.8" stroke-linecap="round"/>${face}</g>`)
}

export function lineSvg(g: Glow, commitAt: number, now: number): string {
  const isSealed = isLive(commitAt, now)
  return svg(1200, 2, isSealed ? `<linearGradient id="s"><stop offset="0" stop-color="${g.commit}" stop-opacity="0"/><stop offset=".85" stop-color="${g.commit}"/><stop offset="1" stop-color="#ffffff"/></linearGradient>` : '', isSealed ? '.seal{animation:seal 700ms cubic-bezier(.4,0,.3,1) both}@keyframes seal{0%{transform:translateX(-160px);opacity:1}80%{opacity:1}100%{transform:translateX(720px);opacity:0}}' : '', `<rect y="1" width="1200" height="1" fill="${g.edge}"/>${isSealed ? '<rect class="once seal" y=".5" width="160" height="1.5" fill="url(#s)"/>' : ''}`)
}

const GLYPHS: Record<string, string> = {
  0: 'M0 4.5A4.5 4.5 0 0 1 9 4.5V10.5A4.5 4.5 0 0 1 0 10.5Z',
  1: 'M1.6 3L5.2 0V15',
  2: 'M.3 4C.5 1.6 2.2 0 4.6 0C7.1 0 8.8 1.7 8.8 4.1C8.8 7.6 4.9 9.5 .2 15H9',
  3: 'M.5 2.9C1.2 1.1 2.7 0 4.6 0C7 0 8.6 1.5 8.6 3.6C8.6 5.7 7 7.1 4.3 7.1C7.3 7.1 9 8.7 9 11C9 13.4 7.1 15 4.5 15C2.3 15 .7 13.9 0 12',
  4: 'M6.7 15V0L0 10.7H9',
  5: 'M8.3 0H1.5L.8 6.7C1.8 5.9 3.1 5.5 4.4 5.5C7.1 5.5 9 7.4 9 10.2C9 13 7.1 15 4.4 15C2.3 15 .7 14 0 12.2',
  6: 'M6.9 0C2.9 1.9 0 5.7 0 10.4A4.5 4.6 0 1 0 9 10.4A4.5 4.5 0 0 0 .4 8.6',
  7: 'M0 0H9L3.4 15',
  8: 'M4.5 6.9A3.8 3.45 0 1 1 4.5 0A3.8 3.45 0 1 1 4.5 6.9A4.5 4.05 0 1 1 4.5 15A4.5 4.05 0 1 1 4.5 6.9Z',
  9: 'M2.1 15C6.1 13.1 9 9.3 9 4.6A4.5 4.6 0 1 0 0 4.6A4.5 4.5 0 0 0 8.6 6.4',
  '+': 'M.6 7.6H8.4M4.5 3.7V11.5',
  '−': 'M1 7.6H8',
  '×': 'M1.5 4.9L7 10.4M7 4.9L1.5 10.4',
}
const ADVANCE = 12.4
const ROLL_MS = 520
const PITCH = 24

export const spanOf = (text: string, size: number): number => n1((text.length * ADVANCE - 3.4) * size)

export function glyphs(text: string, x: number, y: number, size: number, ink: string, weight = 2.3): string {
  const d = [...text].map((ch, i) => `<path transform="translate(${n2(i * ADVANCE)})" d="${GLYPHS[ch] ?? ''}"/>`).join('')
  return `<g transform="translate(${n1(x)} ${n1(y)}) scale(${size})" fill="none" stroke="${ink}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`
}

const BIG = 1.12
const SMALL = 0.74
export const TALLY_PX = 24

export function tallySvg(g: Glow, roll: Roll, removed: number, isHot: boolean, now: number): { source: string; width: number } {
  const to = String(roll.to)
  const from = String(roll.from).padStart(to.length, '0').slice(-to.length)
  const isRolling = isLive(roll.at, now)
  const minus = removed ? `−${removed}` : ''
  const end = 2 + spanOf(`+${to}`, BIG)
  const width = Math.ceil(end + (minus ? 11 + spanOf(minus, SMALL) : 0) + 3)
  let css = ''
  const wheel = Object.keys(GLYPHS).slice(0, 10).map((k, i) => `<path transform="translate(0 ${i * PITCH})" d="${GLYPHS[k]}"/>`).join('')
  let isWheel = false
  const digit = (ch: string, i: number) => {
    const at = `translate(${n2((i + 1) * ADVANCE)})`
    const was = Number(from[i] ?? 0)
    if (!isRolling || was === Number(ch)) return `<path transform="${at}" d="${GLYPHS[ch]}"/>`
    isWheel = true
    css += `.d${i}{animation:d${i} ${ROLL_MS}ms ${(to.length - 1 - i) * 45}ms cubic-bezier(.2,1.25,.35,1) both}@keyframes d${i}{from{transform:translateY(${-was * PITCH}px)}to{transform:translateY(${-Number(ch) * PITCH}px)}}`
    return `<g transform="${at}"><g class="d${i}" style="transform:translateY(${-Number(ch) * PITCH}px)"><use href="#wheel"/></g></g>`
  }
  const digits = [...to].map(digit).join('')
  const defs = isWheel ? `<clipPath id="c"><rect width="${width}" height="${TALLY_PX}"/></clipPath><g id="wheel">${wheel}</g>` : ''
  return { width, source: svg(width, TALLY_PX, defs, css, `<g${isWheel ? ' clip-path="url(#c)"' : ''}><g transform="translate(2 3.6) scale(${BIG})" fill="none" stroke="${isHot ? '#ffffff' : g.text}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPHS['+']}" stroke="${g.add}"/>${digits}</g></g>${minus ? glyphs(minus, end + 11, 3.6 + 15 * (BIG - SMALL), SMALL, g.del, 2.4) : ''}`) }
}

export function comboSvg(g: Glow, combo: number, at: number, lapAt: number, now: number): { source: string; width: number } {
  const label = `×${combo}`
  const w = Math.ceil(spanOf(label, 0.72) + 20)
  const isLap = isLive(lapAt, now)
  const css = (isLap ? `.glint{animation:glint 460ms 260ms cubic-bezier(.4,0,.3,1) both}@keyframes glint{from{transform:translateX(-18px)}to{transform:translateX(${w + 22}px)}}` : '') + (isLive(at, now) ? `.pop{transform-origin:${4 + w / 2}px 14px;animation:pop 260ms cubic-bezier(.34,1.56,.64,1) both}@keyframes pop{0%{transform:scale(.86)}55%{transform:scale(1.06)}100%{transform:none}}` : '')
  return { width: w + 8, source: svg(w + 8, 28, isLap ? `<clipPath id="k"><rect x="4" y="3" width="${w}" height="22" rx="11"/></clipPath><linearGradient id="gl"><stop stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>` : '', css, `<g id="n${at}" class="pop"><rect x="4" y="3" width="${w}" height="22" rx="11" fill="${g.accent}" fill-opacity=".2"/>${isLap ? '<g clip-path="url(#k)"><path class="once glint" d="M-6 27l7-26h20l-7 26z" fill="url(#gl)"/></g>' : ''}${glyphs(label, 14, 8.6, 0.72, g.head, 2.5)}</g>`) }
}
