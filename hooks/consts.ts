export const PANE = 'fuse-tree'
export const BRANCH_ROW = '#branch'
export const DOUBLE_MS = 450
export const SPIN_MS = 400
export const OUTSIDE = 'writes outside the repo'
export const ROOT_PRESS = '\u0000root'
// A box laid over its parent. The desktop app lets a Client fill its box only under a numeric height; without one it shrinks to one line.
export const FILL = { position: 'absolute', top: 0, left: 0, right: 0, height: 0.1, minHeight: '100%' } as const
// An empty box that lifts its parent over absolute siblings: the desktop app drops position relative from a Box with no absolute child.
export const LIFT = { position: 'absolute', top: 0, left: 0, width: 0, height: 0 } as const
