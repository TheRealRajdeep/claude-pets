import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

// Dog-mode: little pixel dogs that wander along the band above the prompt.
// Each terminal cell holds two square-ish pixels (upper and lower half block),
// so the band is ROWS cells tall and ROWS * 2 pixels tall.

const isOn = atom({ plugin: 'dog-mode', key: 'isOn' } as const, true)

const ROWS = 4
const PX_H = ROWS * 2
const KEY = 'dogs'
const TICK_MS = 33
const DEFAULT = 0x01000000 // the terminal's own colour

// '.' see-through, o fur, d darker fur, w light fur, k black, p tongue
const BODY = [
  '..........o..o.',
  '..........oooo.',
  'o.........okoo.',
  '.o.ooooooooowwk',
  '..oooooooooowp.',
  '..wwwwwwwwww...',
]
const LEGS_A = ['..oo.oo..oo.oo.', '..ww.ww..ww.ww.']
const LEGS_B = ['...oo.oo..oo.oo', '...ww.ww..ww.ww']
const SPRITE_W = 15

function withTailUp(rows: string[]): string[] {
  const out = rows.slice()
  out[1] = 'o' + (out[1] ?? '').slice(1)
  out[2] = '.o' + (out[2] ?? '').slice(2)
  out[3] = '..' + (out[3] ?? '').slice(2)
  return out
}

const WALK_A = [...BODY, ...LEGS_A]
const WALK_B = [...BODY, ...LEGS_B]
const WAG_A = [...BODY, ...LEGS_A]
const WAG_B = withTailUp(WAG_A)

type Palette = Record<string, number>
const PALETTES: Palette[] = [
  { o: 0xe8913a, d: 0xb86a24, w: 0xfff4e6, k: 0x1a1a1a, p: 0xff7fa0 }, // corgi
  { o: 0x6b4a3a, d: 0x4a3226, w: 0xd8b894, k: 0x111111, p: 0xff7fa0 }, // chocolate pup
  { o: 0xf2f2f2, d: 0xcfcfcf, w: 0xffffff, k: 0x222222, p: 0xff7fa0 }, // white pup
]

type Dog = {
  x: number
  dir: 1 | -1
  speed: number
  // walk: crossing the screen; wag: a short stop on the way; away: off screen, waiting to come back
  mode: 'walk' | 'wag' | 'away'
  modeTicks: number
  hasStopped: boolean
  palette: Palette
  step: number
}

// at 33ms a tick: 30 ticks is about a second
const AWAY_MIN = 150
const AWAY_MAX = 600

function rand(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function makeDogs(width: number): Dog[] {
  const count = width >= 90 ? 3 : width >= 50 ? 2 : 1
  return Array.from({ length: count }, (_, i) => ({
    x: -SPRITE_W,
    dir: 1,
    speed: rand(0.3, 0.5),
    mode: 'away',
    // the first dog shows up almost at once, the others trickle in after it
    modeTicks: i === 0 ? 15 : Math.floor(rand(90, 400) * i),
    hasStopped: false,
    palette: PALETTES[i % PALETTES.length] ?? PALETTES[0]!,
    step: Math.floor(rand(0, 8)),
  }))
}

function enter(dog: Dog, width: number) {
  dog.dir = Math.random() < 0.5 ? 1 : -1
  dog.x = dog.dir === 1 ? -SPRITE_W : width
  dog.speed = rand(0.3, 0.5)
  dog.mode = 'walk'
  dog.hasStopped = false
  // where along the walk it may stop to wag, if it does
  dog.modeTicks = Math.floor(rand(0.3, 0.7) * (width + SPRITE_W) / dog.speed)
}

function stepDogs(dogs: Dog[], width: number, isWorking: boolean) {
  for (const dog of dogs) {
    dog.step += 1
    dog.modeTicks -= 1

    if (dog.mode === 'away') {
      if (dog.modeTicks <= 0) enter(dog, width)
      continue
    }

    if (dog.mode === 'wag') {
      if (dog.modeTicks <= 0) dog.mode = 'walk'
      continue
    }

    dog.x += dog.dir * dog.speed * (isWorking ? 1.8 : 1)
    const isGone = dog.dir === 1 ? dog.x >= width : dog.x <= -SPRITE_W
    if (isGone) {
      dog.mode = 'away'
      dog.modeTicks = Math.floor(rand(AWAY_MIN, AWAY_MAX))
      continue
    }
    const isOnScreen = dog.x >= 0 && dog.x <= width - SPRITE_W
    if (!dog.hasStopped && dog.modeTicks <= 0 && isOnScreen) {
      dog.hasStopped = true
      if (Math.random() < 0.5) {
        dog.mode = 'wag'
        dog.modeTicks = Math.floor(rand(40, 100))
      }
    }
  }
}

function spriteFor(dog: Dog): string[] {
  if (dog.mode === 'wag') return Math.floor(dog.step / 5) % 2 ? WAG_B : WAG_A
  return Math.floor(dog.step / 4) % 2 ? WALK_B : WALK_A
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const b = (n: number) => B64.charAt(n & 63)
function toBase64(bytes: Uint8Array): string {
  const at = (k: number) => bytes[k] ?? 0
  let out = ''
  let i = 0
  for (; i + 2 < bytes.length; i += 3) {
    const n = (at(i) << 16) | (at(i + 1) << 8) | at(i + 2)
    out += b(n >> 18) + b(n >> 12) + b(n >> 6) + b(n)
  }
  const rest = bytes.length - i
  if (rest === 1) {
    const n = at(i) << 16
    out += b(n >> 18) + b(n >> 12) + '=='
  } else if (rest === 2) {
    const n = (at(i) << 16) | (at(i + 1) << 8)
    out += b(n >> 18) + b(n >> 12) + b(n >> 6) + '='
  }
  return out
}

function renderCells(dogs: Dog[], width: number): string {
  const px = new Int32Array(width * PX_H).fill(-1)
  for (const dog of dogs) {
    if (dog.mode === 'away') continue
    const rows = spriteFor(dog)
    const left = Math.round(dog.x)
    const top = PX_H - rows.length
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r] ?? ''
      for (let c = 0; c < SPRITE_W; c++) {
        const ch = line[dog.dir === 1 ? c : SPRITE_W - 1 - c]
        const color = ch === undefined || ch === '.' ? undefined : dog.palette[ch]
        const x = left + c
        const y = top + r
        if (color === undefined || x < 0 || x >= width || y < 0) continue
        px[y * width + x] = color
      }
    }
  }

  const words = new Uint32Array(width * ROWS * 3)
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < width; col++) {
      const top = px[row * 2 * width + col] ?? -1
      const bottom = px[(row * 2 + 1) * width + col] ?? -1
      const i = (row * width + col) * 3
      if (top < 0 && bottom < 0) {
        words[i] = 0x20
        words[i + 1] = DEFAULT
        words[i + 2] = DEFAULT
      } else if (top < 0) {
        words[i] = 0x2584 // lower half
        words[i + 1] = bottom
        words[i + 2] = DEFAULT
      } else if (bottom < 0) {
        words[i] = 0x2580 // upper half
        words[i + 1] = top
        words[i + 2] = DEFAULT
      } else {
        words[i] = 0x2580
        words[i + 1] = top
        words[i + 2] = bottom
      }
    }
  }
  return toBase64(new Uint8Array(words.buffer))
}

export const register: Register = on => {
  let dogs: Dog[] = []
  let width = 0
  let working = false
  let requestId: string | undefined
  let stop: { cancel: () => void } | undefined

  function halt() {
    stop?.cancel()
    stop = undefined
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'dogs',
      description: 'Dog mode: /dogs on | off (toggles with no argument)',
    })
    const saved = await $.store.get('isOn')
    if (typeof saved === 'boolean') await update($, isOn, () => saved)
    return next(e)
  })

  on('command.run', { command: 'dogs' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg !== '' && arg !== 'on' && arg !== 'off') {
      return { text: 'Usage: /dogs on | off' }
    }
    const next = arg === '' ? !(await read($, isOn)) : arg === 'on'
    await update($, isOn, () => next)
    await $.store.set('isOn', next)
    if (!next) halt()
    return { text: next ? 'Dog mode on. Woof!' : 'Dog mode off.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey || e.props.maxRows < ROWS) {
      halt()
      return next(e)
    }
    if (!(await read($, isOn))) {
      halt()
      return next(e)
    }

    const w = Math.max(SPRITE_W, Math.min(512, e.props.bodyColumns))
    if (w !== width || dogs.length === 0) {
      width = w
      dogs = makeDogs(w)
    }
    working = e.props.isWorking
    requestId = e.requestId

    if (!stop) {
      stop = $.clock.every(TICK_MS, () => {
        if (!requestId) return
        stepDogs(dogs, width, working)
        void $.ui.blit({ requestId, key: KEY, cells: renderCells(dogs, width) })
      })
    }

    const { Raster } = $.ui.resolve(e)
    return <Raster key={KEY} columns={width} rows={ROWS} cells={renderCells(dogs, width)} />
  })
}
