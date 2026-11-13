import { describe, expect, it } from 'vitest';
import { agruparMisTareas, construirAtencionTechLeap, describirEventoHistorial, etiquetaDia } from './dashboardTechLeapData';
import type { TareaTechLeap } from './tareasTechLeapData';
import type { Postulacion } from './postulacionesData';
import type { DocumentoFormalizacion } from './documentosFormalizacionData';
import type { Vinculacion } from './vinculacionesData';
import type { OportunidadTechLeap } from './oportunidadesData';

const HOY = new Date(2026, 8, 24, 9, 0);
const YO = 'yo@campuslands.com';

const tarea = (id: string, fechaVencimiento: string, responsable = YO, estado: TareaTechLeap['estado'] = 'Pendiente'): TareaTechLeap => ({
  id, titulo: `Tarea ${id}`, entidadTipo: 'Oportunidad', prioridad: 'Media', estado, responsable, creadoPor: YO, fechaVencimiento, createdAt: new Date(2026, 8, 1),
});

const base = { tareas: [], oportunidades: [], vacantes: [], postulaciones: [], vinculaciones: [], documentos: [], usuario: YO, nombreDe: (e: string) => (e === 'karo@campuslands.com' ? 'Karolain' : e), hoy: HOY };

describe('construirAtencionTechLeap', () => {
  it('no repite mis tareas: solo muestra las vencidas del resto del equipo', () => {
    const items = construirAtencionTechLeap({
      ...base,
      tareas: [tarea('mia', '2026-09-20'), tarea('ajena', '2026-09-22', 'karo@campuslands.com'), tarea('ajena-futura', '2026-09-30', 'karo@campuslands.com')],
    });
    expect(items.map((i) => i.id)).toEqual(['tarea-ajena']);
    expect(items[0]).toMatchObject({ grupo: 'Tareas del equipo', meta: '2 d', urgente: true });
    expect(items[0].detalle).toContain('Karolain');
  });

  it('una tarea pausada del equipo no aparece como vencida', () => {
    const items = construirAtencionTechLeap({ ...base, tareas: [tarea('en-pausa', '2026-09-22', 'karo@campuslands.com', 'Pausada')] });
    expect(items).toEqual([]);
  });

  it('agenda: hoy antes que mañana y por hora; ignora pasadas y lejanas', () => {
    const post = (id: string, fechaEntrevista: string, horaEntrevista?: string): Postulacion => ({
      id, candidatoId: 'c', candidatoNombre: id, vacanteId: 'v', vacanteTitulo: 'React', empresaNombre: 'Acme',
      estado: 'En entrevista', fechaPostulacion: '', historialEstados: [], createdAt: '', fechaEntrevista, horaEntrevista,
    });
    const items = construirAtencionTechLeap({
      ...base,
      postulaciones: [post('manana', '2026-09-25', '08:00'), post('hoy-tarde', '2026-09-24', '16:00'), post('hoy-temprano', '2026-09-24', '09:30'), post('ayer', '2026-09-23'), post('lejos', '2026-09-28')],
    });
    expect(items.map((i) => i.titulo)).toEqual(['hoy-temprano', 'hoy-tarde', 'manana']);
    expect(items[0]).toMatchObject({ grupo: 'Agenda', meta: 'Hoy · 9:30 a. m.', urgente: true });
    expect(items[2]).toMatchObject({ meta: 'Mañana · 8:00 a. m.', urgente: false });
  });

  it('documentos: por aprobar, pendientes de firma y vinculaciones esperando 3+ días', () => {
    const doc = (id: string, estado: DocumentoFormalizacion['estado'], updatedAt: string): DocumentoFormalizacion => ({
      id, entidadTipo: 'Vinculacion', entidadId: 'x', entidadNombre: 'x', tipo: 'Contrato', nombre: id, estado, versiones: [], createdAt: new Date(2026, 8, 1), updatedAt,
    });
    const vinc = (id: string, fecha: string) => ({ id, candidatoNombre: id, empresaNombre: 'Acme', estado: 'Pendiente de documentos', createdAt: '', historialEstados: [{ id: 'e', estado: 'Pendiente de documentos', fecha, responsable: YO }] }) as Vinculacion;
    const items = construirAtencionTechLeap({
      ...base,
      documentos: [doc('revision', 'En revisión', '2026-09-24T10:00:00Z'), doc('firma', 'Pendiente de firma', '2026-09-20T10:00:00Z')],
      vinculaciones: [vinc('esperando', '2026-09-19T10:00:00Z'), vinc('reciente', '2026-09-23T10:00:00Z')],
    });
    expect(items.map((i) => i.id)).toEqual(['vinc-esperando', 'doc-firma', 'doc-revision']);
    expect(items.find((i) => i.id === 'doc-revision')?.detalle).toBe('Contrato · lo aprueba Administrativa/Jurídica');
    expect(items.find((i) => i.id === 'vinc-esperando')?.meta).toBe('5 d');
  });

  it('ordena los grupos: agenda, documentos, equipo, sin movimiento', () => {
    const op = { id: 'o', nombre: 'Op', empresaNombre: 'Acme', etapa: 'En gestión', createdAt: '2026-09-01T12:00:00' } as OportunidadTechLeap;
    const items = construirAtencionTechLeap({ ...base, oportunidades: [op], tareas: [tarea('ajena', '2026-09-22', 'karo@campuslands.com')] });
    expect(items.map((i) => i.grupo)).toEqual(['Tareas del equipo', 'Sin movimiento']);
    expect(items[1].meta).toBe('23 d');
  });
});

describe('agruparMisTareas', () => {
  it('separa vencidas, hoy y próximas; omite completadas y ajenas', () => {
    const grupos = agruparMisTareas(
      [tarea('b', '2026-09-30'), tarea('a', '2026-09-22'), tarea('h', '2026-09-24'), tarea('c', '2026-09-26'), tarea('x', '2026-09-20', YO, 'Completada'), tarea('k', '2026-09-20', 'karo@campuslands.com')],
      'YO@campuslands.com',
      HOY,
    );
    expect(grupos.map((g) => [g.grupo, g.tareas.map((t) => t.id)])).toEqual([['Vencidas', ['a']], ['Hoy', ['h']], ['Próximas', ['c', 'b']]]);
  });
});

describe('historial', () => {
  it('narra el evento', () => {
    expect(describirEventoHistorial({ accion: 'Creación', entidadTipo: 'Vacante' })).toBe('Creó la vacante');
    expect(describirEventoHistorial({ accion: 'Cambio de etapa', entidadTipo: 'Oportunidad', campo: 'etapa', valorAnterior: 'En gestión', valorNuevo: 'Ganada' })).toBe('Cambio de etapa: En gestión → Ganada');
  });

  it('etiqueta el día', () => {
    expect(etiquetaDia(new Date(2026, 8, 24, 8), HOY)).toBe('Hoy');
    expect(etiquetaDia(new Date(2026, 8, 23, 23), HOY)).toBe('Ayer');
  });
});
