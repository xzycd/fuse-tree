import type { Look } from './look'
import type { Layout } from './layout'
import type { Toolbar } from './toolbar'
import { chargeAt, COMBO_MS, comboNow, heat, latestWrite, rolled } from './heat'
import { comboSvg, reactorSvg, tallySvg, washSvg } from './glow'
import { settings } from './state'
import { inside } from './tree'
import { DESK } from './svg'

const BEST_MIN = 3

export function reactorBar(c: Look & Layout & Toolbar) {
  const { t, g, Box, Text, Svg, now, totals, tipText, tipProps, mutedText } = c
  if (!Svg) return null
  const write = settings.shimmerOn ? latestWrite(t.root, now) : null
  const isHot = Boolean(write)
  const changed = t.top ? (t.counts[t.root] ?? [0, 0, 0]).reduce((sum, n) => sum + n, 0) : t.touched.filter(p => inside(t.root, p)).length
  const charge = chargeAt(t.root, now)
  const combo = comboNow(now)
  const b = t.branch
  const tally = tallySvg(g, settings.shimmerOn ? rolled(t.root, totals[0], now) : { from: totals[0], to: totals[0], at: 0 }, isHot, now)
  const pill = combo > 1 && settings.shimmerOn ? comboSvg(g, combo, heat.comboAt, COMBO_MS, now) : null
  const where = b ? ` on ${b.head}` : ''
  const sync = b?.upstream ? `${b.ahead ? `  ↑${b.ahead}` : ''}${b.behind ? `  ↓${b.behind}` : ''}` : ''
  return (
    <Box key="reactor" position="relative" flexDirection="row" alignItems="center">
      <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
        <Svg key="wash" source={washSvg(g, charge, isHot, now)} alt="" width={1200} height={92} />
      </Box>
      <Box position="relative" flexShrink={0}>
        <Svg key="ring" source={reactorSvg(g, { count: changed, charge, isHot, wroteAt: write?.at ?? 0, commitAt: settings.shimmerOn ? heat.commitAt : 0, now })} alt={`${changed} ${changed === 1 ? 'file' : 'files'} ${t.top ? 'changed' : 'touched'}`} width={92} height={92} />
      </Box>
      <Box position="relative" flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
        {t.top ? <Svg key="tally" source={tally.source} alt={`${totals[0]} lines added`} width={tally.width} height={32} /> : null}
        <Box key="reactor-line" flexDirection="row" paddingLeft={1}>
          {tipText ? <Text {...tipProps} wrap="truncate-end">{tipText}</Text> : (
            <Text {...mutedText} wrap="truncate-end">
              {t.top ? <Text color={totals[1] ? DESK.soft : DESK.muted} tabular>{totals[1] ? `−${totals[1]}` : changed ? '−0' : 'clean'}</Text> : 'not a Git repo'}
              {where}
              <Text color={DESK.bright}>{sync}</Text>
            </Text>
          )}
        </Box>
      </Box>
      {pill ? (
        <Box key="combo" position="relative" flexShrink={0}><Svg key="combo-svg" source={pill.source} alt={`${combo} edits in a row`} width={pill.width} height={48} /></Box>
      ) : heat.best >= BEST_MIN ? (
        <Box key="best" position="relative" flexShrink={0} paddingRight={1}><Text {...mutedText} size="footnote" tabular>{`best ×${heat.best}`}</Text></Box>
      ) : null}
    </Box>
  )
}
