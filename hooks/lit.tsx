import type { ClientModule } from 'claude-code'
import { frameOf, inkAt, runsOf, TICK_MS } from './light'

export type LitRow = { row: number; text: string; at: number; power: number; isStrong: boolean }
export type LitProps = { rows: LitRow[]; count: number; peak: string; glow: string; isOnce: boolean; room: number }
type Ref = { props: LitProps; frame: string; stop?: () => void }

const ONCE_MS = 3_000
const refs = new WeakMap<object, Ref>()
const LAYERS = [['far', 0.9, 1], ['near', 0.35, 0.9], ['ink', 0, 1]] as const

const Lit: ClientModule<LitProps, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  const ref = refs.get(surface) ?? { props, frame: '' }
  refs.set(surface, ref)
  ref.props = props
  const now = Date.now()
  const scene = (at: number) => ref.props.rows.map(r => runsOf(r.text, at - r.at, ref.props.isOnce, ref.props.room))
  const isResting = surface.isMotionReduced || !surface.isWindowFocused || (props.isOnce && props.rows.every(r => now - r.at > ONCE_MS))
  if (isResting) {
    ref.stop?.()
    ref.stop = undefined
  } else ref.stop ??= surface.every(TICK_MS, () => {
    const frame = scene(Date.now()).map(frameOf).join('|')
    if (frame === ref.frame) return
    ref.frame = frame
    surface.setState((surface.state ?? 0) + 1)
  })
  const drawn = isResting ? [] : scene(now)
  const last = props.rows[props.rows.length - 1]
  return (
    <Box position="relative" width="100%" height="100%">
      {drawn.some(runs => runs.length) ? LAYERS.map(([key, blur, strength]) => (
        <Box key={key} position="absolute" top={0} left={0} right={0} bottom={0} {...(blur ? { blur } : {})}>
          <Box position="absolute" top={0.3} left={0} right={0} bottom={0.3} flexDirection="column">
            {props.rows.map((r, i) => {
              const gap = r.row - (props.rows[i - 1]?.row ?? -1) - 1
              return [
                gap ? <Box flexGrow={gap} /> : null,
                <Box position="relative" flexGrow={1}>
                  <Box position="absolute" top={0} left={0} right={0} bottom={0} paddingLeft={1} flexDirection="row" alignItems="center">
                    <Text color={inkAt(props.peak, 0)} weight={r.isStrong ? 'semibold' : 'regular'} wrap="truncate-end">
                      {drawn[i]?.map((run, k) => <Text key={`run-${k}`} color={inkAt(key === 'far' ? props.glow : props.peak, run.alpha * strength * r.power)}>{run.text}</Text>)}
                    </Text>
                  </Box>
                </Box>,
              ]
            })}
            {last && props.count - 1 > last.row ? <Box flexGrow={props.count - 1 - last.row} /> : null}
          </Box>
        </Box>
      )) : null}
    </Box>
  )
}

export default Lit
