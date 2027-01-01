import type { Look } from './look'
import type { LitProps, LitRow } from './lit'
import { FILL } from './consts'
import { blankSvg } from './glow'

export const WAVE_MS = 4_000
export const WAVE_STEP_MS = 120
export const ECHO_STEP_MS = 160
export const ECHO_POWER = 0.6
const PX_PER_LETTER = 7.5

export function litNames(c: Pick<Look, 'g' | 'Box' | 'Client' | 'Svg'>, key: string, left: number, count: number, lights: LitRow[], isOnce: boolean, space: number, right = 0) {
  const { g, Box, Client, Svg } = c
  if (!Svg || !lights.length) return null
  const rows = [...lights].sort((a, b) => a.row - b.row)
  // The names move at once and a Client a frame later, so a new layout takes a new Client rather than light the old rows.
  const at = `${key}:${left}:${rows.map(r => r.row).join()}`
  return (
    <Box key={key} {...FILL} right={right} flexDirection="row">
      <Svg source={blankSvg(left, 1)} alt="" width={left} height={1} />
      <Box flexGrow={1} flexShrink={1} marginLeft={-1}>
        <Client key={at} module="./lit.tsx" props={{ rows, count, isOnce, room: Math.max(1, Math.floor((space - left) / PX_PER_LETTER)), peak: '#ffffff', glow: isOnce ? g.commit : g.accent } satisfies LitProps} width="100%" height="100%" />
      </Box>
    </Box>
  )
}
