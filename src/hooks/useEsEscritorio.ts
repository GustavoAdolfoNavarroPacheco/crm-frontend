import { useEffect, useState } from 'react';

/** El breakpoint `lg` de Tailwind: desde aquí las páginas de alto fijo se recortan a la ventana. */
const MEDIA_ESCRITORIO = '(min-width: 1024px)';

/** Si la ventana está en escritorio (`lg` o más), siguiendo sus cambios de tamaño. */
export function useEsEscritorio(): boolean {
  const [esEscritorio, setEsEscritorio] = useState(() => window.matchMedia(MEDIA_ESCRITORIO).matches);
  useEffect(() => {
    const media = window.matchMedia(MEDIA_ESCRITORIO);
    const actualizar = () => setEsEscritorio(media.matches);
    media.addEventListener('change', actualizar);
    return () => media.removeEventListener('change', actualizar);
  }, []);
  return esEscritorio;
}
