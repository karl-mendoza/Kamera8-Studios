// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { builtWedding } from '@/components/weddings/weddingScene'
import { scoreOf } from '@/components/weddings/weddingSound'
import { deliveryOf, isLanguage, LANGUAGES, ORIGINAL, spokenLanguages, voiceFor, voicesFor } from '@/components/weddings/weddingSpeech'
import { CEREMONY, WORDS, wordsOf } from '@/components/weddings/weddingWords'

const scene = builtWedding()
const scores = Array.from({ length: 9 }, (_, turn) => scoreOf(scene, turn))
const lines = scores.flatMap((score) => score.cues.filter((cue) => cue.bus === 'dialogue' && cue.line.kind === 'say').map((cue) => ({ ...cue, name: score.name })))

/** A stand-in for the browser's speech engine, with these voices. */
const engineWith = (voices) => ({ getVoices: () => voices })

describe('the Weddings scene’s words', () => {
  it('has every part in every language the voices can speak', () => {
    expect(Object.keys(WORDS).sort()).toEqual(LANGUAGES.map(({ code }) => code).sort())
    const parts = Object.keys(WORDS.en)
    for (const [code, book] of Object.entries(WORDS)) {
      expect(Object.keys(book).sort(), code).toEqual([...parts].sort())
      for (const part of CEREMONY) expect(typeof book[part] === 'string' && book[part].trim().length > 0, `${code} ${part}`).toBe(true)
      for (const part of ['together', 'quiet']) {
        expect(book[part].length, `${code} ${part}`).toBe(WORDS.en[part].length)
        for (const pair of book[part]) expect(pair.length === 2 && pair.every((said) => said.trim().length > 0), `${code} ${part}`).toBe(true)
      }
      expect(book.proud.length, code).toBe(WORDS.en.proud.length)
    }
  })

  it('gives every line the couple and the officiant say its words in every language, the ceremony in order', () => {
    expect(lines.length).toBeGreaterThan(20)
    for (const { line } of lines) {
      for (const { code } of LANGUAGES) expect(wordsOf(code, line), `${code} ${line.part}`).toEqual(expect.any(String))
      // Nothing in the original voices.
      expect(wordsOf(ORIGINAL, line)).toBeNull()
    }
    // An answer is the other side of the same exchange as what it answers.
    for (const score of scores) {
      const said = score.cues.filter((cue) => cue.line?.part === 'together' || cue.line?.part === 'quiet')
      for (let i = 1; i < said.length; i += 1) {
        if (said[i].line.side === 1) expect(said[i - 1].line).toMatchObject({ part: said[i].line.part, side: 0, n: said[i].line.n })
      }
    }
    for (const score of scores.filter(({ name }) => name === 'vows')) {
      const parts = score.cues.filter((cue) => cue.line?.kind === 'say').map((cue) => cue.line.part)
      expect(parts).toEqual(CEREMONY.filter((part) => parts.includes(part)))
      expect(parts).toEqual(expect.arrayContaining(['welcome', 'vow', 'answer', 'pronounce']))
    }
    // Laughs and cheers have no words.
    expect(wordsOf('en', { kind: 'laugh' })).toBeNull()
  })

  it('offers only the languages the device has a voice for, and gives the bride a woman’s voice and the others a man’s where it can', () => {
    const voices = [
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Zira - English (United States)', lang: 'en-US' },
      { name: 'Google français', lang: 'fr-FR', default: true },
      { name: 'Angelo', lang: 'fil-PH' },
      { name: 'Blessica', lang: 'tl_PH' },
      { name: 'Google 한국의', lang: 'ko-KR' },
    ]
    const engine = engineWith(voices)
    expect(spokenLanguages(engine).map(({ code }) => code)).toEqual(['en', 'fr', 'fil'])
    expect(voicesFor('fil', engine).map(({ name }) => name)).toEqual(['Angelo', 'Blessica'])
    expect(voiceFor('en', 'bride', engine).name).toMatch(/Zira/)
    expect(voiceFor('en', 'groom', engine).name).toMatch(/David/)
    expect(voiceFor('fil', 'bride', engine).name).toBe('Blessica')
    expect(voiceFor('fil', 'officiant', engine).name).toBe('Angelo')
    // One voice only: it speaks for everyone.
    expect(voiceFor('fr', 'bride', engine).name).toBe('Google français')
    expect(voiceFor('de', 'bride', engine)).toBeNull()
    expect(spokenLanguages(null)).toEqual([])
    expect(isLanguage(ORIGINAL) && isLanguage('ja') && !isLanguage('xx') && !isLanguage(null)).toBe(true)
  })

  it('speaks the officiant lowest and slowest, the bride highest', () => {
    const bride = deliveryOf({ voice: 'bride', mood: 'excited' })
    const groom = deliveryOf({ voice: 'groom', mood: 'warm' })
    const officiant = deliveryOf({ voice: 'elder', mood: 'formal' })
    expect(officiant.who).toBe('officiant')
    expect(bride.pitch).toBeGreaterThan(groom.pitch)
    expect(groom.pitch).toBeGreaterThan(officiant.pitch)
    expect(officiant.rate).toBeLessThan(bride.rate)
  })
})
