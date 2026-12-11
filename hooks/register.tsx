import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { PetKind } from '../types'

// Dog-mode: little pixel dogs and cats that stroll across the band above the prompt.
// Each terminal cell holds two square-ish pixels (upper and lower half block),
// so the band is ROWS cells tall and ROWS * 2 pixels tall.

const isOn = atom({ plugin: 'dog-mode', key: 'isOn' } as const, true)
const kind = atom({ plugin: 'dog-mode', key: 'kind' } as const, 'both' as PetKind)

const ROWS = 4
const PX_H = ROWS * 2
const KEY = 'pets'
const TICK_MS = 33
const DEFAULT = 0x01000000 // the terminal's own colour

// '.' see-through, o fur, d darker fur (stripes), w light fur, k eye and nose, p tongue or nose
const DOG_BODY = [
  '..........o..o.',
  '..........oooo.',
  'o.........okoo.',
  '.o.ooooooooowwk',
  '..oooooooooowp.',
  '..wwwwwwwwww...',
]
const DOG_LEGS_A = ['..oo.oo..oo.oo.', '..ww.ww..ww.ww.']
const DOG_LEGS_B = ['...oo.oo..oo.oo', '...ww.ww..ww.ww']

const CAT_BODY = [
  'o.........o..o.',
  'o.........oooo.',
  '.o........okoo.',
  '..odoodoodooop.',
  '..odoodoodoo...',
  '...doodoodo....',
]
const CAT_LEGS_A = ['...o.o...o.o...', '...o.o...o.o...']
const CAT_LEGS_B = ['....o.o...o.o..', '....o.o...o.o..']

const SPRITE_W = 15

function withRows(rows: string[], changes: Record<number, string>): string[] {
  const out = rows.slice()
  for (const [i, start] of Object.entries(changes)) {
    const n = Number(i)
    out[n] = start + (out[n] ?? '').slice(start.length)
  }
  return out
}

type Frames = { walkA: string[]; walkB: string[]; idleA: string[]; idleB: string[]; sitA: string[]; sitB: string[] }

const DOG_SIT = [
  '..........o..o.',
  '..........oooo.',
  '..........okoo.',
  '.........ooowwk',
  '.......ooooowp.',
  '......oooooww..',
  '.....oooooo.ww.',
  '.ooooooowww.ww.',
]
const CAT_SIT = [
  '..........o..o.',
  '..........oooo.',
  '..........okoo.',
  '..........ooop.',
  '.........oooo..',
  '........odooo..',
  '....o..oodooo..',
  '....oooooodooo.',
]

const DOG_WALK_A = [...DOG_BODY, ...DOG_LEGS_A]
const DOG: Frames = {
  walkA: DOG_WALK_A,
  walkB: [...DOG_BODY, ...DOG_LEGS_B],
  idleA: DOG_WALK_A,
  // tail up for the wag
  idleB: withRows(DOG_WALK_A, { 1: 'o', 2: '.o', 3: '..' }),
  sitA: DOG_SIT,
  // tail tip flicks up
  sitB: withRows(DOG_SIT, { 6: '.o...', 7: '..o' }),
}

const CAT_WALK_A = [...CAT_BODY, ...CAT_LEGS_A]
const CAT: Frames = {
  walkA: CAT_WALK_A,
  walkB: [...CAT_BODY, ...CAT_LEGS_B],
  idleA: CAT_WALK_A,
  // tail sways upright
  idleB: withRows(CAT_WALK_A, { 0: '.o', 1: '.o' }),
  sitA: CAT_SIT,
  // tail tip curls the other way
  sitB: withRows(CAT_SIT, { 6: '...o.' }),
}

type Palette = Record<string, number>
const DOG_PALETTES: Palette[] = [
  { o: 0xe8913a, d: 0xb86a24, w: 0xfff4e6, k: 0x1a1a1a, p: 0xff7fa0 }, // corgi
  { o: 0x6b4a3a, d: 0x4a3226, w: 0xd8b894, k: 0x111111, p: 0xff7fa0 }, // chocolate pup
  { o: 0xf2f2f2, d: 0xcfcfcf, w: 0xffffff, k: 0x222222, p: 0xff7fa0 }, // white pup
]
const CAT_PALETTES: Palette[] = [
  { o: 0xf0a050, d: 0xc06a2a, k: 0x1a1a1a, p: 0xff7fa0 }, // orange tabby
  { o: 0x2b2b30, d: 0x1e1e22, k: 0xaadc5a, p: 0xff7fa0 }, // black cat, green eyes
  { o: 0x9aa0a6, d: 0x70767c, k: 0x1a1a1a, p: 0xff7fa0 }, // grey tabby
]

type Dog = {
  frames: Frames
  x: number
  dir: 1 | -1
  speed: number
  // walk: crossing the screen; wag and sit: a pause on the way; away: off screen, waiting to come back
  mode: 'walk' | 'wag' | 'sit' | 'away'
  modeTicks: number
  palette: Palette
  step: number
}

// at 33ms a tick: 30 ticks is about a second
const AWAY_MIN = 150
const AWAY_MAX = 600
// a pet walking on screen pauses about once every 8 seconds, never twice within 2
const PAUSE_CHANCE = 1 / 240
const PAUSE_GAP = 60

function rand(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function makeDogs(width: number, which: PetKind): Dog[] {
  const dogs = DOG_PALETTES.map(palette => ({ frames: DOG, palette }))
  const cats = CAT_PALETTES.map(palette => ({ frames: CAT, palette }))
  const pool =
    which === 'dogs' ? dogs : which === 'cats' ? cats : dogs.flatMap((dog, i) => [dog, cats[i] ?? dog])
  const count = width >= 110 ? 4 : width >= 90 ? 3 : width >= 50 ? 2 : 1
  return pool.slice(0, count).map((pet, i) => ({
    ...pet,
    x: -SPRITE_W,
    dir: 1,
    speed: rand(0.3, 0.5),
    mode: 'away',
    // the first pet shows up almost at once, the others trickle in after it
    modeTicks: i === 0 ? 15 : Math.floor(rand(90, 400) * i),
    step: Math.floor(rand(0, 8)),
  }))
}

function enter(dog: Dog, width: number) {
  dog.dir = Math.random() < 0.5 ? 1 : -1
  dog.x = dog.dir === 1 ? -SPRITE_W : width
  dog.speed = rand(0.3, 0.5)
  dog.mode = 'walk'
  dog.modeTicks = 0
}

function stepDogs(dogs: Dog[], width: number, isWorking: boolean) {
  for (const dog of dogs) {
    dog.step += 1
    dog.modeTicks -= 1

    if (dog.mode === 'away') {
      if (dog.modeTicks <= 0) enter(dog, width)
      continue
    }

    if (dog.mode === 'wag' || dog.mode === 'sit') {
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
    // now and then, at random, stop: sit for a while or wag the tail.
    // modeTicks below zero counts the steps since the last pause, so pauses are spread out.
    const isOnScreen = dog.x >= 0 && dog.x <= width - SPRITE_W
    if (isOnScreen && dog.modeTicks < -PAUSE_GAP && Math.random() < PAUSE_CHANCE) {
      if (Math.random() < 0.55) {
        dog.mode = 'sit'
        dog.modeTicks = Math.floor(rand(60, 210))
      } else {
        dog.mode = 'wag'
        dog.modeTicks = Math.floor(rand(40, 100))
      }
    }
  }
}

function spriteFor(dog: Dog): string[] {
  const f = dog.frames
  if (dog.mode === 'sit') return Math.floor(dog.step / 5) % 2 ? f.sitB : f.sitA
  if (dog.mode === 'wag') return Math.floor(dog.step / 5) % 2 ? f.idleB : f.idleA
  return Math.floor(dog.step / 4) % 2 ? f.walkB : f.walkA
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
  let shownKind: PetKind | undefined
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
    await $.command.register({
      name: 'pets',
      description: 'Pets: /pets dogs | cats | both | on | off',
    })
    const saved = await $.store.get('isOn')
    if (typeof saved === 'boolean') await update($, isOn, () => saved)
    const savedKind = await $.store.get('kind')
    if (savedKind === 'dogs' || savedKind === 'cats' || savedKind === 'both') {
      await update($, kind, () => savedKind)
    }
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

  on('command.run', { command: 'pets' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'off' || arg === 'on') {
      const isNowOn = arg === 'on'
      await update($, isOn, () => isNowOn)
      await $.store.set('isOn', isNowOn)
      if (!isNowOn) halt()
      return { text: isNowOn ? 'Pets on.' : 'Pets off.' }
    }
    if (arg === 'dogs' || arg === 'cats' || arg === 'both') {
      await update($, kind, () => arg)
      await update($, isOn, () => true)
      await $.store.set('kind', arg)
      await $.store.set('isOn', true)
      const text = { dogs: 'Dogs only. Woof!', cats: 'Cats only. Meow!', both: 'Dogs and cats.' }[arg]
      return { text }
    }
    return { text: 'Usage: /pets dogs | cats | both | on | off' }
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

    const which = await read($, kind)
    const w = Math.max(SPRITE_W, Math.min(512, e.props.bodyColumns))
    if (w !== width || which !== shownKind || dogs.length === 0) {
      width = w
      shownKind = which
      dogs = makeDogs(w, which)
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
