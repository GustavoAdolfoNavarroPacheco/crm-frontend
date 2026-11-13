import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { tituloDePestana } from '@/lib/tituloPestana';

/** Mantiene el título de la pestaña al día con la ruta (no pinta nada). Va dentro del enrutador. */
export function TituloDePestana() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = tituloDePestana(pathname);
  }, [pathname]);
  return null;
}
