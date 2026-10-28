import { describe, expect, it } from 'vitest';
import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria, VALOR_RESTRINGIDO, SIN_DATO } from './auditoriaTechLeap';

describe('diferenciasAuditadas (G-05)', () => {
  it('solo compara los campos auditados de la entidad y solo los que vienen en el cambio', () => {
    const cambios = diferenciasAuditadas('Oportunidad', { nombre: 'A', modalidad: 'Staffing', canalProspeccion: 'Referido' }, { nombre: 'B', modalidad: 'Headhunting' });
    expect(cambios).toEqual([{ campo: 'modalidad', valorAnterior: 'Staffing', valorNuevo: 'Headhunting' }]);
  });

  it('un valor igual (aunque cambie el tipo: número o texto) no es un cambio', () => {
    expect(diferenciasAuditadas('Vacante', { cantidadVacantes: 2 }, { cantidadVacantes: '2' })).toEqual([]);
    expect(diferenciasAuditadas('Oportunidad', { observaciones: undefined }, { observaciones: '' })).toEqual([]);
  });

  it('un campo que se vacía o se llena dice «(sin dato)» en lugar de quedar en blanco', () => {
    expect(diferenciasAuditadas('Oportunidad', { canalProspeccion: 'Referido' }, { canalProspeccion: undefined })).toEqual([
      { campo: 'canalProspeccion', valorAnterior: 'Referido', valorNuevo: SIN_DATO },
    ]);
  });

  it('los valores económicos NO se copian: el historial lo lee todo el área', () => {
    const cambios = diferenciasAuditadas('Vacante', { salarioPresupuesto: 1000 }, { salarioPresupuesto: 9000000 });
    expect(cambios).toEqual([{ campo: 'salarioPresupuesto', valorAnterior: VALOR_RESTRINGIDO, valorNuevo: VALOR_RESTRINGIDO }]);
    expect(diferenciasAuditadas('Vinculacion', { valorAcordado: 1 }, { valorAcordado: 2 })[0].valorNuevo).toBe(VALOR_RESTRINGIDO);
    expect(diferenciasAuditadas('Oportunidad', { valorEstimado: 1 }, { valorEstimado: 2 })[0].valorNuevo).toBe(VALOR_RESTRINGIDO);
  });

  it('en el candidato se audita todo lo que cambia, pero los datos personales sin su valor, y el documento nunca', () => {
    const cambios = diferenciasAuditadas(
      'Candidato',
      { nombreCompleto: 'Ana', telefono: '300', email: 'a@x.co', ciudad: 'Bogotá', updatedAt: '1' },
      { nombreCompleto: 'Ana P.', telefono: '311', email: 'b@x.co', ciudad: 'Bogotá', documento: '999', updatedAt: '2' },
    );
    expect(cambios.map((c) => c.campo)).toEqual(['nombreCompleto', 'telefono', 'email']);
    expect(cambios[0]).toMatchObject({ valorAnterior: 'Ana', valorNuevo: 'Ana P.' });
    expect(cambios[1].valorNuevo).toBe(VALOR_RESTRINGIDO);
    expect(JSON.stringify(cambios)).not.toMatch(/311|b@x\.co|999/);
  });

  it('las listas se muestran separadas por coma y los textos muy largos se recortan', () => {
    expect(diferenciasAuditadas('Candidato', { habilidades: ['A'] }, { habilidades: ['A', 'B'] })[0].valorNuevo).toBe('A, B');
    const largo = 'x'.repeat(500);
    expect(diferenciasAuditadas('Candidato', { experiencia: '' }, { experiencia: largo })[0].valorNuevo.length).toBeLessThanOrEqual(200);
  });

  it('el estado de un documento se audita; las demás propiedades del documento no', () => {
    expect(diferenciasAuditadas('Documento', { estado: 'En revisión' }, { estado: 'Aprobado', actualizadoPor: 'a@x.co' })).toEqual([
      { campo: 'estado', valorAnterior: 'En revisión', valorNuevo: 'Aprobado' },
    ]);
  });
});

describe('operacionesAuditoria y operacionEliminacion', () => {
  it('arma un evento por cambio, para el mismo lote que el cambio, con el responsable y sin claves vacías', () => {
    const ops = operacionesAuditoria('Vacante', 'v1', [{ campo: 'titulo', valorAnterior: 'A', valorNuevo: 'B' }], 'ana@x.co');
    expect(ops).toEqual([{
      tipo: 'crear', coleccion: 'tech_leap_historial',
      data: { entidadTipo: 'Vacante', entidadId: 'v1', accion: 'Edición de datos', campo: 'titulo', valorAnterior: 'A', valorNuevo: 'B', responsable: 'ana@x.co' },
    }]);
    expect(ops[0]).not.toHaveProperty('data.motivo');
  });

  it('con motivo lo incluye; sin cambios no hay operaciones', () => {
    expect(operacionesAuditoria('Vacante', 'v1', [{ campo: 'titulo', valorAnterior: 'A', valorNuevo: 'B' }], 'a@x.co', { motivo: ' Corrección ' })[0]).toMatchObject({ data: { motivo: 'Corrección' } });
    expect(operacionesAuditoria('Vacante', 'v1', [], 'a@x.co')).toEqual([]);
  });

  it('los eventos solo llevan las claves que permite firestore.rules', () => {
    const permitidas = ['entidadTipo', 'entidadId', 'accion', 'campo', 'valorAnterior', 'valorNuevo', 'responsable', 'motivo'];
    const [evento] = operacionesAuditoria('Oportunidad', 'o1', [{ campo: 'modalidad', valorAnterior: 'a', valorNuevo: 'b' }], 'a@x.co', { motivo: 'x' });
    expect(Object.keys((evento as { data: object }).data).every((k) => permitidas.includes(k))).toBe(true);
    const borrado = operacionEliminacion('Documento', 'd1', 'Contrato (Aprobado)', 'a@x.co') as { data: object };
    expect(Object.keys(borrado.data).every((k) => permitidas.includes(k))).toBe(true);
  });

  it('un borrado deja quién, qué era y la acción «Eliminación»', () => {
    expect(operacionEliminacion('Oportunidad', 'o1', 'Portal (Acme)', 'ana@x.co')).toEqual({
      tipo: 'crear', coleccion: 'tech_leap_historial',
      data: { entidadTipo: 'Oportunidad', entidadId: 'o1', accion: 'Eliminación', valorAnterior: 'Portal (Acme)', responsable: 'ana@x.co' },
    });
  });
});
