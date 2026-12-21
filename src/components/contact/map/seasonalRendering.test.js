import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSeasonalImageryProvider } from './seasonalRendering'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Asks for one map tile that Cesium loaded as `image`; answers how it was drawn on the canvas. */
async function draw(image, x) {
  const context = {
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context)
  const tile = await createSeasonalImageryProvider({ requestImage: () => image }, 'autumn').requestImage(x, 0, 9)
  expect(tile).toBeInstanceOf(HTMLCanvasElement)
  expect(context.drawImage).toHaveBeenCalledOnce()
  return context
}

describe('map tiles in season', () => {
  it('turns the upside-down bitmaps Cesium loads the right way up, so place names can be read', async () => {
    class FakeBitmap {
      width = 256
      height = 256
    }
    vi.stubGlobal('ImageBitmap', FakeBitmap)
    expect((await draw(new FakeBitmap(), 1)).setTransform).toHaveBeenCalledWith(1, 0, 0, -1, 0, 256)
  })

  it('leaves ordinary images as they are', async () => {
    expect((await draw({ width: 256, height: 256 }, 2)).setTransform).not.toHaveBeenCalled()
  })
})
