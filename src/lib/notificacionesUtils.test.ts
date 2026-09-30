import { describe, expect, it } from 'vitest';
import { agruparPorDia } from './agruparNotificaciones';
import { categoriaPorTipo, rutaDeNotificacion, ICONO_POR_TIPO } from './notificacionEstilos';
import type { TipoNotificacion } from '@/types/notificacion';

describe('agruparPorDia', () => {
  const ahora = new Date(2026, 8, 30, 15, 0);
  it('separa Hoy, Ayer y fechas anteriores conservando el orden', () => {
    const fechas = [new Date(2026, 8, 30, 9), new Date(2026, 8, 30, 1), new Date(2026, 8, 29, 22), new Date(2026, 8, 20, 10)];
    const grupos = agruparPorDia(fechas, (f) => f, ahora);
    expect(grupos.map((g) => [g.etiqueta.startsWith('sábado') || g.etiqueta.startsWith('domingo') ? 'fecha' : g.etiqueta, g.items.length])).toEqual([
      ['Hoy', 2], ['Ayer', 1], ['fecha', 1],
    ]);
  });
  it('lista vacía = sin grupos', () => {
    expect(agruparPorDia([], (f: Date) => f, ahora)).toEqual([]);
  });
});

describe('categoría y ruta de notificaciones', () => {
  it('todos los tipos tienen categoría', () => {
    (Object.keys(ICONO_POR_TIPO) as TipoNotificacion[]).forEach((tipo) => {
      expect(['tech-leap', 'finanzas', 'proyectos', 'empresas']).toContain(categoriaPorTipo(tipo));
    });
  });
  it('respeta la ruta que trae la notificación', () => {
    expect(rutaDeNotificacion({ tipo: 'empresa_registro', accion: { label: 'Ver Empresa', tipo: 'ver', ruta: '/empresas/x' } })).toBe('/empresas/x');
  });
  it('deduce ruta para Tech Leap y para empresas con entidad', () => {
    expect(rutaDeNotificacion({ tipo: 'tech_leap_tarea_vencida' })).toBe('/tech-leap/tareas');
    expect(rutaDeNotificacion({ tipo: 'reunion_cercana', entidad: { coleccion: 'empresas', id: 'e1' } })).toBe('/empresas/e1');
  });
  it('no inventa rutas para tipos sin destino seguro ni para deshacer', () => {
    expect(rutaDeNotificacion({ tipo: 'factura_registro' })).toBeUndefined();
    expect(rutaDeNotificacion({ tipo: 'empresa_eliminacion', accion: { label: 'Deshacer', tipo: 'deshacer' } })).toBeUndefined();
  });
});
