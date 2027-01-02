import type { Look } from './look'
import type { Layout } from './layout'
import type { Toolbar } from './toolbar'
import { chargeAt, COLD, comboNow, focusAt, heat, latestWrite, rolled, warmest } from './heat'
import { blankSvg, echoInk, emberInk, haloInk, heatInk, litInk, POUR_MS, type Roll, tailSvg, trailSvg } from './glow'
import { BAND_PX, comboSvg, EYES, GLAD_MS, levelOf, lineSvg, PET_PX, petSvg, TALLY_PX, tallySvg } from './pet'
import type { FaceProps } from './face'
import { settings, working } from './state'
import { dirname, inside, relative } from './tree'
import { ROW_PX } from './svg'
import type { HitProps } from './hit'
import { ECHO_POWER, ECHO_STEP_MS, litNames, WAVE_MS, WAVE_STEP_MS } from './litname'
import { FILL } from './consts'

const QUIET_MS = 45_000
const FACE_PX = 320
const FACE_COLS = 45
const TAIL_COLS = 40
const PX_PER_CHAR = 8
const DOT_PX = 24
const DOT_IN_BAND_PX = 16
const NAME_GAP_PX = 14
const HALOS = [['trail-far', 0.7], ['trail-near', 0.2]] as const

function moodOf(now: number): FaceProps['mood'] {
  if (settings.shimmerOn && now - heat.gladAt < GLAD_MS) return 'glad'
  return heat.isBusy || now - Math.max(heat.comboAt, heat.commitAt) < QUIET_MS ? 'awake' : 'asleep'
}

export function reactorBar(c: Look & Layout & Toolbar) {
  const { e, t, g, Box, Text, Client, Svg, now, totals, mutedText } = c
  if (!Svg) return null
  const isMoving = settings.shimmerOn
  const write = isMoving ? latestWrite(t.root, now) : null
  const changed = t.top ? (t.counts[t.root] ?? [0, 0, 0]).reduce((sum, n) => sum + n, 0) : t.touched.filter(p => inside(t.root, p)).length
  const files = `${changed} ${changed === 1 ? 'file' : 'files'}`
  const combo = comboNow(now)
  const still = (roll: Roll): Roll => (isMoving ? roll : { ...roll, at: 0 })
  const commitAt = isMoving ? heat.commitAt : 0
  const b = t.branch
  const hasLines = totals[0] + totals[1] > 0
  const lines = still(rolled(`lines ${t.root}`, totals[0], now))
  const tally = hasLines ? tallySvg(g, lines, totals[1], Boolean(write), now) : null
  const badge = combo > 1 && isMoving ? comboSvg(g, combo, heat.comboAt, heat.milestoneAt, now) : null
  const pill = badge && PET_PX + (tally?.width ?? 0) + badge.width + PX_PER_CHAR * 2 <= e.props.bodyColumns * PX_PER_CHAR ? badge : null
  const doing = working.doing
  const reach = t.top && e.props.bodyColumns >= FACE_COLS ? FACE_PX : PET_PX
  const face: FaceProps = { mood: moodOf(now), word: doing?.word ?? '', seen: doing?.seen ?? 0, isHeld: (doing?.held ?? 0) > 0, isBusy: heat.isBusy, isStill: !isMoving, eyes: EYES, width: reach, height: BAND_PX, reach: PET_PX, ink: '#ffffff', glow: g.accent }
  return (
    <Box key="reactor" position="relative" flexDirection="row" alignItems="center">
      <Box position="absolute" left={0} right={0} bottom={0} overflow="hidden">
        <Svg key="line" source={lineSvg(g, commitAt, now)} alt="" width={1200} height={2} />
      </Box>
      <Box flexShrink={0}>
        <Svg key="pet" source={petSvg(g, { level: still(rolled(`level ${t.root}`, levelOf(chargeAt(t.root, now)), now)), wroteAt: write?.at ?? 0, commitAt, gladAt: isMoving ? heat.gladAt : 0, now })} alt={`${files} ${t.top ? 'changed' : 'touched'}`} width={PET_PX} height={BAND_PX} />
      </Box>
      <Box position="relative" flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
        {t.top ? (
          <Box flexDirection="column" paddingLeft={1}>
            {tally ? <Svg key="tally" source={tally.source} alt={`${totals[0]} lines added, ${totals[1]} removed`} width={tally.width} height={TALLY_PX} /> : <Text weight="semibold" color={g.text}>{changed ? `${files} changed` : 'All clean'}</Text>}
            <Text {...mutedText} size="footnote" wrap="truncate-end">
              {[hasLines ? files : '', b?.head ?? ''].filter(Boolean).join(' · ') || 'nothing to commit'}
              {b?.upstream && b.ahead ? <Text color={g.commit}>{`  ↑${b.ahead}`}</Text> : null}
              {b?.upstream && b.behind ? <Text color={g.warn}>{`  ↓${b.behind}`}</Text> : null}
            </Text>
          </Box>
        ) : trailRows(c, DOT_IN_BAND_PX) ?? <Box paddingLeft={1}><Text {...mutedText} size="footnote">no edits yet</Text></Box>}
      </Box>
      {pill ? <Box key="combo" position="relative" flexShrink={0} paddingRight={0.5}><Svg key="combo-svg" source={pill.source} alt={`${combo} edits in a row`} width={pill.width} height={28} /></Box> : null}
      <Box position="absolute" top={0} left={0} overflow="hidden">
        <Svg source={blankSvg(reach, BAND_PX)} alt="" width={reach} height={BAND_PX} />
        <Box {...FILL}>
          <Client key="face" module="./face.tsx" props={face} width="100%" height="100%" />
        </Box>
      </Box>
    </Box>
  )
}

export function trailBar(c: Look & Layout) {
  const { t, Box } = c
  if (!t.top) return null
  const count = heat.trail.filter(x => inside(t.root, x.id)).length
  heat.slots = { root: t.root, count: Math.max(heat.slots.root === t.root ? heat.slots.count : 0, count) }
  const rows = trailRows(c, DOT_PX, heat.slots.count)
  return rows && <Box key="trail-bar" flexDirection="column" marginTop={0.2}>{rows}</Box>
}

function trailRows(c: Look & Layout, dot: number, least = 0) {
  const { e, t, g, Box, Text, Client, Svg, now, mutedText } = c
  const hasTail = Boolean(t.top) && e.props.bodyColumns >= TAIL_COLS
  const slots = heat.trail.filter(x => inside(t.root, x.id))
  if (!Svg || !slots.length) return null
  const room = Math.max(least, slots.length)
  const height = room * ROW_PX
  const empty = room - slots.length
  const focus = settings.shimmerOn ? focusAt(t.root, now) : null
  const lit = focus?.mode === 'ebb' ? null : focus
  const rows = slots.map(x => {
    const { level, kind } = warmest(x.id, false, now)
    const [added, removed] = t.diff[x.id] ?? [0, 0]
    const folder = relative(t.root, dirname(x.id))
    return { id: x.id, level, kind, added, removed, name: x.id.slice(x.id.lastIndexOf('/') + 1), folder: folder === '.' ? '' : folder, ink: x.id === lit?.id ? litInk(g) : lit && heat.isBusy && kind === 'write' && level <= 1 ? echoInk(g, level) : level < COLD ? heatInk(g, level, kind) : emberInk(g) }
  })
  const litIndex = rows.findIndex(r => r.id === lit?.id)
  const isWave = settings.shimmerOn && !lit && now - heat.commitAt < WAVE_MS
  const lights = rows.map((r, row) => ({
    row,
    text: r.name,
    at: lit ? lit.at + POUR_MS + Math.abs(row - litIndex) * ECHO_STEP_MS : heat.commitAt + row * WAVE_STEP_MS,
    power: lit && row !== litIndex ? ECHO_POWER : 1,
  })).filter(({ row }) => (lit ? row === litIndex || (heat.isBusy && rows[row]?.kind === 'write' && (rows[row]?.level ?? COLD) <= 1) : isWave && rows[row]?.kind === 'commit'))
  const most = Math.max(1, ...rows.map(r => r.added + r.removed))
  const tail = tailSvg(g, rows.map(r => ({ added: r.added, removed: r.removed, metric: '', metricInk: '', label: '', labelInk: '', share: Math.log1p(r.added + r.removed) / Math.log1p(most), level: r.kind === 'write' ? r.level : COLD, isBanned: false })), Boolean(t.top), now)
  const strut = (width: number, tall = 1) => <Svg source={blankSvg(width, tall)} alt="" width={width} height={tall} />
  const isLong = (name: string) => dot + NAME_GAP_PX + (hasTail ? tail.width : 0) + (name.length + 1) * PX_PER_CHAR > e.props.bodyColumns * PX_PER_CHAR
  return (
    <Box key="trail" position="relative" flexDirection="row">
      <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
        <Svg key="trail-svg" source={trailSvg(g, rows, room, dot, settings.shimmerOn ? heat.commitAt : 0, now)} alt="last files Claude changed" width={280 + dot} height={height} />
      </Box>
      {settings.shimmerOn ? HALOS.map(([key, blur]) => (
        <Box key={key} position="absolute" top={0} left={0} right={0} bottom={0} blur={blur} flexDirection="column">
          {rows.map(r => {
            const color = r.kind === 'write' ? haloInk(g, r.level, key === 'trail-near') : null
            return (
              <Box position="relative" flexGrow={1}>
                {color ? <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="row" alignItems="center">{strut(dot + NAME_GAP_PX)}<Text color={color} wrap="truncate-end">{r.name}</Text><Box flexGrow={1} flexShrink={0} marginLeft={1} />{hasTail ? strut(tail.width) : null}</Box> : null}
              </Box>
            )
          })}
          {empty ? <Box flexGrow={empty} /> : null}
        </Box>
      )) : null}
      {strut(1, height)}
      <Box position="relative" flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
        {rows.map(r => (
          <Box key={`trail:${r.id}`} position="relative" flexGrow={1}>
            <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="row" alignItems="center">
              {strut(dot + NAME_GAP_PX - 1)}
              <Box flexShrink={isLong(r.name) ? 1 : 0} overflow="hidden"><Text color={r.ink} wrap="truncate-end">{r.name}</Text></Box>
              <Box marginLeft={1} flexShrink={1} overflow="hidden"><Text {...mutedText} size="footnote" wrap="truncate-start">{isLong(r.name) ? '' : r.folder}</Text></Box>
            </Box>
          </Box>
        ))}
        {empty ? <Box flexGrow={empty} /> : null}
        {litNames(c, 'lit:trail', dot + NAME_GAP_PX - 1, room, lights, !lit, e.props.bodyColumns * PX_PER_CHAR - (hasTail ? tail.width : 0), 1)}
      </Box>
      {hasTail ? <Box position="relative" flexShrink={0}><Svg key="trail-tail" source={tail.source} alt={rows.map(r => `${r.name} +${r.added} −${r.removed}`).join(', ')} width={tail.width} height={rows.length * ROW_PX} /></Box> : null}
      <Box {...FILL} flexDirection="column">
        <Box flexGrow={rows.length} position="relative">
          <Client key="hit:trail" module="./hit.tsx" props={{ base: '', ids: rows.map(r => r.id), keys: false } satisfies HitProps} width="100%" height="100%" />
        </Box>
        {empty ? <Box flexGrow={empty} /> : null}
      </Box>
    </Box>
  )
}
