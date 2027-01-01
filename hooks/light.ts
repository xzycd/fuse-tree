export type Run = { text: string; alpha: number }

export const TICK_MS = 50

const LEAD = 2.8
const TAIL = 7
const FRONT_WIDTH = 1.35
const TAIL_WIDTH = 3.4
const PASS_MS = 620
const LETTER_MS = 60
export const BEAT_MS = 2_400
const REST_MS = 300
const STEPS = 16

const NARROW = /[ijltfrI1.,:;'"|!()[\]{} -]/
const WIDE = /[mwMW@%]/
const advance = (ch: string) => (NARROW.test(ch) ? 0.6 : WIDE.test(ch) ? 1.45 : ch !== ch.toLowerCase() ? 1.2 : 1)

export function crestAt(ms: number, span: number, isOnce = false): number | null {
  const pass = Math.min(BEAT_MS - REST_MS, PASS_MS + LETTER_MS * span)
  if (ms < 0 || (isOnce && ms >= pass)) return null
  const u = (ms % BEAT_MS) / pass
  return u >= 1 ? null : -LEAD + (span + LEAD + TAIL) * u * u * (3 - 2 * u)
}

export function runsOf(text: string, ms: number, isOnce = false, room = Infinity): Run[] {
  const letters = [...text]
  const crest = crestAt(ms, Math.min(room, letters.reduce((sum, ch) => sum + advance(ch), 0)), isOnce)
  if (crest === null) return []
  const runs: Run[] = []
  let x = 0
  for (const ch of letters) {
    const wide = advance(ch)
    const behind = crest - x - wide / 2
    const alpha = Math.round(Math.exp(-((behind / (behind < 0 ? FRONT_WIDTH : TAIL_WIDTH)) ** 2)) * STEPS) / STEPS
    const last = runs[runs.length - 1]
    if (last?.alpha === alpha) last.text += ch
    else runs.push({ text: ch, alpha })
    x += wide
  }
  return runs.some(r => r.alpha) ? runs : []
}

export const frameOf = (runs: Run[]): string => runs.map(r => r.alpha).join()

export const inkAt = (color: string, alpha: number): string => `${color}${Math.round(Math.min(1, alpha) * 255).toString(16).padStart(2, '0')}`
