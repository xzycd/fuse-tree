import type { Look } from './look'
import type { LitProps, LitRow } from './lit'
import { blankSvg } from './glow'

export const LAND_MS = 560
export const WAVE_MS = 4_000
export const WAVE_STEP_MS = 120
export const ECHO_STEP_MS = 160
export const ECHO_POWER = 0.6
const PX_PER_LETTER = 7.5

export function litNames(c: Pick<Look, 'g' | 'Box' | 'Client' | 'Svg'>, key: string, left: number, count: number, lights: LitRow[], isOnce: boolean, space: number, right = 0) {
  const { g, Box, Client, Svg } = c
  const rows = [...lights].sort((a, b) => a.row - b.row)
  const first = rows[0]?.row ?? 0
  const span = (rows[rows.length - 1]?.row ?? 0) - first + 1
  if (!Svg || !rows.length) return null
  return (
    <Box key={key} position="absolute" top={0} left={0} right={right} bottom={0} flexDirection="column">
      {first ? <Box flexGrow={first} /> : null}
      <Box position="relative" flexGrow={span}>
        <Box position="absolute" top={-0.3} left={0} right={0} bottom={-0.3} flexDirection="row">
          <Svg source={blankSvg(left, 1)} alt="" width={left} height={1} />
          <Box flexGrow={1} flexShrink={1} marginLeft={-1}>
            <Client key={key} module="./lit.tsx" props={{ rows: rows.map(r => ({ ...r, row: r.row - first })), count: span, isOnce, room: Math.max(1, Math.floor((space - left) / PX_PER_LETTER)), peak: '#ffffff', glow: isOnce ? g.commit : g.accent } satisfies LitProps} width="100%" height="100%" />
          </Box>
        </Box>
      </Box>
      {count > first + span ? <Box flexGrow={count - first - span} /> : null}
    </Box>
  )
}
