import { useLoader } from '@react-three/fiber'
import { SRGBColorSpace, TextureLoader } from 'three'
import spruceImage from '@/assets/spruce-forest.png'

class SpruceTextureLoader extends TextureLoader {
  load(...args) {
    const texture = super.load(...args)
    texture.colorSpace = SRGBColorSpace
    return texture
  }
}

/** An orthographic render of spruceModel, shared by the distant forests. */
export function useSpruceForestTexture() {
  return useLoader(SpruceTextureLoader, spruceImage)
}
