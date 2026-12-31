import type { Look } from './look'
import { type Layout, DESK_ROWS } from './layout'
import type { Grid } from './cells'
import type { Columns } from './columns'
import { type Specs, ROWS_BUDGET } from './specs'
import { nodeIcon, nodeSvg, nodeWidth, ink, DESK, barSvg, ROW_PX, rowSvg, STEP_PX, GAP_PX, iconSvg } from './svg'
import { blankSvg, guideSvg, heatInk, METER_PX, meterSvg, sparkSvg, sparkTop } from './glow'
import { COLD, heat } from './heat'
import { fusesOf } from './fuse'
import { weigh, shortPath } from './util'
import type { HitProps } from './hit'
import { zjump, gotoMode, grep, ui, settings } from './state'
import { gotoRows } from './goto'
import { type GrepHit, grepId } from './grep'
import { dirname } from './tree'
import type { RenderElement } from 'claude-code'

const DESK_TREE_CHARS = 180_000
const DESK_TREE_NODES = 1_400
const GLOW_MAX = 3
const PX_PER_COL = 8
const DESK_ROW_CHARS = 40

export function deskRowsOf(c: Look & Layout & Grid & Columns & Specs) {
  const { e, t, g, now, Box, Text, Client, Svg, desk, accentInk, accentText, mutedInk, deskCur, deskCursor, deskHover, tint, at, from, grepping, drawn, deskFrom, rowParts, tailCols, widths, grepNote, grepNode, grepName, grepDigits, deskSel } = c
  const most = Math.max(1, ...drawn.map(r => (r.node.kind === 'dir' && r.open ? 0 : (t.diff[r.node.id] ?? [0, 0]).reduce((sum, n) => sum + n, 0))))
  const hasMeter = Boolean(widths['+'] || widths['-'])
  const deskRow = (p: ReturnType<typeof rowParts>, path: ReadonlyMap<string, number>, isBlazing: boolean) => {
    const r = p.r
    const n = p.n
    const isDir = n.kind === 'dir'
    const onPath = path.get(n.id) ?? COLD
    const level = isDir && r.open ? onPath : Math.min(p.level, onPath)
    const isQuiet = p.isIgnored || n.hidden
    const isGone = p.status === 'D' && !isDir
    const lines = (t.diff[n.id] ?? [0, 0]).reduce((sum, x) => sum + x, 0)
    const held = isDir && !r.open ? (t.counts[n.id] ?? [0, 0, 0]).reduce((sum, x) => sum + x, 0) : 0
    const color = level === 0 && isDir ? DESK.bright : level < COLD ? heatInk(g, level) : isQuiet || isGone ? DESK.muted : p.status || held ? DESK.text : DESK.soft
    const iconInk = p.isGuard ? DESK.urgent : level < COLD ? (level === 0 ? DESK.bright : color) : DESK.muted
    const title = p.parts.some(x => x.hit) ? p.parts.map((x, i) => (x.hit ? <Text key={`hl-${i}`} color={accentText} weight="semibold">{x.t}</Text> : x.t)) : n.name
    const label = isDir ? (held ? String(held) : '') : p.status
    return (
      <Box key={`row:${n.id}`} position="relative" flexDirection="row" alignItems="center" backgroundColor={n.id === t.cursor && !p.isPicked ? deskCursor : p.isPicked ? deskCur : undefined} hover={{ backgroundColor: n.id === t.cursor && !p.isPicked ? deskCursor : p.isPicked ? deskCur : deskHover }}>
        {n.id === t.cursor && (e.props.isFocused || !p.isPicked) && Svg ? <Box key={`bar:${n.id}`} position="absolute" top={0} left={0} bottom={0}><Svg source={barSvg(accentInk)} alt="cursor" width={2} height={ROW_PX} /></Box> : null}
        {Svg ? <Svg source={nodeSvg(r.depth, isDir ? (r.open ? 'open' : 'closed') : null, p.isGuard ? 'x' : nodeIcon(n, p.isRepo), iconInk, onPath < COLD ? DESK.bright : DESK.muted, isQuiet && level === COLD)} alt={`${p.isGuard ? 'guarded ' : ''}${isDir ? 'folder' : n.kind === 'link' ? 'link' : 'file'} ${n.name}`} width={nodeWidth(r.depth)} height={ROW_PX} /> : null}
        <Box position="relative" flexGrow={p.isLink ? 0 : 1} flexShrink={1} overflow="hidden">
          {isBlazing ? <Box key="glow" position="absolute" top={0} left={0} blur={0.8}><Text color={accentInk} weight="semibold" wrap="truncate-end">{n.name}</Text></Box> : null}
          <Box position="relative"><Text color={color} weight={level === 0 ? 'semibold' : 'regular'} strikethrough={isGone || undefined} wrap="truncate-end">{title}</Text></Box>
        </Box>
        {p.isLink ? <Text {...tint(p.linkColor)}>{` → `}</Text> : null}
        {p.isLink ? <Box flexGrow={1} /> : null}
        {tailCols(p.cells, 'tail', ['+', '-'])}
        {hasMeter && Svg ? <Box key="meter" width={METER_PX / PX_PER_COL + 0.5} flexShrink={0} flexDirection="row" justifyContent="flex-end">{lines && !(isDir && r.open) ? <Svg source={meterSvg(g, Math.log1p(lines) / Math.log1p(most), level, settings.shimmerOn ? now - (heat.touches.get(n.id)?.at ?? 0) : Infinity)} alt={`${lines} lines changed`} width={METER_PX} height={ROW_PX} /> : null}</Box> : null}
        {tailCols(p.cells, 'tail', ['metric'])}
        <Box width={Math.max(2, label.length + 1)} flexShrink={0} flexDirection="row" justifyContent="flex-end" alignItems="center">
          {label ? <Text color={p.status === 'D' || p.status === 'U' ? DESK.urgent : level < COLD ? color : p.status ? DESK.soft : DESK.muted} size="footnote" tabular>{label}</Text> : p.isIgnored && Svg ? <Svg source={iconSvg('ban', mutedInk, 10)} alt="ignored by git" width={10} height={10} /> : null}
        </Box>
        <Box width={1} flexShrink={0} />
        <Box position="absolute" top={0} left={0} right={0} bottom={0}>
          <Client key={`hit:${n.id}`} module="./hit.tsx" props={{ id: n.id } satisfies HitProps} width="100%" height="100%" />
        </Box>
      </Box>
    )
  }

  const deskParts: ReturnType<typeof rowParts>[] = []
  let deskStart = deskFrom
  if (desk && !grepping && !zjump.on && !gotoMode.on && drawn.length) {
    const parts = new Map<number, ReturnType<typeof rowParts>>()
    const part = (k: number) => {
      const known = parts.get(k)
      if (known) return known
      const made = rowParts(drawn[k] as (typeof drawn)[number])
      parts.set(k, made)
      return made
    }
    let chars = 0
    let nodes = 0
    const fits = (k: number) => {
      const [c, n] = weigh(deskRow(part(k), new Map(), false))
      if (chars + c > DESK_TREE_CHARS || nodes + n > DESK_TREE_NODES) return false
      chars += c
      nodes += n
      return true
    }
    const focusAt = Math.min(drawn.length - 1, Math.max(0, at - from - deskFrom))
    let lo = focusAt
    let hi = focusAt - 1
    let down = true
    let up = true
    while (hi - lo + 1 < DESK_ROWS && (down || up)) {
      if (down) down = hi + 1 < drawn.length && fits(hi + 1) ? (hi++, true) : false
      if (up && hi - lo + 1 < DESK_ROWS && hi >= lo) up = lo - 1 >= 0 && fits(lo - 1) ? (lo--, true) : false
      if (hi < lo) break
    }
    for (let k = lo; k <= hi; k++) deskParts.push(part(k))
    deskStart = deskFrom + lo
  }
  const grepRow = (hit: GrepHit, k: number) => (
        <Box key={`grep-row:${grepId(hit)}`} position="relative" flexDirection="row" alignItems="center" backgroundColor={k === grep.sel ? deskSel : undefined} hover={{ backgroundColor: k === grep.sel ? deskSel : deskHover }}>
          {hit.line ? <Box key={`grep-line:${grepId(hit)}`} flexDirection="row" alignItems="center" flexGrow={1} flexShrink={1} overflow="hidden">
            {Svg ? <Svg key={`grep-guide:${grepId(hit)}`} source={rowSvg(1, null, null, mutedInk)} alt={`line ${hit.line}`} width={STEP_PX * 3 + GAP_PX} height={ROW_PX} /> : null}
            <Text color={DESK.muted} tabular mono>{`${String(hit.line).padStart(grepDigits)} `}</Text>
            <Box flexGrow={1} flexShrink={1} overflow="hidden"><Text color={DESK.soft} mono wrap="truncate-end">{hit.text}</Text></Box>
          </Box> : <Box key={`grep-file:${grepId(hit)}`} flexDirection="row" alignItems="center" flexGrow={1} flexShrink={1} overflow="hidden">
            {Svg ? <Svg key={`grep-icon:${grepId(hit)}`} source={rowSvg(0, null, nodeIcon(grepNode(hit.path), false), mutedInk)} alt={`file ${grepName(hit.path)}`} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
            <Box flexGrow={1} flexShrink={1} overflow="hidden"><Text color={DESK.text} weight="semibold" wrap="truncate-start">{grepName(hit.path)}</Text></Box>
            <Text color={DESK.muted} tabular>{hit.text}</Text>
            <Box width={2} flexShrink={0} />
          </Box>}
          <Box position="absolute" top={0} left={0} right={0} bottom={0}>
            <Client key={`hit:${grepId(hit)}`} module="./hit.tsx" props={{ id: grepId(hit) } satisfies HitProps} width="100%" height="100%" />
          </Box>
        </Box>
  )
  const deskGrep: GrepHit[] = []
  if (desk && grepping) {
    let size = 0
    let chars = 0
    let nodes = 0
    for (const hit of grep.rows) {
      const [c, n] = weigh(grepRow(hit, deskGrep.length))
      size += DESK_ROW_CHARS + 7 * grepId(hit).length + hit.text.length
      if (size > ROWS_BUDGET || chars + c > DESK_TREE_CHARS || nodes + n > DESK_TREE_NODES || deskGrep.length >= DESK_ROWS) break
      chars += c
      nodes += n
      deskGrep.push(hit)
    }
    while (deskGrep.length && !deskGrep[deskGrep.length - 1]?.line) deskGrep.pop()
  }
  if (desk && grepping) ui.deskGrepShown = deskGrep.length
  const deskGrepNote = deskGrep.length < grep.rows.length ? `first ${deskGrep.length} of ${grep.rows.length} rows; keep typing to narrow` : grepNote
  return { deskRow, deskParts, deskStart, deskGrep, deskGrepNote, grepRow }
}

type DeskRows = ReturnType<typeof deskRowsOf>

export function deskTree(c: Look & Layout & Columns & Specs & DeskRows) {
  const { e, t, g, now, Box, Text, Client, Svg, mutedText, plainText, theme, tint, deskSel, deskHover, jumpSel, rows, shown, grepping, metricSpan, metricLabel, jumpWhen, deskGrep, deskGrepNote, grepRow, deskRow, deskParts, deskStart } = c
  if (grepping) return (
    <Box key="grep-list" flexDirection="column">
      {deskGrep.map((hit, k) => grepRow(hit, k))}
      {deskGrepNote ? (
        <Box key="grep-note" position="relative" flexDirection="row" alignItems="center">
          <Text {...mutedText}>{deskGrepNote}</Text>
          <Box position="absolute" top={0} left={0} right={0} bottom={0}>
            <Client key="hit:grep-note" module="./hit.tsx" props={{ id: '' } satisfies HitProps} width="100%" height="100%" />
          </Box>
        </Box>
      ) : null}
    </Box>
  )
  if (gotoMode.on) {
    const gotoShown = gotoRows()
    const gotoMore = gotoMode.names.length - gotoShown.length
    return (
      <Box key="goto-list" flexDirection="column">
        {gotoMode.note ? (
          <Box key="goto-note" position="relative" flexDirection="row" alignItems="center">
            {Svg ? <Svg key="goto-note-icon" source={rowSvg(0, null, 'warning', ink(theme.urgent, DESK.urgent))} alt={gotoMode.note} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
            <Text {...tint(theme.urgent)}>{gotoMode.note}</Text>
            <Box position="absolute" top={0} left={0} right={0} bottom={0}>
              <Client key="hit:goto-note" module="./hit.tsx" props={{ id: '' } satisfies HitProps} width="100%" height="100%" />
            </Box>
          </Box>
        ) : null}
        {gotoShown.map((dir, k) => (
          <Box key={`goto:${dir}`} position="relative" flexDirection="row" alignItems="center" backgroundColor={k === gotoMode.sel ? deskSel : undefined} hover={{ backgroundColor: k === gotoMode.sel ? deskSel : deskHover }}>
            {Svg ? <Svg key={`goto-icon:${dir}`} source={rowSvg(0, null, 'folder', DESK.bright)} alt={`folder ${dir}`} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
            <Box flexGrow={1} flexShrink={1} overflow="hidden"><Text {...plainText} wrap="truncate-end">{dir.slice(dir.lastIndexOf('/') + 1)}</Text></Box>
            <Box position="absolute" top={0} left={0} right={0} bottom={0}>
              <Client key={`hit:${dir}`} module="./hit.tsx" props={{ id: dir } satisfies HitProps} width="100%" height="100%" />
            </Box>
          </Box>
        ))}
        {gotoShown.length === 0 || gotoMore > 0 ? (
          <Box key="goto-none" position="relative" flexDirection="row" alignItems="center">
            <Text {...mutedText}>{gotoShown.length ? `${gotoMore} more, keep typing` : gotoMode.listed ? 'no matching folder' : ' '}</Text>
            <Box position="absolute" top={0} left={0} right={0} bottom={0}>
              <Client key="hit:goto-none" module="./hit.tsx" props={{ id: '' } satisfies HitProps} width="100%" height="100%" />
            </Box>
          </Box>
        ) : null}
      </Box>
    )
  }
  if (zjump.on) return (
    <Box key="jump-list" flexDirection="column">
      {zjump.rows.length ? zjump.rows.map((dir, k) => (
        <Box key={`jump:${dir}`} position="relative" flexDirection="row" alignItems="center" overflow="hidden" backgroundColor={k === zjump.sel ? jumpSel : undefined} hover={{ backgroundColor: k === zjump.sel ? jumpSel : deskHover }}>
          {Svg ? <Svg key={`jump-icon:${dir}`} source={rowSvg(0, null, 'folder', settings.palette.jump ?? DESK.jump)} alt={`folder ${dir}`} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
          <Box flexShrink={1} overflow="hidden"><Text {...plainText} wrap="truncate-end">{dir.split('/').filter(Boolean).pop() ?? dir}</Text></Box>
          <Box flexGrow={1} flexShrink={3} overflow="hidden" marginLeft={1}><Text {...mutedText} wrap="truncate-start">{shortPath(dirname(dir))}</Text></Box>
          {metricSpan ? <Box width={Math.max(metricSpan, metricLabel.length + 3)} flexShrink={0} flexDirection="row" justifyContent="flex-end"><Text {...mutedText}>{jumpWhen(dir)}</Text></Box> : null}
          <Box width={2} flexShrink={0} />
          <Box position="absolute" top={0} left={0} right={0} bottom={0}>
            <Client key={`hit:${dir}`} module="./hit.tsx" props={{ id: dir } satisfies HitProps} width="100%" height="100%" />
          </Box>
        </Box>
      )) : (
        <Box key="jump-none" position="relative" flexDirection="row" alignItems="center">
          <Text {...mutedText}>no matching folder</Text>
          <Box position="absolute" top={0} left={0} right={0} bottom={0}>
            <Client key="hit:jump-none" module="./hit.tsx" props={{ id: '' } satisfies HitProps} width="100%" height="100%" />
          </Box>
        </Box>
      )}
    </Box>
  )
  const out: RenderElement[] = rows.length === 0 ? [<Text key="empty" {...mutedText}>{t.touchedOnly && !t.query.trim() ? 'no files Claude touched yet' : 'empty'}</Text>] : []
  const { fuses, spark } = fusesOf(t.root, deskParts.map(p => p.r), now, settings.shimmerOn)
  const path = new Map<string, number>()
  for (const f of fuses) for (const s of f.stops) {
    const id = deskParts[s.row]?.n.id
    if (id) path.set(id, Math.min(path.get(id) ?? COLD, f.level))
  }
  const blazing = new Set(settings.shimmerOn ? fuses.filter(f => f.level === 0).slice(0, GLOW_MAX).map(f => f.id) : [])
  const wide = Math.min(1200, Math.ceil(e.props.bodyColumns * PX_PER_COL * 1.2))
  if (deskParts.length) out.push(
    <Box key="branches" position="relative" flexDirection="column">
      {Svg ? (
        <Box key="lanes" position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
          <Svg key="lanes-svg" source={guideSvg(g, wide, deskParts.map(p => p.r), fuses.filter(f => f !== spark))} alt="" width={wide} height={deskParts.length * ROW_PX} />
        </Box>
      ) : null}
      {Svg && spark ? (
        <Box key="fuse" position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden" flexDirection="column">
          {sparkTop(spark.stops) ? <Svg key="fuse-drop" source={blankSvg(sparkTop(spark.stops) * ROW_PX)} alt="" width={1} height={sparkTop(spark.stops) * ROW_PX} /> : null}
          <Svg key="fuse-svg" source={sparkSvg(g, wide, spark.stops, now)} alt="Claude is editing here" width={wide} height={((spark.stops.at(-1)?.row ?? 0) - sparkTop(spark.stops) + 2) * ROW_PX} />
        </Box>
      ) : null}
      {deskParts.map(p => deskRow(p, path, blazing.has(p.n.id)))}
    </Box>,
  )
  if (deskStart > 0) out.unshift(<Text key="above" {...mutedText}>{`  … ${deskStart} rows above, collapse folders or use search`}</Text>)
  const below = shown.length - deskStart - deskParts.length
  if (below > 0) out.push(<Text key="more" {...mutedText}>{`  … ${below} more rows, collapse folders or use search`}</Text>)
  return <Box key="tree" flexDirection="column">{out}</Box>
}
