import type { ClientModule } from 'claude-code'
import { frameOf, inkAt, runsOf, TICK_MS } from './light'

export type VerbProps = { word: string; at: number; seen: number; isHeld: boolean; ink: string; peak: string; glow: string }
type Ref = { props: VerbProps; frame: string; stop?: () => void }

const WORD_MS = 5_000
const MUSE_MS = 9_000
const MUSES = ['Musing', 'Vibing', 'Pondering', 'Brewing', 'Tinkering'] as const
const refs = new WeakMap<object, Ref>()

export function wordAt(p: Pick<VerbProps, 'word' | 'at' | 'seen' | 'isHeld'>, now: number): { word: string; at: number } {
  const muse = now - p.seen - (p.word ? WORD_MS : 0)
  if (p.word && (p.isHeld || muse < 0)) return { word: p.word, at: p.at }
  const turn = Math.max(0, Math.floor(muse / MUSE_MS))
  return { word: MUSES[turn % MUSES.length] ?? MUSES[0], at: now - (Math.max(0, muse) % MUSE_MS) }
}

const Verb: ClientModule<VerbProps, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  const ref = refs.get(surface) ?? { props, frame: '' }
  refs.set(surface, ref)
  ref.props = props
  const isResting = surface.isMotionReduced || !surface.isWindowFocused
  const scene = () => {
    const now = Date.now()
    const { word, at } = wordAt(ref.props, now)
    const text = `${word}…`
    return { text, runs: runsOf(text, now - at) }
  }
  if (isResting) {
    ref.stop?.()
    ref.stop = undefined
  } else ref.stop ??= surface.every(TICK_MS, () => {
    const { text, runs } = scene()
    const frame = `${text}${frameOf(runs)}`
    if (frame === ref.frame) return
    ref.frame = frame
    surface.setState((surface.state ?? 0) + 1)
  })
  const { text, runs } = isResting ? { text: scene().text, runs: [] } : scene()
  const line = (color: string, strength: number) => (
    <Text size="footnote">{runs.map((r, i) => <Text key={`run-${i}`} color={inkAt(color, r.alpha * strength)}>{r.text}</Text>)}</Text>
  )
  return (
    <Box position="relative" width="100%" height="100%" flexDirection="row" alignItems="center" paddingLeft={1}>
      <Text size="footnote" color={props.ink}>{text}</Text>
      {runs.length ? <Box position="absolute" top={0} left={0} right={0} bottom={0} paddingLeft={1} flexDirection="row" alignItems="center" blur={0.6}>{line(props.glow, 1)}</Box> : null}
      {runs.length ? <Box position="absolute" top={0} left={0} right={0} bottom={0} paddingLeft={1} flexDirection="row" alignItems="center">{line(props.peak, 1)}</Box> : null}
    </Box>
  )
}

export default Verb
