import { useMediaQuery } from './useMediaQuery'

/** Masonry columns: 1 on phones, 2 on large phones / tablets, 3 on laptops, 4 on wide screens. */
export function useColumnCount() {
  const two = useMediaQuery('(min-width: 560px)')
  const three = useMediaQuery('(min-width: 1024px)')
  const four = useMediaQuery('(min-width: 1600px)')
  return four ? 4 : three ? 3 : two ? 2 : 1
}

/** `sizes` attribute matching the column layout above. */
export const MASONRY_SIZES = '(min-width: 1600px) 24vw, (min-width: 1024px) 31vw, (min-width: 560px) 47vw, 100vw'
