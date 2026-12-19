/**
 * What the Weddings scene sounds like, and when: a score for each turn of the
 * drawing (weddingVoices.js makes each sound, weddingAudio.js plays them), kept
 * by the drawing's clock, so that every sound comes from someone in the scene,
 * from where they stand, as they do what makes it.
 *
 *   celebration  a breeze, birds in the forest, the guests talking among
 *                themselves; each guest's claps as their hands meet
 *                (weddingMotion.js); cheers and a whistle as the couple come
 *                in; the groom whooping as he punches the air, the bride
 *                laughing, the two of them talking
 *   golden       crickets, a gentler breeze, a thrush; the two of them talking
 *                quietly, a soft laugh
 *   vows         a morning breeze and birdsong, the guests still but for
 *                someone shifting in their seat; the officiant, the groom's
 *                vows, the officiant's question, the bride's answer; as the
 *                couple next lean in to each other, the guests' "aww"; the
 *                officiant's last words
 *
 * Each line the couple and the officiant say is marked with the part it plays
 * (`part`, and which of several: `n`, `side`), for the words it has when the
 * visitor chooses a language for the voices (weddingWords.js). Marking them
 * changes nothing in the score itself.
 *
 * Only one person speaks at a time: each line waits for the one before to
 * finish (the crowd's cheers and laughter may come over them, and are turned
 * down under them, weddingAudio.js). Nothing new begins in a turn's last
 * moments, so all is said before the next moment comes in. Each turn has its
 * own seed: the same moment, when it comes round again, sounds a little
 * different.
 */
import { between, clamp, PACE, random, smoothstep } from '../sketch/pencil'
import { aliveAt, clapTimes, LEAVE, leadOf } from './weddingMotion'
import { HOLD, MOMENTS, TIMING } from './weddingScene'
import { lengthOf } from './weddingVoices'

/** How long before a turn ends nothing new begins (seconds), so what is under way is over before the next comes in. */
const SETTLED = 1.6
/** The shortest pause between one line and the next (seconds). */
const TURN_TAKING = 0.18
/** How many claps there are to choose from: a bank made once, each guest's pitched to their own hands. */
export const CLAPS = 12

/** The sounds that go on through each moment, as shares of their full level: the breeze, the crickets, the guests' murmur. */
export const BEDS = {
  celebration: { wind: 0.6, crickets: 0, murmur: 1 },
  golden: { wind: 0.35, crickets: 1, murmur: 0 },
  vows: { wind: 0.42, crickets: 0, murmur: 0 },
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)]

/* ── who is where ────────────────────────────────────────────────────────── */

/** How a figure is scaled: anyone drawn for 1.7 m, to their height; the bride and groom as they are. */
const sizeOf = (figure) => (figure.place.scale ? figure.place.height / 1.7 : 1)

/** Where a point of a figure is in the world, `dx` across from its feet and `h` up its body (as the 3D view has it: x across, y up, z ahead negative). */
export const pointOf = (figure, dx = 0, h = 1.53) => [figure.place.X + dx * sizeOf(figure), h * sizeOf(figure), -figure.place.Z]

const isWoman = (figure) => Boolean(figure.look.dress || figure.look.narrow)

/** A guest's voice, a woman's or a man's, pitched their own (the same each time they are heard). */
function voiceFor(figure) {
  const rand = random(Math.round(figure.place.X * 1000) * 31 + Math.round(figure.place.Z * 1000))
  return { voice: isWoman(figure) ? 'woman' : 'man', tune: { pitch: between(rand, 0.86, 1.14), scale: between(rand, 0.95, 1.05) } }
}

/** Who is in a moment: the couple, the officiant (in the vows), and the rest. */
function castOf(moment) {
  const couple = moment.figures.find((figure) => figure.look.kind === 'celebrating' || figure.look.kind === 'behind')
  const officiant = moment.figures.find((figure) => figure.look.holding === 'book')
  const guests = moment.figures.filter((figure) => figure !== couple && figure !== officiant && (figure.look.kind === 'standing' || figure.look.kind === 'seated'))
  return { couple, officiant, guests }
}

/**
 * The next time a moving part reaches `share` of its loop (weddingMotion.js),
 * at or after `t`: when a fist is up, or a couple are leant in to each other.
 */
function nextAt(part, alive, share, t) {
  const start = alive + (part.pd ?? 0)
  const k = Math.max(0, Math.ceil((t - start - share * part.p) / part.p))
  return start + (k + share) * part.p
}

/* ── writing the score ───────────────────────────────────────────────────── */

/** A line someone says (or laughs, or cheers) when no one else is speaking: at `at`, or as soon after it as the last line is finished. */
function say(score, at, who, from, line, gain = 1) {
  const begin = Math.max(at, score.free)
  const full = line.seed === undefined ? { ...line, seed: score.seed() } : line
  const lasts = lengthOf(full)
  if (begin + lasts > score.end) return null
  score.said[who] = (score.said[who] ?? 0) + 1
  score.cues.push({ at: begin, sound: 'voice', line: full, id: `${score.name}/${who}/${score.said[who]}`, who, from, gain, bus: 'dialogue', lasts })
  score.free = begin + lasts + TURN_TAKING
  return begin + lasts
}

/** Someone in the crowd (a cheer, a laugh, an "aww", a whisper): over the others, and under whoever is speaking. */
function call(score, at, who, from, line, gain) {
  const full = { ...line, seed: score.seed() }
  const lasts = lengthOf(full)
  if (at < 0 || at + lasts > score.end + 0.5) return
  score.cues.push({ at, sound: 'voice', line: full, who, from, gain, bus: 'crowd', lasts })
}

/** Anything else (a clap, a whistle, a bird, a rustle), if it begins in time. */
function sound(score, at, cue, until = score.end) {
  if (at >= 0 && at < until) score.cues.push({ at, ...cue })
}

/**
 * Birds in the forest across the meadow: each where it perches, singing its
 * song every so often (`every`: from, to, seconds), a little differently each
 * time.
 */
function birds(score, kinds, gain) {
  const { rand } = score
  for (const { song, every } of kinds) {
    const from = [between(rand, -35, 35), between(rand, 6, 16), -between(rand, 32, 75)]
    const first = score.seed() * 3
    for (let t = between(rand, 0.4, every[0]), k = 0; t < score.end; t += between(rand, every[0], every[1]), k += 1) {
      sound(score, t, { sound: 'bird', song, seed: first + (k % 3), from, gain: gain * between(rand, 0.7, 1), bus: 'ambience', lasts: 1.6, who: 'bird' })
    }
  }
}

/** The next exchange's number in a turn (from the turn, so the same moment says something else when it comes round). */
const nextTalk = (score) => (score.talks += 1) + score.turn * 2

/** Keep going while the turn has time and something is still being added (at most `tries` times). */
function whileTime(score, tries, add) {
  for (let k = 0; k < tries && score.free < score.end - 1.2; k += 1) {
    const before = score.cues.length
    add()
    if (score.cues.length === before) break
  }
}

/* ── the moments ─────────────────────────────────────────────────────────── */

const SCORES = {
  celebration(score, { moment, lead }) {
    const { rand } = score
    const { couple, guests } = castOf(moment)
    const A = aliveAt(couple, lead)
    const bride = pointOf(couple, 0, 1.52)
    const groom = pointOf(couple, 0.72, 1.66)
    birds(score, [{ song: 'chickadee', every: [5, 9] }, { song: 'robin', every: [7, 12] }], 0.45)

    // The guests' hands, each clap as they meet; cupped or flat, each their own.
    guests.forEach((figure, index) => {
      const part = figure.parts.find((p) => p.anim === 'clap')
      if (!part) return
      const pitch = between(rand, 0.72, 1.45)
      const hands = pointOf(figure, 0, 1.22)
      for (const at of clapTimes(part, aliveAt(figure, lead), 0, score.length)) {
        sound(score, at, { sound: 'clap', seed: Math.floor(rand() * CLAPS), rate: pitch * between(rand, 0.97, 1.03), from: hands, gain: between(rand, 0.5, 0.75), bus: 'crowd', lasts: 0.09, who: `guest ${index}` }, score.length)
      }
    })

    // The couple come in: cheers from around the aisle, a whistle from a groomsman at the arbour.
    const cheering = [...guests].sort(() => rand() - 0.5).slice(0, 4)
    cheering.forEach((figure, k) => {
      const word = pick(rand, isWoman(figure) ? ['woo', 'yay', 'whoohoo'] : ['woo', 'yeah', 'whoohoo'])
      call(score, A - 0.25 + k * between(rand, 0.18, 0.4), 'guest', pointOf(figure), { kind: 'cheer', word, ...voiceFor(figure) }, between(rand, 0.45, 0.65))
    })
    const groomsman = guests.find((figure) => figure.look.hat)
    if (groomsman) sound(score, A + 0.5, { sound: 'whistle', seed: score.seed(), from: pointOf(groomsman), gain: 0.38, bus: 'crowd', lasts: 1.25, who: 'groomsman' })

    // The toddler on her mother's hip, waving, giggles now and then.
    const mother = guests.find((figure) => figure.look.holding === 'toddler')
    if (mother) {
      for (let t = A + between(rand, 3, 6); t < score.end; t += between(rand, 7, 12)) {
        call(score, t, 'toddler', pointOf(mother, 0.29, 1.36), { kind: 'laugh', voice: 'child', style: 'giggle', size: 0.7 }, 0.32)
      }
    }

    // The groom whoops as his fist goes up (the first of the pump's two punches, a tenth of the way through it).
    const fist = couple.parts.find((part) => part.id === 'fist')
    const punch = (t) => nextAt(fist, A, 0.1, t) - 0.08
    const laughWith = (end) => {
      if (end === null || rand() > 0.4) return
      const friend = pick(rand, guests)
      call(score, end - 0.35, 'guest', pointOf(friend), { kind: 'laugh', style: rand() < 0.5 ? 'chuckle' : 'laugh', size: 0.6, ...voiceFor(friend) }, 0.28)
    }
    say(score, punch(A + 0.5), 'groom', groom, { kind: 'cheer', voice: 'groom', word: 'woo' })
    laughWith(say(score, score.free, 'bride', bride, { kind: 'laugh', voice: 'bride', style: 'laugh' }))
    whileTime(score, 30, () => {
      const beat = rand()
      const gap = between(rand, 1.4, 3.4)
      if (beat < 0.45) {
        // She says something, he answers, and she laughs.
        const n = nextTalk(score)
        say(score, score.free + gap, 'bride', bride, { kind: 'say', voice: 'bride', mood: 'excited', syllables: Math.round(between(rand, 4, 7)), part: 'together', side: 0, n })
        say(score, score.free, 'groom', groom, { kind: 'say', voice: 'groom', mood: 'warm', syllables: Math.round(between(rand, 4, 8)), part: 'together', side: 1, n })
        if (rand() < 0.6) laughWith(say(score, score.free, 'bride', bride, { kind: 'laugh', voice: 'bride', style: rand() < 0.5 ? 'laugh' : 'giggle', size: 0.8 }))
      } else if (beat < 0.75) {
        // He punches the air again, and someone in the crowd answers him.
        const at = punch(score.free + gap)
        if (say(score, at, 'groom', groom, { kind: 'cheer', voice: 'groom', word: pick(rand, ['woo', 'whoohoo', 'yeah']) }) !== null) {
          const answer = pick(rand, guests)
          call(score, at + between(rand, 0.25, 0.5), 'guest', pointOf(answer), { kind: 'cheer', word: pick(rand, ['woo', 'yay', 'whoohoo']), ...voiceFor(answer) }, between(rand, 0.35, 0.5))
        }
      } else {
        // He says something, and she laughs.
        say(score, score.free + gap, 'groom', groom, { kind: 'say', voice: 'groom', mood: 'excited', syllables: Math.round(between(rand, 3, 6)), part: 'proud', n: nextTalk(score) })
        laughWith(say(score, score.free, 'bride', bride, { kind: 'laugh', voice: 'bride', style: 'laugh' }))
      }
    })
  },

  golden(score, { moment, lead }) {
    const { rand } = score
    const { couple } = castOf(moment)
    const A = aliveAt(couple, lead)
    const place = { bride: pointOf(couple, 0, 1.5), groom: pointOf(couple, 0.4, 1.64) }
    birds(score, [{ song: 'thrush', every: [6, 11] }], 0.5)
    score.free = A + between(rand, 1, 1.8)
    let exchanges = 0
    whileTime(score, 12, () => {
      const first = rand() < 0.5 ? 'groom' : 'bride'
      const other = first === 'groom' ? 'bride' : 'groom'
      const n = nextTalk(score)
      say(score, score.free, first, place[first], { kind: 'say', voice: first, mood: 'tender', syllables: Math.round(between(rand, 4, 8)), part: 'quiet', side: 0, n })
      say(score, score.free + between(rand, 0.35, 0.8), other, place[other], { kind: 'say', voice: other, mood: 'tender', syllables: Math.round(between(rand, 3, 7)), part: 'quiet', side: 1, n })
      exchanges += 1
      if (exchanges === 1 || rand() < 0.5) {
        const who = rand() < 0.7 ? 'bride' : 'groom'
        say(score, score.free + 0.1, who, place[who], { kind: 'laugh', voice: who, style: who === 'bride' ? 'giggle' : 'chuckle', size: 0.6 }, 0.8)
      }
      score.free += between(rand, 2.5, 5)
    })
  },

  vows(score, { moment, lead }) {
    const { rand } = score
    const { couple, officiant, guests } = castOf(moment)
    const A = aliveAt(couple, lead)
    const bride = pointOf(couple, 0, 1.5)
    const groom = pointOf(couple, 0.56, 1.64)
    const minister = pointOf(officiant)
    const seated = guests.filter((figure) => figure.look.kind === 'seated')
    const mouthOf = (figure) => pointOf(figure, 0, figure.look.kind === 'seated' ? 1.18 : 1.53)
    birds(score, [{ song: 'chickadee', every: [3.5, 7] }, { song: 'robin', every: [5, 9] }, { song: 'chip', every: [6, 12] }], 0.55)

    // The guests sit still, but for someone shifting in their seat now and then.
    for (let t = between(rand, 1, 3); t < score.end; t += between(rand, 1.5, 4)) {
      sound(score, t, { sound: 'rustle', seed: score.seed(), from: pointOf(pick(rand, seated), 0, 0.9), gain: between(rand, 0.2, 0.4), bus: 'crowd', lasts: 0.6, who: 'guest' })
    }

    // The ceremony: the officiant begins; the groom's vows; the officiant asks; the bride answers; the officiant's
    // last words, ending as the couple lean in to each other (from 44% of the way through their lean, fully at 58%).
    // Laid out back from that lean: the pauses between the lines take up any time to spare, and if there is too
    // little, the lines that can go (marked `spare`) go, last first.
    const line = (who, from, words, gap, spare = false) => ({ who, from, words: { ...words, seed: score.seed() }, gap, spare })
    let lines = [
      line('officiant', minister, { kind: 'say', voice: 'elder', mood: 'formal', syllables: Math.round(between(rand, 6, 8)), part: 'welcome' }, 0),
      line('groom', groom, { kind: 'say', voice: 'groom', mood: 'earnest', syllables: Math.round(between(rand, 4, 6)), phrases: 2, part: 'vow' }, between(rand, 0.4, 0.6)),
      line('officiant', minister, { kind: 'say', voice: 'elder', mood: 'formal', syllables: Math.round(between(rand, 5, 6)), ask: true, part: 'ask' }, between(rand, 0.3, 0.45), true),
      line('bride', bride, { kind: 'say', voice: 'bride', mood: 'earnest', syllables: 2, part: 'answer' }, between(rand, 0.35, 0.5)),
      line('bride', bride, { kind: 'say', voice: 'bride', mood: 'earnest', syllables: Math.round(between(rand, 4, 5)), part: 'promise' }, 0.2),
      line('officiant', minister, { kind: 'say', voice: 'elder', mood: 'formal', syllables: Math.round(between(rand, 5, 7)), part: 'pronounce' }, between(rand, 0.3, 0.45)),
    ]
    const lean = couple.parts.find((part) => part.anim === 'lean')
    const begin = Math.max(A, aliveAt(officiant, lead)) + 0.4
    const span = (list) => list.reduce((sum, { words, gap }) => sum + gap + lengthOf(words) + TURN_TAKING, 0)
    let leaning = nextAt(lean, A, 0.44, begin + span(lines) - 0.3)
    while (leaning > score.end - 2.5 && lines.some(({ spare }) => spare)) {
      const last = lines.findLast(({ spare }) => spare)
      lines = lines.filter((entry) => entry !== last)
      leaning = nextAt(lean, A, 0.44, begin + span(lines) - 0.3)
    }
    const spread = Math.max(0, leaning + 0.3 - begin - span(lines)) / lines.length
    score.free = begin
    for (const { who, from, words, gap } of lines) say(score, score.free + gap + spread, who, from, words)

    // As they lean in, the guests' "aww"; then someone whispers to their neighbour.
    const touched = [...seated].sort(() => rand() - 0.5).slice(0, 5)
    touched.forEach((figure, k) => call(score, leaning + 0.15 + k * between(rand, 0.05, 0.22), 'guest', mouthOf(figure), { kind: 'aww', ...voiceFor(figure) }, between(rand, 0.28, 0.42)))
    if (touched.length) {
      const whisperer = touched[touched.length - 1]
      call(score, leaning + 2.1, 'guest', mouthOf(whisperer), { kind: 'whisper', syllables: 5, ...voiceFor(whisperer) }, 0.22)
    }
  },
}

/**
 * The score of a turn of the drawing (WeddingSketch's turns: its moment, the
 * first a little longer while the landscape is drawn): every sound in it, by
 * the seconds from the turn's start, where it comes from, how loud, through
 * which of the mixer's buses, and (for speech) which line it is (`id`, so a
 * recording can stand in for it).
 */
export function scoreOf(scene, turn) {
  const name = MOMENTS[turn % MOMENTS.length]
  const length = HOLD[name] + (turn === 0 ? TIMING.people * PACE : 0)
  let seed = (turn + 1) * 100003
  const score = {
    turn,
    name,
    length,
    end: length - SETTLED,
    cues: [],
    free: 0,
    said: {},
    talks: 0,
    rand: random(0x5eed + turn * 7919),
    seed: () => (seed += 1),
  }
  SCORES[name](score, { moment: scene.moments[name], lead: leadOf(turn) })
  score.cues.sort((a, b) => a.at - b.at)
  return score
}

/**
 * How loud the sounds that go on should be, by the drawing's clock (`clock`,
 * WeddingSketch's useWeddingClock): this turn's, and as it comes in, the last
 * turn's going (over the time its people take to fade). The guests' murmur
 * comes up as they are drawn; the crickets over the first seconds of dusk.
 */
export function bedsAt(clock) {
  const levels = { wind: 0, crickets: 0, murmur: 0 }
  if (!clock) return levels
  const now = clock.read()
  const add = (turn, t, share) => {
    const name = MOMENTS[turn % MOMENTS.length]
    const bed = BEDS[name]
    const drawn = leadOf(turn) * PACE
    levels.wind += bed.wind * share
    levels.crickets += bed.crickets * smoothstep(0, 3, t) * share
    levels.murmur += bed.murmur * smoothstep(drawn, drawn + 2.5, t) * share
  }
  const coming = clock.last ? clamp((now - clock.turnAt) / LEAVE, 0, 1) : 1
  add(clock.turn, now - clock.turnAt, coming)
  if (clock.last && coming < 1) add(clock.last.turn, now - clock.last.at, 1 - coming)
  return levels
}
