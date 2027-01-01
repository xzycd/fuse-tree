import type { Look } from './look'
import { type Layout, DESK_ROWS } from './layout'
import type { Grid } from './cells'
import type { Columns } from './columns'
import { type Specs, ROWS_BUDGET } from './specs'
import { nodeIcon, nodeWidth, ink, DESK, DESK_GIT, ROW_PX, rowSvg, STEP_PX, GAP_PX } from './svg'
import { type Kind, blankSvg, echoInk, emberInk, haloInk, heatInk, litInk, POUR_MS, pourSvg, sparkTop, cellsOf, tailSvg, treeSvg, typeInk } from './glow'
import { COLD, heat, rolled } from './heat'
import { ECHO_POWER, ECHO_STEP_MS, litNames, WAVE_MS, WAVE_STEP_MS } from './litname'
import { fusesOf } from './fuse'
import { weigh, shortPath } from './util'
import type { HitProps } from './hit'
import { zjump, gotoMode, grep, ui, settings } from './state'
import { gotoRows } from './goto'
import { type GrepHit, grepId } from './grep'
import { dirname } from './tree'
import type { RenderElement } from 'claude-code'

const DESK_TREE_CHARS = 110_000
const GREP_CHARS = 120_000
const GREP_NODES = 1_400
const GLOW_ROWS = 6
const HALOS = [['halo-far', 0.7], ['halo-near', 0.2]] as const
const PX_PER_COL = 8
const LIGHTS = 4
const LIGHT_REACH = 8
const LIGHT_DEPTHS = 3
const DESK_ROW_CHARS = 200
const GREP_ROW_CHARS = 40

export function deskRowsOf(c: Look & Layout & Grid & Columns & Specs) {
  const { Box, Text, Svg, desk, mutedInk, at, from, grepping, drawn, deskFrom, rowParts, grepNote, grepNode, grepName, grepDigits, deskSel } = c
  let deskParts: ReturnType<typeof rowParts>[] = []
  let deskStart = deskFrom
  if (desk && !grepping && !zjump.on && !gotoMode.on && drawn.length) {
    const focusAt = Math.min(drawn.length - 1, Math.max(0, at - from - deskFrom))
    const count = Math.min(DESK_ROWS, drawn.length)
    const start = Math.max(0, Math.min(focusAt - Math.floor(count / 2), drawn.length - count))
    let size = 0
    let lo = focusAt
    let hi = focusAt - 1
    const fits = (k: number) => {
      const node = drawn[k]?.node
      if (!node) return false
      size += node.id.length * 2 + node.name.length * 2 + DESK_ROW_CHARS
      return size <= DESK_TREE_CHARS
    }
    while (hi + 1 < start + count && fits(hi + 1)) hi++
    while (lo > start && fits(lo - 1)) lo--
    deskParts = drawn.slice(lo, hi + 1).map(rowParts)
    deskStart = deskFrom + lo
  }
  const grepRow = (hit: GrepHit, k: number) => (
        <Box key={`grep-row:${grepId(hit)}`} position="relative" flexDirection="row" alignItems="center" backgroundColor={k === grep.sel ? deskSel : undefined}>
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
        </Box>
  )
  const deskGrep: GrepHit[] = []
  if (desk && grepping) {
    let size = 0
    let chars = 0
    let nodes = 0
    for (const hit of grep.rows) {
      const [c, n] = weigh(grepRow(hit, deskGrep.length))
      size += GREP_ROW_CHARS + 7 * grepId(hit).length + hit.text.length
      if (size > ROWS_BUDGET || chars + c > GREP_CHARS || nodes + n > GREP_NODES || deskGrep.length >= DESK_ROWS) break
      chars += c
      nodes += n
      deskGrep.push(hit)
    }
    while (deskGrep.length && !deskGrep[deskGrep.length - 1]?.line) deskGrep.pop()
  }
  if (desk && grepping) ui.deskGrepShown = deskGrep.length
  const deskGrepNote = deskGrep.length < grep.rows.length ? `first ${deskGrep.length} of ${grep.rows.length} rows; keep typing to narrow` : grepNote
  return { deskParts, deskStart, deskGrep, deskGrepNote, grepRow }
}

type DeskRows = ReturnType<typeof deskRowsOf>

export function deskTree(c: Look & Layout & Grid & Columns & Specs & DeskRows) {
  const { t, Box, Text, Client, Svg, mutedText, plainText, theme, tint, deskSel, jumpSel, rows, shown, grepping, metricSpan, metricLabel, jumpWhen, deskGrep, deskGrepNote, grepRow, deskParts, deskStart } = c
  const strut = Svg ? <Svg source={blankSvg(1, ROW_PX)} alt="" width={1} height={ROW_PX} /> : null
  const hits = (ids: string[]) => (
    <Box key="hits" position="absolute" top={0} left={0} right={0} bottom={0}>
      <Client key="hit:tree" module="./hit.tsx" props={hitProps(ids)} width="100%" height="100%" />
    </Box>
  )
  if (grepping) return (
    <Box key="grep-list" position="relative" flexDirection="column">
      {deskGrep.map((hit, k) => grepRow(hit, k))}
      {deskGrepNote ? (
        <Box key="grep-note" position="relative" flexDirection="row" alignItems="center">
          {strut}
          <Text {...mutedText}>{deskGrepNote}</Text>
        </Box>
      ) : null}
      {hits([...deskGrep.map(grepId), ...(deskGrepNote ? [''] : [])])}
    </Box>
  )
  if (gotoMode.on) {
    const gotoShown = gotoRows()
    const gotoMore = gotoMode.names.length - gotoShown.length
    return (
      <Box key="goto-list" position="relative" flexDirection="column">
        {gotoMode.note ? (
          <Box key="goto-note" position="relative" flexDirection="row" alignItems="center">
            {Svg ? <Svg key="goto-note-icon" source={rowSvg(0, null, 'warning', ink(theme.urgent, DESK.urgent))} alt={gotoMode.note} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
            <Text {...tint(theme.urgent)}>{gotoMode.note}</Text>
          </Box>
        ) : null}
        {gotoShown.map((dir, k) => (
          <Box key={`goto:${dir}`} position="relative" flexDirection="row" alignItems="center" backgroundColor={k === gotoMode.sel ? deskSel : undefined}>
            {Svg ? <Svg key={`goto-icon:${dir}`} source={rowSvg(0, null, 'folder', DESK.bright)} alt={`folder ${dir}`} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
            <Box flexGrow={1} flexShrink={1} overflow="hidden"><Text {...plainText} wrap="truncate-end">{dir.slice(dir.lastIndexOf('/') + 1)}</Text></Box>
          </Box>
        ))}
        {gotoShown.length === 0 || gotoMore > 0 ? (
          <Box key="goto-none" position="relative" flexDirection="row" alignItems="center">
            {strut}
            <Text {...mutedText}>{gotoShown.length ? `${gotoMore} more, keep typing` : gotoMode.listed ? 'no matching folder' : ' '}</Text>
          </Box>
        ) : null}
        {hits([...(gotoMode.note ? [''] : []), ...gotoShown, ...(gotoShown.length === 0 || gotoMore > 0 ? [''] : [])])}
      </Box>
    )
  }
  if (zjump.on) return (
    <Box key="jump-list" position="relative" flexDirection="column">
      {zjump.rows.length ? zjump.rows.map((dir, k) => (
        <Box key={`jump:${dir}`} position="relative" flexDirection="row" alignItems="center" overflow="hidden" backgroundColor={k === zjump.sel ? jumpSel : undefined}>
          {Svg ? <Svg key={`jump-icon:${dir}`} source={rowSvg(0, null, 'folder', settings.palette.jump ?? DESK.jump)} alt={`folder ${dir}`} width={STEP_PX * 2 + GAP_PX} height={ROW_PX} /> : null}
          <Box flexShrink={1} overflow="hidden"><Text {...plainText} wrap="truncate-end">{dir.split('/').filter(Boolean).pop() ?? dir}</Text></Box>
          <Box flexGrow={1} flexShrink={3} overflow="hidden" marginLeft={1}><Text {...mutedText} wrap="truncate-start">{shortPath(dirname(dir))}</Text></Box>
          {metricSpan ? <Box width={Math.max(metricSpan, metricLabel.length + 3)} flexShrink={0} flexDirection="row" justifyContent="flex-end"><Text {...mutedText}>{jumpWhen(dir)}</Text></Box> : null}
          <Box width={2} flexShrink={0} />
        </Box>
      )) : (
        <Box key="jump-none" position="relative" flexDirection="row" alignItems="center">
          {strut}
          <Text {...mutedText}>no matching folder</Text>
        </Box>
      )}
      {hits(zjump.rows.length ? zjump.rows : [''])}
    </Box>
  )
  const out: RenderElement[] = rows.length === 0 ? [<Text key="empty" {...mutedText}>{t.touchedOnly && !t.query.trim() ? 'no files Claude touched yet' : 'empty'}</Text>] : []
  if (deskParts.length && Svg) out.push(treeRows(c, Svg, hits))
  if (deskStart > 0) out.unshift(<Text key="above" {...mutedText}>{`  … ${deskStart} rows above, collapse folders or use search`}</Text>)
  const below = shown.length - deskStart - deskParts.length
  if (below > 0) out.push(<Text key="more" {...mutedText}>{`  … ${below} more rows, collapse folders or use search`}</Text>)
  return <Box key="tree" flexDirection="column">{out}</Box>
}

export function hitProps(ids: string[]): HitProps {
  const parts = (ids[0] ?? '').split('/').slice(0, -1)
  while (parts.length && !ids.every(id => id.startsWith(`${parts.join('/')}/`))) parts.pop()
  const base = parts.length ? `${parts.join('/')}/` : ''
  return { base, ids: ids.map(id => id.slice(base.length)) }
}

type Drawn = Look & Layout & Grid & Columns & Specs & DeskRows

function treeRows(c: Drawn, Svg: NonNullable<Look['Svg']>, hits: (ids: string[]) => RenderElement): RenderElement {
  const { e, t, g, now, Box, Text, accentInk, accentText, deskCur, deskCursor, tint, deskParts, widths } = c
  const { fuses, spark } = fusesOf(t.root, deskParts.map(p => p.r), now, settings.shimmerOn)
  const path = new Map<string, { level: number; kind: Kind }>()
  for (const f of fuses) for (const s of f.stops) {
    const id = deskParts[s.row]?.n.id
    if (id && !path.has(id)) path.set(id, f)
  }
  const linesOf = (id: string) => (t.diff[id] ?? [0, 0]).reduce((sum, x) => sum + x, 0)
  const most = Math.max(1, ...deskParts.map(p => (p.n.kind === 'dir' && p.r.open ? 0 : linesOf(p.n.id))))
  const flow = spark && heat.focus ? heat.focus : null
  const litRow = flow && flow.mode !== 'ebb' ? spark?.stops.at(-1)?.row : undefined
  const rows = deskParts.map((p, k) => {
    const isDir = p.n.kind === 'dir'
    const onPath = path.get(p.n.id)
    const { level, kind } = isDir && p.r.open ? onPath ?? { level: COLD, kind: 'write' as const } : p
    const isQuiet = p.isIgnored || p.n.hidden
    const isGone = p.status === 'D' && !isDir
    const held = isDir && !p.r.open ? (t.counts[p.n.id] ?? [0, 0, 0]).reduce((sum, x) => sum + x, 0) : 0
    const isChanged = Boolean(p.status || held) && !isGone
    const isWarm = level < COLD && !(isDir && kind === 'read')
    const color = k === litRow ? litInk(g) : litRow !== undefined && heat.isBusy && kind === 'write' && level <= 1 && !isDir ? echoInk(g, level) : isWarm ? heatInk(g, isDir && kind === 'write' ? Math.min(3, level + 1) : level, kind) : isQuiet || isGone ? DESK.muted : isChanged ? emberInk(g) : DESK.soft
    return { p, k, isDir, onPath, level, kind, isWarm, isQuiet, isGone, held, isChanged, color, lines: isDir && p.r.open ? 0 : linesOf(p.n.id) }
  })
  type Drawable = (typeof rows)[number]
  const nameOf = ({ p, color, level, kind, isDir, isGone }: Drawable) => (
    <Box key={`row:${p.n.id}`} flexGrow={1} flexDirection="row" alignItems="center">
      <Text color={color} weight={level === 0 && kind === 'write' && !isDir ? 'semibold' : 'regular'} strikethrough={isGone || undefined} wrap="truncate-end">
        {p.parts.some(x => x.hit) ? p.parts.map((x, i) => (x.hit ? <Text key={`hl-${i}`} color={accentText} weight="semibold">{x.t}</Text> : x.t)) : p.n.name}
        {p.isLink ? <Text {...tint(p.linkColor)}>{` → `}</Text> : null}
      </Text>
    </Box>
  )
  const runs: Drawable[][] = []
  for (const r of rows) {
    const run = runs[runs.length - 1]
    if (run?.[0]?.p.r.depth === r.p.r.depth) run.push(r)
    else runs.push([r])
  }
  const glowing = settings.shimmerOn ? rows.filter(r => r.kind === 'write' && haloInk(g, r.level) && !(r.isDir && r.p.r.open)).sort((a, b) => a.level - b.level).slice(0, GLOW_ROWS).sort((a, b) => a.k - b.k) : []
  const halo = (key: string, blur: number) => {
    const lit = glowing.map(r => ({ ...r, ink: haloInk(g, r.level, key === 'halo-near') ?? g.accent }))
    if (!lit.length) return null
    const rest = rows.length - 1 - (lit[lit.length - 1]?.k ?? 0)
    return (
      <Box key={key} position="absolute" top={0} left={0} right={0} bottom={0} blur={blur} flexDirection="column">
        {lit.map((r, i) => {
          const gap = r.k - (lit[i - 1]?.k ?? -1) - 1
          return [
            gap ? <Box flexGrow={gap} /> : null,
            <Box position="relative" flexGrow={1}>
              <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="row" alignItems="center">
                <Svg source={blankSvg(nodeWidth(r.p.r.depth), 1)} alt="" width={nodeWidth(r.p.r.depth)} height={1} />
                <Text color={r.ink} weight={r.level === 0 && !r.isDir ? 'semibold' : 'regular'} wrap="truncate-end">{r.p.n.name}</Text>
                <Box flexGrow={1} />
                <Svg source={blankSvg(tail.width, 1)} alt="" width={tail.width} height={1} />
              </Box>
            </Box>,
          ]
        })}
        {rest ? <Box flexGrow={rest} /> : null}
      </Box>
    )
  }
  const isStrong = (r: Drawable) => r.level === 0 && r.kind === 'write' && !r.isDir
  const landAt = (heat.focus?.at ?? now) + POUR_MS
  const isPlain = (r: Drawable) => !r.p.isLink && !r.p.parts.some(x => x.hit)
  const focused = rows.find(r => r.k === litRow)
  const echoes = focused && heat.isBusy ? rows
    .filter(r => r.kind === 'write' && r.level <= 1 && !r.isDir && !r.isGone && r !== focused && Math.abs(r.k - focused.k) <= LIGHT_REACH)
    .sort((a, b) => Math.abs(a.k - focused.k) - Math.abs(b.k - focused.k)) : []
  const sealed = !focused && settings.shimmerOn && now - heat.commitAt < WAVE_MS ? rows.filter(r => r.kind === 'commit' && r.level < 2 && !r.isDir) : []
  const lit = [...(focused ? [focused] : []), ...echoes, ...sealed.filter(r => r.k - (sealed[0]?.k ?? 0) <= LIGHT_REACH)].filter(isPlain).slice(0, LIGHTS)
  const depths = [...new Set(lit.map(r => r.p.r.depth))].slice(0, LIGHT_DEPTHS)
  const lightOf = (r: Drawable) => ({
    row: r.k,
    text: r.p.n.name,
    isStrong: isStrong(r),
    at: focused ? landAt + lit.indexOf(r) * ECHO_STEP_MS : heat.commitAt + lit.indexOf(r) * WAVE_STEP_MS,
    power: focused && r !== focused ? ECHO_POWER : 1,
  })
  const cursor = rows.find(r => r.p.n.id === t.cursor)
  const marked = rows.filter(r => r.p.isPicked || r === cursor)
  const tail = tailSvg(g, rows.map(r => {
    const added = widths['+'] && r.p.cells['+'] ? t.diff[r.p.n.id]?.[0] ?? 0 : 0
    const removed = widths['-'] && r.p.cells['-'] ? t.diff[r.p.n.id]?.[1] ?? 0 : 0
    const share = r.lines && (widths['+'] || widths['-']) ? Math.log1p(r.lines) / Math.log1p(most) : 0
    const isEdited = r.level === 0 && r.kind === 'write'
    const meter = settings.shimmerOn && (r.lines || r.level < COLD) ? rolled(`meter ${r.p.n.id}`, cellsOf(added, removed, share).lit, now) : null
    return {
      added,
      removed,
      share,
      metric: widths.metric ? r.p.cells.metric?.t ?? '' : '',
      metricInk: ink(r.p.cells.metric?.c),
      label: r.isDir ? (r.held ? String(r.held) : '') : r.p.status,
      labelInk: r.isDir ? DESK.soft : DESK_GIT[r.p.status] ?? DESK.urgent,
      level: r.kind === 'write' ? r.level : COLD,
      isBanned: r.p.isIgnored,
      ...(meter && isEdited ? { meter } : {}),
    }
  }), Boolean(t.top) && Boolean(widths['+'] || widths['-']), now)
  const wide = Math.min(1200, Math.ceil(e.props.bodyColumns * PX_PER_COL * 1.2))
  const changed = rows.filter(r => r.lines)
  const says = changed.slice(0, 12).map(r => `${r.p.n.name} ${r.p.cells['+']?.t ?? '+0'} ${r.p.cells['-']?.t ?? '−0'}`).join(', ')
  const drop = spark ? sparkTop(spark.stops) : 0
  const pour = spark && flow ? pourSvg(g, spark.stops, flow.at, flow.mode, flow.isFull) : null
  return (
    <Box key="branches" position="relative" flexDirection="row">
      {marked.map(r => (
        <Box key={`sel:${r.p.n.id}`} position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column">
          {r.k ? <Box flexGrow={r.k} /> : null}
          <Box position="relative" flexGrow={1} backgroundColor={r.p.isPicked ? deskCur : deskCursor}>
            {r === cursor && (e.props.isFocused || !r.p.isPicked) ? <Box key={`bar:${r.p.n.id}`} position="absolute" top={0} left={0} bottom={0} width={0.25} backgroundColor={accentInk} /> : null}
          </Box>
          {r.k < rows.length - 1 ? <Box flexGrow={rows.length - 1 - r.k} /> : null}
        </Box>
      ))}
      <Box key="lanes" position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
        <Svg key="lanes-svg" source={treeSvg(g, wide, rows.map(r => ({
          depth: r.p.r.depth,
          chevron: r.isDir ? (r.p.r.open ? 'open' as const : 'closed' as const) : null,
          icon: r.p.isGuard ? 'x' as const : nodeIcon(r.p.n, r.p.isRepo),
          ink: r.p.isGuard ? DESK.urgent : r.isWarm ? (r.level === 0 && r.kind === 'write' ? DESK.bright : r.color) : typeInk(g, nodeIcon(r.p.n, r.p.isRepo)),
          chevronInk: r.onPath?.kind === 'write' ? DESK.bright : DESK.muted,
          isDim: r.isQuiet && r.level === COLD,
        })), fuses)} alt={`${rows.length} files and folders`} width={wide} height={rows.length * ROW_PX} />
      </Box>
      {pour && spark ? (
        <Box key="fuse" position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden" flexDirection="column">
          {drop ? <Svg key="fuse-drop" source={blankSvg(1, drop * ROW_PX)} alt="" width={1} height={drop * ROW_PX} /> : null}
          <Svg key="fuse-svg" source={pour.source} alt="Claude is editing here" width={pour.width} height={((spark.stops.at(-1)?.row ?? 0) - drop + 2) * ROW_PX} />
        </Box>
      ) : null}
      {HALOS.map(([key, blur]) => halo(key, blur))}
      <Box key="names" position="relative" flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
        {runs.map(run => (
          <Box flexDirection="row">
            <Svg source={blankSvg(nodeWidth(run[0]?.p.r.depth ?? 0), run.length * ROW_PX)} alt="" width={nodeWidth(run[0]?.p.r.depth ?? 0)} height={run.length * ROW_PX} />
            <Box flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">{run.map(nameOf)}</Box>
          </Box>
        ))}
        {depths.map((depth, i) => litNames(c, `lit:tree:${i}`, nodeWidth(depth), rows.length, lit.filter(r => r.p.r.depth === depth).map(lightOf), !focused, e.props.bodyColumns * PX_PER_COL - tail.width))}
      </Box>
      <Box key="tail" position="relative" flexShrink={0}><Svg key="tail-svg" source={tail.source} alt={says ? `lines changed: ${says}${changed.length > 12 ? ` and ${changed.length - 12} more` : ''}` : 'details'} width={tail.width} height={rows.length * ROW_PX} /></Box>
      {hits(rows.map(r => r.p.n.id))}
    </Box>
  )
}
