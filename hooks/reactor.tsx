import type { Look } from './look'
import type { Layout } from './layout'
import type { Toolbar } from './toolbar'
import { chargeAt, COLD, comboNow, focusAt, heat, latestWrite, rolled, warmest } from './heat'
import { blankSvg, comboSvg, countSvg, echoInk, emberInk, haloInk, heatInk, litInk, litTicks, POUR_MS, reactorSvg, RING_PX, tailSvg, tallySvg, trailSvg, washSvg } from './glow'
import { settings } from './state'
import { dirname, inside, relative } from './tree'
import { ROW_PX } from './svg'
import type { HitProps } from './hit'
import { ECHO_POWER, ECHO_STEP_MS, litNames, WAVE_MS, WAVE_STEP_MS } from './litname'

const BEST_MIN = 3
const TALLY_PX = 28
const PX_PER_CHAR = 8
const DOT_PX = 24
const DOT_IN_BAND_PX = 16
const NAME_GAP_PX = 14
const HALOS = [['trail-far', 0.7], ['trail-near', 0.2]] as const

export function reactorBar(c: Look & Layout & Toolbar) {
  const { t, g, Box, Text, Svg, now, totals, mutedText } = c
  if (!Svg) return null
  const write = settings.shimmerOn ? latestWrite(t.root, now) : null
  const changed = t.top ? (t.counts[t.root] ?? [0, 0, 0]).reduce((sum, n) => sum + n, 0) : t.touched.filter(p => inside(t.root, p)).length
  const charge = chargeAt(t.root, now)
  const combo = comboNow(now)
  const isMoving = settings.shimmerOn
  const commitAt = isMoving ? heat.commitAt : 0
  const lapAt = isMoving ? heat.milestoneAt : 0
  const ring = rolled(`ring ${t.root}`, litTicks(charge), now)
  const b = t.branch
  const tally = tallySvg(g, settings.shimmerOn ? rolled(`lines ${t.root}`, totals[0], now) : { from: totals[0], to: totals[0], at: 0 }, totals[1], Boolean(write), now)
  const pill = combo > 1 && settings.shimmerOn ? comboSvg(g, combo, heat.comboAt, lapAt, now) : null
  return (
    <Box key="reactor" position="relative" flexDirection="row" alignItems="center">
      <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
        <Svg key="wash" source={washSvg(g, charge, commitAt, now)} alt="" width={1200} height={RING_PX} />
      </Box>
      <Box position="relative" flexShrink={0}>
        <Svg key="ring" source={reactorSvg(g, { charge, ring: isMoving ? ring : { ...ring, at: 0 }, wroteAt: write?.at ?? 0, commitAt, lapAt, now })} alt={`${changed} ${changed === 1 ? 'file' : 'files'} ${t.top ? 'changed' : 'touched'}`} width={RING_PX} height={RING_PX} />
        <Box position="absolute" top={0} left={0}><Svg key="count" source={countSvg(g, changed)} alt="" width={RING_PX} height={RING_PX} /></Box>
      </Box>
      <Box position="relative" flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
        {t.top ? (
          <Box flexDirection="column" paddingLeft={1}>
            <Svg key="tally" source={tally.source} alt={`${totals[0]} lines added, ${totals[1]} removed`} width={tally.width} height={TALLY_PX} />
            <Text {...mutedText} size="footnote" wrap="truncate-end">
              {b ? `${changed ? 'on' : 'clean on'} ${b.head}` : changed ? 'uncommitted' : 'clean'}
              {b?.upstream && b.ahead ? <Text color={g.commit}>{`  ↑${b.ahead}`}</Text> : null}
              {b?.upstream && b.behind ? <Text color={g.warn}>{`  ↓${b.behind}`}</Text> : null}
            </Text>
          </Box>
        ) : trailRows(c, DOT_IN_BAND_PX) ?? <Box paddingLeft={1}><Text {...mutedText} size="footnote">no edits yet</Text></Box>}
      </Box>
      {pill ? (
        <Box key="combo" position="relative" flexShrink={0} paddingRight={0.5}><Svg key="combo-svg" source={pill.source} alt={`${combo} edits in a row`} width={pill.width} height={28} /></Box>
      ) : heat.best >= BEST_MIN ? (
        <Box key="best" position="relative" flexShrink={0} paddingRight={1}><Text {...mutedText} size="footnote" tabular>{`best ×${heat.best}`}</Text></Box>
      ) : null}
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
    isStrong: r.level === 0,
    at: lit ? lit.at + POUR_MS + Math.abs(row - litIndex) * ECHO_STEP_MS : heat.commitAt + row * WAVE_STEP_MS,
    power: lit && row !== litIndex ? ECHO_POWER : 1,
  })).filter(({ row }) => (lit ? row === litIndex || (heat.isBusy && rows[row]?.kind === 'write' && (rows[row]?.level ?? COLD) <= 1) : isWave && rows[row]?.kind === 'commit'))
  const most = Math.max(1, ...rows.map(r => r.added + r.removed))
  const tail = tailSvg(g, rows.map(r => ({ added: r.added, removed: r.removed, metric: '', metricInk: '', label: '', labelInk: '', share: Math.log1p(r.added + r.removed) / Math.log1p(most), level: r.kind === 'write' ? r.level : COLD, isBanned: false })), Boolean(t.top), now)
  const strut = (width: number, tall = 1) => <Svg source={blankSvg(width, tall)} alt="" width={width} height={tall} />
  const isLong = (name: string) => dot + NAME_GAP_PX + (t.top ? tail.width : 0) + (name.length + 1) * PX_PER_CHAR > e.props.bodyColumns * PX_PER_CHAR
  const weight = (level: number) => (level === 0 ? 'semibold' as const : 'regular' as const)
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
                {color ? <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="row" alignItems="center">{strut(dot + NAME_GAP_PX)}<Text color={color} weight={weight(r.level)} wrap="truncate-end">{r.name}</Text><Box flexGrow={1} flexShrink={0} marginLeft={1} />{t.top ? strut(tail.width) : null}</Box> : null}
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
              <Box flexShrink={isLong(r.name) ? 1 : 0} overflow="hidden"><Text color={r.ink} weight={weight(r.level)} wrap="truncate-end">{r.name}</Text></Box>
              <Box marginLeft={1} flexShrink={1} overflow="hidden"><Text {...mutedText} size="footnote" wrap="truncate-start">{isLong(r.name) ? '' : r.folder}</Text></Box>
            </Box>
          </Box>
        ))}
        {empty ? <Box flexGrow={empty} /> : null}
        {litNames(c, 'lit:trail', dot + NAME_GAP_PX - 1, room, lights, !lit, e.props.bodyColumns * PX_PER_CHAR - (t.top ? tail.width : 0), 1)}
      </Box>
      {t.top ? <Box position="relative" flexShrink={0}><Svg key="trail-tail" source={tail.source} alt={rows.map(r => `${r.name} +${r.added} −${r.removed}`).join(', ')} width={tail.width} height={rows.length * ROW_PX} /></Box> : null}
      <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column">
        <Box flexGrow={rows.length} position="relative">
          <Client key="hit:trail" module="./hit.tsx" props={{ base: '', ids: rows.map(r => r.id), keys: false } satisfies HitProps} width="100%" height="100%" />
        </Box>
        {empty ? <Box flexGrow={empty} /> : null}
      </Box>
    </Box>
  )
}
