import type { EngineInterface, RenderElement, RenderInputOf } from 'claude-code'
import { COLD, comboNow, coolDown, heat, warmest } from './heat'
import { emberInk, heatInk, type Kind, mix } from './glow'
import { refreshGit } from './gitstate'
import { chosenGlow } from './look'
import { watchFrame } from './redraw'
import { ui, vcs } from './state'
import { get } from './store'
import { dirname, inside, relative } from './tree'

export type PhoneEvent = RenderInputOf<'Pane', 'mobile'>

export const PHONE_FILES = 60
const SHADES = [0.7, 0.82, 0.9]
const COUNT_COLS = 5

type Row = { id: string; name: string; level: number; kind: Kind }

let askedFor = ''

const nameOf = (id: string) => id.slice(id.lastIndexOf('/') + 1)
const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

export async function renderPhone($: EngineInterface, e: PhoneEvent): Promise<RenderElement> {
  await watchFrame($)
  if (!ui.hasPhone) {
    ui.hasPhone = true
    void coolDown($)
  }
  const { Box, Text } = $.ui.resolve(e)
  const [t, g, now] = await Promise.all([get($), chosenGlow($), $.clock.now()])
  if (t.top && vcs.dirty.root !== t.root && askedFor !== t.root) {
    askedFor = t.root
    void refreshGit($)
  }
  const files = vcs.dirty.root === t.root ? vcs.dirty.files : {}
  const changed = Object.keys(files).sort()
  const shown = changed.slice(0, PHONE_FILES)
  const [added, removed] = t.diff[t.root] ?? [0, 0]
  const combo = comboNow(now)
  const b = t.branch
  const folderOf = (id: string) => {
    const folder = relative(t.root, dirname(id))
    return folder === '.' ? '' : folder
  }
  const rowOf = (id: string): Row => ({ id, name: nameOf(id), ...warmest(id, false, now) })
  const last = heat.trail.filter(x => inside(t.root, x.id)).map(x => rowOf(x.id))
  const isHot = (r: Row) => r.level < COLD
  const isShaded = (r: Row) => r.kind === 'write' && r.level < SHADES.length
  const quietOn = (r: Row) => (isShaded(r) ? mix(g.mute, g.text, 0.5) : g.mute)
  const inkOf = (r: Row) => (files[r.id] === 'del' ? quietOn(r) : isHot(r) ? heatInk(g, r.level, r.kind) : emberInk(g))
  const shadeOf = (r: Row) => (isShaded(r) ? { backgroundColor: mix(g.accent, g.ink, SHADES[r.level] ?? 1) } : {})
  const count = (text: string, color: string) => (
    <Box minWidth={COUNT_COLS} flexShrink={0} flexDirection="row" justifyContent="flex-end"><Text color={color} size="footnote" tabular>{text}</Text></Box>
  )
  const nameLine = (r: Row) => {
    const [plus, minus] = t.diff[r.id] ?? [0, 0]
    return (
      <Box flexDirection="row" alignItems="center" gap="sm">
        <Box flexGrow={1} flexShrink={1}>
          <Text color={inkOf(r)} weight={r.level === 0 && r.kind === 'write' ? 'semibold' : 'regular'} strikethrough={files[r.id] === 'del' || undefined} wrap="truncate-middle" maxLines={1}>{r.name}</Text>
        </Box>
        {t.git[r.id] === 'U' ? count('conflict', g.warn) : plus || minus ? count(plus ? `+${plus}` : '', g.add) : files[r.id] === 'new' ? count('new', g.add) : null}
        {t.git[r.id] !== 'U' && (plus || minus) ? count(minus ? `−${minus}` : '', isShaded(r) ? mix(g.del, g.text, 0.3) : g.del) : null}
      </Box>
    )
  }
  const heading = (key: string, text: string) => (
    <Box key={key} paddingX="md" paddingTop="lg" paddingBottom="xs"><Text color={g.mute} size="footnote" weight="semibold">{text}</Text></Box>
  )
  const touched = t.touched.filter(id => inside(t.root, id)).length
  const state = t.top ? [changed.length ? `${many(changed.length, 'file')} changed` : '', b ? `on ${b.head}` : ''].filter(Boolean).join(' ') : `${many(touched, 'file')} touched, no git here`
  return (
    <Box flexDirection="column" minHeight={Math.max(1, e.props.scroll?.bodyRows ?? 1)} backgroundColor={g.ink} paddingY="md">
      <Box key="phone-head" flexDirection="row" alignItems="center" paddingX="md" gap="sm">
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          {t.top ? (
            <Box key="phone-lines">
              <Text size="title" weight="bold" color={g.text} tabular>
                {changed.length ? <Text color={g.add}>+</Text> : null}{changed.length ? added : 'No changes'}{changed.length && removed ? <Text size="body" weight="medium" color={g.del}>{`  −${removed}`}</Text> : null}
              </Text>
            </Box>
          ) : null}
          <Box key="phone-state">
            <Text size="footnote" color={g.mute}>
              {state}
              {b?.upstream && b.ahead ? <Text color={g.commit}>{`  ↑${b.ahead}`}</Text> : null}
              {b?.upstream && b.behind ? <Text color={g.warn}>{`  ↓${b.behind}`}</Text> : null}
            </Text>
          </Box>
        </Box>
        {combo > 1 ? <Box key="phone-chain" flexShrink={0} paddingX="sm" borderStyle="round" borderColor={g.accent} backgroundColor={g.accent}><Text color={g.ink} weight="bold" tabular>{`×${combo}`}</Text></Box> : null}
      </Box>
      {last.length ? heading('phone-last', 'Last files') : null}
      {last.map((r, i) => (
        <Box key={`phone-last-${i}`} flexDirection="row" paddingX="md" paddingY="xs" gap="sm" {...shadeOf(r)}>
          <Box flexShrink={0}>{r.kind === 'commit' && isHot(r) ? <Text color={g.commit}>✓</Text> : <Text color={isHot(r) ? mix(g.accent, g.mute, r.level / COLD) : g.mute}>●</Text>}</Box>
          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            {nameLine(r)}
            {folderOf(r.id) ? <Text color={quietOn(r)} size="footnote" wrap="truncate-start" maxLines={1}>{folderOf(r.id)}</Text> : null}
          </Box>
        </Box>
      ))}
      {shown.length ? heading('phone-changed', 'Changed files') : null}
      {[...new Set(shown.map(folderOf))].map(folder => (
        <Box key={`phone-folder-${folder}`} flexDirection="column" paddingBottom="sm">
          {folder ? <Box paddingX="md" paddingY="xs"><Text color={shown.some(id => folderOf(id) === folder && rowOf(id).kind === 'write' && isHot(rowOf(id))) ? g.head : g.mute} size="footnote" wrap="truncate-start" maxLines={1}>{`${folder}/`}</Text></Box> : null}
          {shown.filter(id => folderOf(id) === folder).map(rowOf).map(r => (
            <Box key={`phone-file-${r.id}`} flexDirection="column" paddingLeft={folder ? 'xl' : 'md'} paddingRight="md" paddingY="xs" {...shadeOf(r)}>{nameLine(r)}</Box>
          ))}
        </Box>
      ))}
      {changed.length > shown.length ? <Box paddingX="md"><Text color={g.mute} size="footnote">{`and ${changed.length - shown.length} more`}</Text></Box> : null}
      {last.length || shown.length ? null : <Box key="phone-empty" paddingX="md" paddingTop="lg"><Text color={g.mute}>Files show up here when Claude edits them.</Text></Box>}
    </Box>
  )
}
