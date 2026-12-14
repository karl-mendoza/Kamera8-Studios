// @vitest-environment node
import { parseSync, Visitor } from 'vite'
import { expect, it } from 'vitest'
import * as elements from '@/components/sketch/sceneElements'

const scenes = import.meta.glob(
  ['../components/about/banff3d/**/*.jsx', '../components/contact/scene3d/**/*.jsx', '../components/contact/lake/LakeWater.jsx'],
  { eager: true, query: '?raw', import: 'default' },
)

it('registers the native JSX elements used by both 3D scenes in the production build', () => {
  const used = new Set()
  const visitor = new Visitor({
    JSXOpeningElement(node) {
      const tag = node.name.name
      if (tag && /^[a-z]/.test(tag) && tag !== 'primitive') used.add(tag[0].toUpperCase() + tag.slice(1))
    },
  })
  for (const [file, source] of Object.entries(scenes)) visitor.visit(parseSync(file, source).program)
  expect(used).toEqual(new Set(Object.keys(elements)))
})
