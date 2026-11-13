import { NOMBRE_SITIO, PAGINAS_VISTA_PREVIA } from './vistaPrevia';
import { getSectionTitle } from './pageTitles';

/**
 * Título de la pestaña del navegador para una ruta. El HTML inicial trae el de la tarjeta del área por la que se entró
 * (ver `vistaPrevia.ts`); al navegar dentro de la app ya no corresponde, así que se recalcula con los mismos nombres:
 * `/tech-leap` → «Tech Leap · CRM Campuslands»; `/tech-leap/reportes` → «Reportes · Tech Leap · CRM Campuslands».
 */
export function tituloDePestana(pathname: string): string {
  const exacta = PAGINAS_VISTA_PREVIA.find((p) => p.ruta !== '/' && p.ruta === pathname);
  if (exacta) return exacta.titulo;

  const primero = pathname.split('/')[1] ?? '';
  const area = PAGINAS_VISTA_PREVIA.find((p) => p.ruta === `/${primero}` && p.ruta !== '/login');
  const apartado = getSectionTitle(pathname);
  if (area) {
    const nombreArea = area.titulo.split(' · ')[0];
    return apartado && apartado !== 'Dashboard' ? `${apartado} · ${nombreArea} · ${NOMBRE_SITIO}` : area.titulo;
  }
  return apartado ? `${apartado} · ${NOMBRE_SITIO}` : NOMBRE_SITIO;
}
