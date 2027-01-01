import type { EngineInterface } from 'claude-code'
import type { FileTree } from '../types'
import { refreshGit } from './gitstate'
import { settleRoot } from './root'
import { vcs } from './state'
import { get } from './store'
import { inside, relative } from './tree'
import { shortPath } from './util'

export const LIST_MAX = 60

const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

export function changesOf(t: FileTree) {
  const files = vcs.dirty.root === t.root ? vcs.dirty.files : {}
  const changed = Object.keys(files).sort()
  const touched = t.touched.filter(id => inside(t.root, id))
  const state = t.top ? [changed.length ? `${many(changed.length, 'file')} changed` : '', t.branch ? `on ${t.branch.head}` : ''].filter(Boolean).join(' ') : `${many(touched.length, 'file')} touched, no git here`
  return { files, changed, touched, state }
}

const counted = ([plus, minus]: [number, number]) => [plus ? `+${plus}` : '', minus ? `−${minus}` : ''].filter(Boolean).join(' ')

export async function changesText($: EngineInterface): Promise<string> {
  await settleRoot($)
  const before = vcs.dirty
  await refreshGit($)
  const t = await get($)
  const where = shortPath(t.root)
  if (t.top && (vcs.dirty === before || vcs.dirty.root !== t.root)) return `git status did not answer in ${where}, so there is no list of changes.`
  const { files, changed, touched, state } = changesOf(t)
  const wordOf = (id: string) => {
    if (t.git[id] === 'U') return 'conflict'
    const kind = files[id] === 'new' ? 'new' : files[id] === 'del' ? 'deleted' : t.git[id] === 'R' ? 'renamed' : ''
    return [counted(t.diff[id] ?? [0, 0]), kind].filter(Boolean).join(' ')
  }
  const list = t.top ? changed : touched.slice().reverse()
  const b = t.branch
  const sync = b?.upstream ? [b.ahead ? `↑${b.ahead}` : '', b.behind ? `↓${b.behind}` : ''] : []
  const head = [`${where}:`, t.top && !changed.length ? 'no changes' : '', state, ...(t.top ? sync : []), t.top ? counted(t.diff[t.root] ?? [0, 0]) : ''].filter(Boolean).join(' ')
  const lines = list.slice(0, LIST_MAX).map(id => [relative(t.root, id), t.top ? wordOf(id) : ''].filter(Boolean).join('  '))
  return [head, ...lines, ...(list.length > LIST_MAX ? [`and ${list.length - LIST_MAX} more`] : [])].join('\n')
}
