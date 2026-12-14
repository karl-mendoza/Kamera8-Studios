import { describe, expect, it } from 'vitest'
import { buildMailtoLink } from '@/services/contact'
import { categorize, categoryLabel, countByCategory, matchesCategory } from './categorize'
import { arrangeFeatured } from './featured'
import { formatDuration, formatMonthYear } from './format'
import { aspectOf, buildSrcSet, clampAspect, unsplash } from './image'
import { distributeIntoColumns } from './masonry'
import { formatDate, inquiryTopic, normalizeContact, validateContact } from './validation'

const box = (id, width, height, extra = {}) => ({ id, width, height, ...extra })

describe('distributeIntoColumns', () => {
  it('fills the shortest column first, left to right on ties', () => {
    const items = [box('a', 100, 200), box('b', 100, 100), box('c', 100, 100), box('d', 100, 100)]
    const columns = distributeIntoColumns(items, 2).map((column) => column.map(({ item }) => item.id))
    // a (2 tall) → col 0 · b, c → col 1 (shorter) · tie at 2 → d goes left.
    expect(columns).toEqual([
      ['a', 'd'],
      ['b', 'c'],
    ])
  })

  it('never moves existing items when more are appended', () => {
    const first = Array.from({ length: 9 }, (_, index) => box(`i${index}`, 100, 80 + ((index * 37) % 90)))
    const more = [...first, ...Array.from({ length: 6 }, (_, index) => box(`j${index}`, 100, 120))]
    const before = distributeIntoColumns(first, 3)
    const after = distributeIntoColumns(more, 3)
    before.forEach((column, index) => expect(after[index].slice(0, column.length)).toEqual(column))
  })

  it('handles a single column and invalid counts', () => {
    expect(distributeIntoColumns([box('a', 1, 1)], 0)).toHaveLength(1)
    expect(distributeIntoColumns([], 3)).toEqual([[], [], []])
  })
})

describe('image helpers', () => {
  it('builds Unsplash srcsets capped at the original width', () => {
    const srcSet = buildSrcSet({ src: unsplash('photo-1', { w: 1600 }), width: 1200 })
    expect(srcSet.split(', ').map((entry) => entry.split(' ')[1])).toEqual(['480w', '828w', '1080w'])
    expect(srcSet).toContain('w=828')
  })

  it('uses Facebook renditions, sorted by width', () => {
    const srcSet = buildSrcSet({ srcSet: [{ url: 'b.jpg', width: 960 }, { url: 'a.jpg', width: 320 }] })
    expect(srcSet).toBe('a.jpg 320w, b.jpg 960w')
  })

  it('returns no srcset for single-size sources such as Instagram', () => {
    expect(buildSrcSet({ src: 'https://scontent.cdninstagram.com/v/abc.jpg' })).toBeUndefined()
  })

  it('falls back to a default ratio and clamps extremes', () => {
    expect(aspectOf({})).toBe(0.8)
    expect(aspectOf({ width: 1600, height: 900 })).toBeCloseTo(16 / 9)
    expect(clampAspect(5)).toBe(2.2)
    expect(clampAspect(0.2)).toBeCloseTo(9 / 16)
  })
})

describe('categories', () => {
  it('derives categories from hashtags and Facebook album names', () => {
    expect(categorize({ tags: ['wedding', 'portrait'] })).toEqual(['events'])
    expect(categorize({ tags: [], album: 'Spring Wedding 2026' })).toEqual(['events'])
    expect(categorize({ tags: ['sunset'] })).toEqual([])
    expect(categorize({ categories: ['events'], tags: ['sunset'] })).toEqual(['events'])
  })

  it('filters by medium and by category', () => {
    const photo = { type: 'image', categories: ['events'] }
    const film = { type: 'video', categories: [] }
    expect(matchesCategory(photo, 'photography')).toBe(true)
    expect(matchesCategory(film, 'photography')).toBe(false)
    expect(matchesCategory(film, 'videography')).toBe(true)
    expect(matchesCategory(photo, 'events')).toBe(true)
    expect(matchesCategory(film, 'events')).toBe(false)
    expect(matchesCategory(photo, 'all')).toBe(true)
    expect(countByCategory([photo, film])).toMatchObject({ all: 2, photography: 1, videography: 1, events: 1 })
    expect(categoryLabel(photo)).toBe('Events')
    expect(categoryLabel(film)).toBe('Film')
    expect(categoryLabel({ type: 'video', categories: [] })).toBe('Film')
  })
})

describe('arrangeFeatured', () => {
  it('matches orientations and puts a film in the wide slot', () => {
    const pool = [
      box('wide-photo', 1600, 900),
      box('tall', 800, 1000),
      box('film', 1280, 720, { type: 'video' }),
      box('tall-2', 800, 1200),
    ]
    const result = arrangeFeatured(pool, [{ orientation: 'portrait' }, { orientation: 'wide' }, { orientation: 'landscape' }])
    expect(result.map(({ item }) => item.id)).toEqual(['tall', 'film', 'wide-photo'])
  })
})

describe('formatting', () => {
  it('formats durations and dates', () => {
    expect(formatDuration(75)).toBe('1:15')
    expect(formatDuration(3725)).toBe('1:02:05')
    expect(formatDuration(Number.NaN)).toBe('0:00')
    expect(formatMonthYear('2026-11-28T00:00:00Z')).toBe('November 2026')
    expect(formatMonthYear(undefined)).toBe('')
  })
})

describe('contact validation (shared by browser and server)', () => {
  it('reports each invalid field', () => {
    expect(validateContact({})).toEqual({
      name: expect.any(String),
      email: expect.any(String),
      service: expect.any(String),
      message: expect.any(String),
    })
    expect(validateContact({ name: 'Ada', email: 'ada@example.com', service: 'Videography', message: 'A long enough message.' })).toEqual({})
    expect(validateContact({ service: 'Drone' }).service).toBe('Please choose a service.')
    expect(validateContact({ email: 'ada@example' }).email).toBeDefined()
    expect(validateContact({ message: 'x'.repeat(5001) }).message).toMatch(/under 5000/)
  })

  it('takes an optional date, if it is a real day', () => {
    expect(validateContact({ date: '' }).date).toBeUndefined()
    expect(validateContact({ date: '2028-02-29' }).date).toBeUndefined()
    expect(validateContact({ date: '2027-02-29' }).date).toBe('Please enter a valid date.')
    expect(validateContact({ date: '14/06/2027' }).date).toBe('Please enter a valid date.')
  })

  it('keeps only the known fields, trimmed', () => {
    expect(normalizeContact({ name: '  Ada ', date: ' 2027-06-14 ', subject: 'Bcc: someone@example.com' })).toEqual({
      name: 'Ada',
      email: '',
      date: '2027-06-14',
      service: '',
      message: '',
    })
  })

  it('names what an inquiry is for', () => {
    expect(formatDate('2027-06-14')).toBe('14 June 2027')
    expect(formatDate('nope')).toBe('')
    expect(inquiryTopic({ service: 'Both', date: '2027-06-14' })).toBe('Photography & videography · 14 June 2027')
    expect(inquiryTopic({ service: 'Videography' })).toBe('Videography')
  })

  it('builds a mailto fallback link', () => {
    expect(buildMailtoLink('a@b.co', { name: 'Ada', service: 'Both', date: '2027-06-14', message: 'Hello' })).toBe(
      `mailto:a@b.co?subject=${encodeURIComponent('Inquiry: Photography & videography · 14 June 2027')}&body=${encodeURIComponent(
        'Hello\n\nService: Photography & videography\nDate: 14 June 2027\n\n— Ada',
      )}`,
    )
    expect(buildMailtoLink('a@b.co')).toBe('mailto:a@b.co')
  })
})
