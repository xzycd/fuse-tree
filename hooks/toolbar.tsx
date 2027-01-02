import type { EngineInterface } from 'claude-code'
import { type Look, WORDS, DESK_ICON_COLS } from './look'
import type { Layout } from './layout'
import type { Seg } from './rows'
import { guarding, tree, ui, settings, working } from './state'
import { mix } from './glow'
import type { VerbProps } from './verb'
import { autoCollapseOn } from './activity'
import { DESK, rowSvg, STEP_PX, GAP_PX, ROW_PX } from './svg'
import { FILL, ROOT_PRESS } from './consts'
import type { HitProps } from './hit'
import { selectRoot } from './nav'
import { focusPane } from './util'

const VERB_COLS = 12
const VERB_MIN_COLS = 40

const verbShows = (cols: number) => Boolean(working.doing) && settings.shimmerOn && cols >= VERB_MIN_COLS

export function toolbarOf(c: Look & Layout) {
  const { e, t, unicode, desk, theme, gitColors, addColor, accentText, picked } = c
  const totals: [number, number] = t.top ? (t.diff[t.root] ?? [0, 0]) : [0, 0]
  const countSegs = (c: [number, number, number] | undefined): Seg[] => {
    if (!c) return []
    const out: Seg[] = []
    if (c[0] > 0) out.push({ t: ` ?:${c[0]}`, c: gitColors['?'] ?? addColor })
    if (c[1] > 0) out.push({ t: ` M:${c[1]}`, c: gitColors.M ?? 'ansi256(3)' })
    if (c[2] > 0) out.push({ t: ` D:${c[2]}`, c: theme.urgent })
    return out
  }
  const rootCounts = t.top ? countSegs(t.counts[t.root]) : []
  const plainButtons = [
    ...(guarding.outside.length ? [{ id: 'outside', label: `${unicode ? '⚠' : '\u{ea6c}'} ${guarding.outside.length}`, dim: false, hint: `${guarding.outside.length} file${guarding.outside.length === 1 ? '' : 's'} written outside the repo`, icon: 'warning' as const }] : []),
    ...(picked.ids.length ? [{ id: 'unselect', label: unicode ? '⊘' : '\u{eabd}', dim: false, hint: 'clear selection', icon: 'ban' as const }] : []),
    { id: 'up', label: unicode ? '↑' : '\u{f19f3}', dim: true, hint: 'parent folder', icon: 'folder-up-line' as const },
    ...(desk && tree.mode === 'cwd' ? [] : [{ id: 'cwd', label: unicode ? '⌂' : '\u{eb46}', dim: tree.mode !== 'cwd', hint: tree.mode === 'live' && tree.home ? `back to ${tree.home.root.split('/').pop() || tree.home.root}` : 'go to cwd', icon: 'root-folder' as const }]),
    { id: 'hidden', label: unicode ? (t.showHidden ? '⊙' : '○') : t.showHidden ? '\u{ea70}' : '\u{eae7}', dim: !t.showHidden, hint: t.showHidden ? 'hide hidden files' : 'show hidden files', icon: t.showHidden ? ('eye' as const) : ('eye-off' as const) },
    { id: 'touched', label: unicode ? (t.touchedOnly ? '◆' : '◇') : t.touchedOnly ? '\u{eb83}' : '\u{eaf1}', dim: !t.touchedOnly, hint: t.touchedOnly ? 'show every file' : 'show only the files Claude touched', icon: 'filter' as const },
    { id: 'size', label: unicode ? '◫' : '\u{ea90}', dim: t.column === 'date', hint: t.column === 'date' ? (settings.showAge ? 'show sizes' : 'show ages') : t.column === 'size' ? 'show lines of code' : t.column === 'loc' ? 'show file counts' : 'show dates', icon: 'columns' as const },
    { id: 'collapse', label: unicode ? '⊟' : '\u{eac5}', dim: true, hint: t.expanded.length ? 'collapse all' : 'expand all', icon: t.expanded.length ? 'square-minus' as const : 'square-plus' as const },
    ...(desk ? [] : [{ id: 'autocollapse', label: unicode ? '◷' : '\u{ea82}', dim: !autoCollapseOn(), hint: 'auto-collapse opened folders', icon: 'folder-minus' as const }]),
    ...(ui.nativeScroll ? [] : [{ id: 'split', label: unicode ? '⊡' : '\u{eb57}', dim: !t.split, hint: t.split ? 'hide preview' : 'show preview', icon: 'panel' as const }]),
    { id: 'refresh', label: unicode ? '↻' : '\u{eb37}', dim: !ui.reloading, hint: 'reload tree and git', icon: 'refresh' as const },
  ]
  const wordButtons = plainButtons.map(b => ({ ...b, label: b.id === 'outside' ? `outside ${guarding.outside.length}` : (WORDS[b.id] ?? b.label) }))
  const wordWidth = wordButtons.reduce((w, b) => w + b.label.length + 1, 1)
  const buttons = settings.glyphSetting === 'text' && e.props.bodyColumns - wordWidth >= 8 ? wordButtons : plainButtons
  const rootGlyph = unicode ? '■' : t.top === t.root ? '\u{f02a2}' : '\u{e5fe}'
  const header = t.top ? [t.top.split('/').pop() ?? t.top, t.prefix.replace(/\/$/, '')].filter(Boolean).join('/') : t.root.split('/').pop() || t.root
  const toolRoom = e.props.bodyColumns - header.length - (desk && (verbShows(e.props.bodyColumns) || !t.top) ? 4 + VERB_COLS : 4)
  const toolWidth = (list: typeof buttons, gap: number) => list.reduce((w, b) => w + (desk ? DESK_ICON_COLS : [...b.label].length), 0) + gap * Math.max(0, list.length - 1) + 1
  let toolButtons = buttons
  for (const drop of ['autocollapse', 'touched', 'size', 'collapse', 'refresh']) {
    if (toolWidth(toolButtons, 1) <= toolRoom) break
    toolButtons = toolButtons.filter(b => b.id !== drop)
  }
  const toolGap = desk ? 0 : toolWidth(toolButtons, 2) <= toolRoom ? 2 : 1
  const tipButton = buttons.find(b => b.id === ui.hovered)
  const tipText = tipButton?.hint ?? ''
  const tipProps = tipButton && !tipButton.dim ? { color: desk ? accentText : theme.accent } : desk ? { color: DESK.text } : theme.fg ? { color: theme.fg } : {}
  return { totals, rootCounts, toolButtons, toolGap, tipText, tipProps, rootGlyph, header }
}

export type Toolbar = ReturnType<typeof toolbarOf>

export function headerBar($: EngineInterface, c: Look & Toolbar) {
  const { e, t, g, Box, Text, Button, Client, Svg, desk, theme, rowColors, accentInk, mutedInk, button, toolButtons, toolGap, rootGlyph, header } = c
  const doing = verbShows(e.props.bodyColumns) ? working.doing : null
  return (
    desk && Svg ? (
      <Box key="head" flexDirection="row" alignItems="center" marginTop={0.4} marginBottom={0.3} paddingRight={0.375}>
        <Box flexDirection="row" alignItems="center" flexShrink={1} overflow="hidden" position="relative">
          <Svg key="root-icon" source={rowSvg(0, null, t.top === t.root ? 'folder-git' : 'folder-open', e.props.isFocused ? accentInk : mutedInk)} alt="root folder" width={STEP_PX * 2 + GAP_PX} height={ROW_PX} />
          <Text weight="bold" color={DESK.text} wrap="truncate-end">{header}</Text>
          {doing ? (
            <Box flexShrink={0} width={VERB_COLS} height={1.2}><Client key="verb" module="./verb.tsx" props={{ word: doing.word, at: doing.at, seen: doing.seen, isHeld: doing.held > 0, ink: mix(g.mute, g.accent, 0.35), peak: '#ffffff', glow: g.accent } satisfies VerbProps} width="100%" height="100%" /></Box>
          ) : t.top ? null : <Box flexShrink={0} marginLeft={1}><Text color={DESK.muted} size="footnote">no git</Text></Box>}
          <Box {...FILL}>
            <Client key="hit:root" module="./hit.tsx" props={{ id: ROOT_PRESS, keys: false } satisfies HitProps} width="100%" height="100%" />
          </Box>
        </Box>
        <Box flexGrow={1} />
        <Box flexDirection="row" alignItems="center" flexShrink={0}>
          {toolButtons.map(button)}
        </Box>
      </Box>
    ) : (
      <Box flexDirection="row">
        <Box flexDirection="row" flexShrink={1} overflow="hidden" backgroundColor={t.cursor === t.root ? rowColors.activeBg || undefined : undefined}>
          <Button key="root" plain onPress={() => void selectRoot($).then(() => focusPane($, t.root, 'hk-tree'))}>
            <Text color={theme.accent}>{`${rootGlyph} `}</Text>
            <Text bold color={theme.accent}>{header}</Text>
          </Button>
        </Box>
        <Box flexGrow={1} />
        <Box flexDirection="row" gap={toolGap}>
          {toolButtons.map(button)}
          <Text> </Text>
        </Box>
      </Box>
    )
  )
}
