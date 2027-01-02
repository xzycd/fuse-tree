import type { EngineInterface } from 'claude-code'
import { dirname, inside, isAbsolute, join, posix } from './tree'
import { type Repo, repoOf, shellPaths } from './work'
import { broad, type Since } from './listing'
import { following, gotoMode, machine, marking, settings, tree, zjump } from './state'
import { homeOf, moveTo } from './root'
import { get } from './store'
import { touched } from './activity'

const QUIET_MS = 10_000
const DWELL_MS = 6_000
const FLIPS = 3
const FLIPS_MS = 60_000
const FLIPS_DWELL_MS = 30_000
const PICK_MS = 120_000
const TOUCH_MS = 20_000
const STALE_MS = 30_000
const GROW = 2
const STATS = 12
const PATHS = 12

const TEMP = /^(\/private)?\/(tmp|var\/folders|var\/tmp)(\/|$)|^\/(dev|proc)(\/|$)|^[A-Za-z]:\/Windows\/Temp(\/|$)/i
const NOISE = /^(Library\/(?!Mobile Documents\/|CloudStorage\/)|AppData\/Local\/Temp(\/|$)|\.(cache|local|Trash)(\/|$)|\.claude\/(projects|plans|todos|tasks)(\/|$))/

const underHome = (path: string): string => (machine.home && path !== machine.home && inside(machine.home, path) ? path.slice(machine.home.length + 1) : '')
const isNoise = (path: string): boolean => TEMP.test(path) || NOISE.test(underHome(path))
const depthOf = (path: string): number => (inside(path, machine.home) ? 0 : (underHome(path) || path).split('/').filter(Boolean).length)

// Two plain folders share a root when it sits close above both and is a project, not the folder that holds every project.
export function sharedFolder(a: string, b: string): string {
  let up = a
  for (let i = 0; i <= GROW; i++) {
    if (inside(up, b)) return i === 0 || depthOf(up) >= 2 ? up : ''
    up = dirname(up)
  }
  return ''
}

// A submodule stays part of the tree that shows it. Its git folder can sit in several places, so the parent's list decides.
async function belongs($: EngineInterface, repo: Repo | null | undefined, to: Repo | null | undefined): Promise<boolean> {
  if (repo?.top === to?.top) return true
  if (!repo || !to || !inside(to.top, repo.top)) return false
  const listed = String(await $.fs.read(join(to.top, '.gitmodules')).catch(() => ''))
  return [...listed.matchAll(/^\s*path\s*=\s*"?(.+?)"?\s*$/gm)].some(m => inside(join(to.top, m[1] ?? ''), repo.top))
}

async function targetOf($: EngineInterface, dir: string, root: string): Promise<{ root: string; isPlain: boolean } | null> {
  const home = await homeOf($)
  const [repo, here, base] = (await Promise.all([dir, root, home.root].map(p => repoOf($, p)))).map(r => (r && !broad(r.top) ? r : null))
  if (inside(root, dir) && (await belongs($, repo, here))) return { root, isPlain: false }
  if (inside(home.root, dir) && (await belongs($, repo, base))) return { root: home.root, isPlain: false }
  if (repo && inside(repo.top, dir)) return { root: repo.top, isPlain: false }
  const near = following.want?.isPlain ? following.want.root : here ? '' : root
  const to = (near && sharedFolder(near, dir)) || dir
  return broad(to) ? null : { root: to, isPlain: true }
}

const isOccupied = (query: string, preview: string): boolean => Boolean(query || preview || marking.marks.length || zjump.on || gotoMode.on)

async function goIfDue($: EngineInterface): Promise<string[] | null> {
  const want = following.want
  if (!want) return null
  const now = await $.clock.now()
  const t = await get($)
  if (now - want.at > STALE_MS) {
    following.want = null
    return null
  }
  const isQuiet = now - following.insideAt >= QUIET_MS
  if (want.writes < 2 && (want.isWeak || !isQuiet)) return null
  if (want.isAgent && !isQuiet) return null
  if (now - following.pickedAt < PICK_MS || now - following.touchedAt < (isOccupied(t.query, t.preview) ? PICK_MS : TOUCH_MS)) return null
  const flips = following.moves.filter(at => now - at < FLIPS_MS)
  if (now - (flips.at(-1) ?? -Infinity) < (flips.length >= FLIPS ? FLIPS_DWELL_MS : DWELL_MS)) return null
  following.want = null
  following.moves = [...flips, now]
  following.insideAt = now
  await moveTo($, want.root)
  return want.paths
}

type Wrote = { dir: string; path?: string; isAgent: boolean; isWeak?: boolean }

async function weigh($: EngineInterface, wrote: Wrote[]): Promise<string[] | null> {
  const session = tree.session
  for (const w of wrote) {
    const { root, top } = await get($)
    if (!root || tree.mode === 'pinned' || (!inside(root, w.dir) && isNoise(w.dir))) continue
    const to = await targetOf($, w.dir, root)
    if (!to || session !== tree.session) continue
    if (to.root === root) {
      following.insideAt = await $.clock.now()
      following.want = null
      continue
    }
    const last = following.want
    const isSame = last !== null && (last.root === to.root || (last.isPlain && to.isPlain && inside(to.root, last.root)))
    following.want = {
      ...to,
      paths: [...(isSame ? last.paths : []), ...(w.path ? [w.path] : [])].slice(-PATHS),
      writes: isSame ? last.writes + 1 : 1,
      at: await $.clock.now(),
      isAgent: w.isAgent && (!isSame || last.isAgent),
      isWeak: w.isAgent || Boolean(w.isWeak) || (to.isPlain && Boolean(top)) || underHome(w.dir).startsWith('.'),
    }
  }
  return goIfDue($)
}

let line: Promise<unknown> = Promise.resolve()

function inLine(run: () => Promise<string[] | null>): Promise<string[] | null> {
  const next = line.then(run).catch(() => null)
  line = next
  return next
}

// Resolves to the files written in the folder the tree moved to, or null when it stayed.
export function followWrites($: EngineInterface, wrote: Wrote[]): Promise<string[] | null> {
  return settings.followWork && wrote.length ? inLine(() => weigh($, wrote)) : Promise.resolve(null)
}

export async function followLater($: EngineInterface): Promise<boolean> {
  const paths = following.want && (await inLine(() => goIfDue($)))
  if (paths?.length) void touched($, paths, 'orange', true)
  return Boolean(paths)
}

// A move still waiting when the turn ends would land while the user is reading.
export function endFollow(): void {
  void inLine(async () => (following.want = null))
}

export async function handled($: EngineInterface): Promise<void> {
  following.touchedAt = await $.clock.now()
}

export function resetFollow(): void {
  Object.assign(following, { want: null, insideAt: -Infinity, pickedAt: -Infinity, touchedAt: -Infinity, moves: [] })
}

// A command's text only suggests where it wrote, so each path it names outside the tree is checked on disk.
export async function shellWrote($: EngineInterface, command: string, cwd: string, since: Since): Promise<{ files: string[]; dirs: string[] }> {
  const { root } = await get($)
  const none = { files: [], dirs: [] }
  if (!settings.followWork || !root || tree.mode === 'pinned') return none
  const named = [...new Set(shellPaths(command, cwd, machine.home, true).map(posix))].filter(p => isAbsolute(p) && !inside(root, p) && !isNoise(p)).slice(0, STATS)
  const seen = await Promise.all(named.map(async path => ({ path, at: await $.fs.stat(path).catch(() => undefined) })))
  const fresh = seen.filter(s => s.at && s.at.mtimeMs >= since.ms)
  return { files: fresh.filter(s => s.at?.kind === 'file').map(s => s.path), dirs: fresh.filter(s => s.at?.kind === 'dir').map(s => s.path) }
}
