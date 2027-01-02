import type { ClientModule } from 'claude-code'

export type FaceProps = { mood: 'awake' | 'asleep' | 'glad'; word: string; seen: number; isHeld: boolean; isBusy: boolean; isStill: boolean; eyes: { left: number; right: number; y: number; w: number; h: number }; width: number; height: number; reach: number; ink: string; glow: string }
export type Pose = { x: number; y: number; w: number; h: number }
type Ref = { props: FaceProps; pose: Pose; frame: string; pointer: { x: number; y: number } | null; isDown: boolean; stop?: () => void; unpoint?: () => void }

const TICK_MS = 33
const WORD_MS = 5_000
const EASE = 0.38
const BLINK_MS = 130
const RIM = 2
const refs = new WeakMap<object, Ref>()

const clamp = (v: number) => Math.max(-1, Math.min(1, v))
const chance = (n: number) => ((Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 15) & 1023) / 1024

function gazeOf(p: FaceProps, now: number): Pose {
  const { w, h } = p.eyes
  const word = p.word && (p.isHeld || now - p.seen < WORD_MS) ? p.word : ''
  if (word === 'Writing') return { x: 0.8, y: 2.8, w, h: h * 0.78 }
  if (word === 'Reading' || word === 'Searching') return { x: [-3.4, 0, 3.4, 0][Math.floor(now / 480) % 4] ?? 0, y: 1, w, h: h * 0.88 }
  if (word) return { x: 0, y: -0.4, w: w * 1.08, h: h * 1.12 }
  const turn = Math.floor(now / (p.isBusy ? 1_900 : 3_600))
  const side = chance(turn)
  const x = side < 0.3 ? -3 : side > 0.7 ? 3 : 0
  return p.isBusy ? { x, y: -2.4, w, h } : { x: x * 0.7, y: 0, w, h }
}

export function poseAt(p: FaceProps, now: number, pointer: { x: number; y: number } | null): Pose {
  const { w, h, y } = p.eyes
  const look = pointer ? { x: clamp((pointer.x - (p.eyes.left + p.eyes.right) / 2) / 60) * 4.2, y: clamp((pointer.y - y) / 26) * 3, w, h: h * 1.06 } : p.mood === 'asleep' ? { x: 0, y: 2.6, w: w * 1.5, h: 2 } : gazeOf(p, now)
  const turn = Math.floor(now / 3_100)
  const at = now - turn * 3_100 - chance(turn + 7) * 1_800
  return look.h > 2 && at >= 0 && at < BLINK_MS ? { ...look, y: look.y + 1, w: w * 1.15, h: 2 } : look
}

const step = (from: number, to: number, by: number) => (Math.abs(to - from) < 0.15 ? to : from + (to - from) * by)

const Face: ClientModule<FaceProps, number> = (props, surface) => {
  const { Box } = surface.elements
  const ref = refs.get(surface) ?? { props, pose: poseAt(props, 0, null), frame: '', pointer: null, isDown: false }
  refs.set(surface, ref)
  ref.props = props
  ref.unpoint ??= surface.onPointer(e => {
    if (e.type === 'leave') {
      ref.pointer = null
      ref.isDown = false
      surface.setState((surface.state ?? 0) + 1)
      return
    }
    const x = ((e.fine?.x ?? e.x + 0.5) / Math.max(1, surface.columns)) * ref.props.width
    const y = ((e.fine?.y ?? e.y + 0.5) / Math.max(1, surface.rows)) * ref.props.height
    const isNew = !ref.pointer
    ref.pointer = { x, y }
    if (e.type === 'down') ref.isDown = x < ref.props.reach
    if (e.type === 'up' && ref.isDown) {
      ref.isDown = false
      surface.post({ pat: true })
    }
    if (isNew) surface.setState((surface.state ?? 0) + 1)
  })
  const isResting = props.isStill || surface.isMotionReduced || !surface.isWindowFocused || props.mood === 'glad' || (props.mood === 'asleep' && !ref.pointer && ref.pose.h <= 2)
  if (isResting) {
    ref.stop?.()
    ref.stop = undefined
    if (props.mood === 'asleep') ref.pose = poseAt(props, 0, null)
    else if (props.isStill || surface.isMotionReduced) ref.pose = { x: 0, y: 0, w: props.eyes.w, h: props.eyes.h }
  } else ref.stop ??= surface.every(TICK_MS, () => {
    const to = poseAt(ref.props, Date.now(), ref.pointer)
    const by = to.h <= 2 || ref.pose.h <= 2 ? 0.6 : EASE
    ref.pose = { x: step(ref.pose.x, to.x, by), y: step(ref.pose.y, to.y, by), w: step(ref.pose.w, to.w, by), h: step(ref.pose.h, to.h, by) }
    const frame = Object.values(ref.pose).map(v => v.toFixed(1)).join()
    if (frame === ref.frame) return
    ref.frame = frame
    surface.setState((surface.state ?? 0) + 1)
  })
  if (props.mood === 'glad') return <Box width="100%" height="100%" />
  const { x, y, w, h: tall } = ref.pose
  const gap = (px: number) => <Box flexGrow={Math.max(0, px)} />
  const eye = (color: string) => <Box flexGrow={Math.max(0, w - RIM)} padding={0} borderStyle="round" borderColor={color} backgroundColor={color} />
  const pair = (color: string, blur?: number) => (
    <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column" {...(blur ? { blur } : {})}>
      {gap(props.eyes.y + y - tall / 2)}
      <Box flexGrow={Math.max(0, tall - RIM)} flexDirection="row">
        {gap(props.eyes.left + x - w / 2)}
        {eye(color)}
        {gap(props.eyes.right - props.eyes.left - w)}
        {eye(color)}
        {gap(props.width - props.eyes.right - x - w / 2)}
      </Box>
      {gap(props.height - props.eyes.y - y - tall / 2)}
    </Box>
  )
  return (
    <Box position="relative" width="100%" height="100%">
      {pair(props.glow, 0.45)}
      {pair(props.ink)}
    </Box>
  )
}

export default Face
