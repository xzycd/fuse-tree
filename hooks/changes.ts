import type { EngineInterface } from 'claude-code'
import { detectRepo, refreshGit } from './gitstate'
import { heat } from './heat'
import { tree, vcs } from './state'
import { get } from './store'
import { inside, relative } from './tree'
import { shortPath } from './util'

export const LIST_MAX = 30

const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`
const counted = ([plus, minus]: [number, number]) => [plus ? `+${plus}` : '', minus ? `−${minus}` : ''].filter(Boolean).join(' ')

// The reply is drawn as markdown, so names go in code marks or __init__.py loses its underscores.
function code(name: string): string {
  const flat = name.replace(/[\r\n]+/g, ' ')
  const longest = Math.max(0, ...(flat.match(/`+/g) ?? []).map(run => run.length))
  const fence = '`'.repeat(longest + 1)
  return longest ? `${fence} ${flat} ${fence}` : `${fence}${flat}${fence}`
}

export async function changesText($: EngineInterface): Promise<string> {
  await tree.boot?.catch(() => undefined)
  if (!(await get($)).top) await detectRepo($)
  const before = vcs.dirty
  await refreshGit($)
  const t = await get($)
  const where = code(shortPath(t.root))
  if (t.top && (vcs.dirty === before || vcs.dirty.root !== t.root)) return `git status did not answer in ${where}, so there is no list of changes.`
  const { files, renamed, modules } = vcs.dirty
  const touched = t.touched.filter(id => inside(t.root, id))
  const wordsOf = (id: string) => {
    if (t.git[id] === 'U') return ['conflict']
    if (modules.includes(id)) return ['submodule', files[id] === 'new' ? 'new' : files[id] === 'del' ? 'deleted' : '']
    const kind = files[id] === 'new' ? 'new' : files[id] === 'del' ? 'deleted' : renamed.includes(id) ? 'renamed' : ''
    return [counted(t.diff[id] ?? [0, 0]), kind]
  }
  const latest = heat.trail.slice().sort((x, y) => y.at - x.at).map(x => x.id).filter(id => touched.includes(id))
  const list = t.top ? Object.keys(files).sort() : [...new Set([...latest, ...touched.slice().reverse()])]
  const b = t.top ? t.branch : null
  const head = [
    `${where}:`,
    t.top ? (list.length ? `${many(list.length, 'file')} changed` : 'no changes') : `${many(list.length, 'file')} touched, no git here`,
    b ? `on ${code(b.head)}` : '',
    b?.upstream && b.ahead ? `↑${b.ahead}` : '',
    b?.upstream && b.behind ? `↓${b.behind}` : '',
    t.top ? counted(t.diff[t.root] ?? [0, 0]) : '',
  ]
  const line = (parts: string[]) => parts.filter(Boolean).join(' ')
  const items = list.slice(0, LIST_MAX).map(id => line(['-', code(relative(t.root, id)), ...(t.top ? wordsOf(id) : [])]))
  if (list.length > LIST_MAX) items.push(`- and ${list.length - LIST_MAX} more`)
  return [line(head), ...(items.length ? ['', ...items] : [])].join('\n')
}
