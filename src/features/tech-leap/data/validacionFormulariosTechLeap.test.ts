import { describe, expect, it } from 'vitest';
import { erroresVisibles, resumenProblemas, validarFormulario } from '@/lib/validarFormulario';
import {
  ETIQUETAS_TAREA, ETIQUETAS_VACANTE, esquemaCandidato, esquemaTarea, esquemaVacante,
} from './validacionFormulariosTechLeap';

const vacanteOk = { oportunidad: 'o1', titulo: 'Dev React', responsable: 'a@x.com', fecha: '', motivo: '' };
const ctxVacante = { fechaCargada: '', cambiaEstado: false };

describe('esquemaVacante', () => {
  it('acepta una vacante completa', () => {
    expect(validarFormulario(esquemaVacante(ctxVacante), vacanteOk).valido).toBe(true);
  });

  it('los «obligatorio» solo se muestran tras intentar guardar', () => {
    const r = validarFormulario(esquemaVacante(ctxVacante), { ...vacanteOk, titulo: '   ', responsable: '' });
    expect(r.valido).toBe(false);
    expect(erroresVisibles(r, false)).toEqual({});
    expect(Object.keys(erroresVisibles(r, true)).sort()).toEqual(['responsable', 'titulo']);
  });

  it('un formato de fecha inválido se muestra de inmediato', () => {
    const r = validarFormulario(esquemaVacante(ctxVacante), { ...vacanteOk, fecha: '2026-10-01' });
    expect(erroresVisibles(r, false)).toEqual({ fecha: 'Usa el formato DD/MM/AAAA.' });
  });

  it('no bloquea una fecha antigua en otro formato si la persona no la tocó', () => {
    const r = validarFormulario(esquemaVacante({ fechaCargada: 'octubre 2026', cambiaEstado: false }), { ...vacanteOk, fecha: 'octubre 2026' });
    expect(r.valido).toBe(true);
  });

  it('exige el motivo solo cuando cambia el estado', () => {
    expect(validarFormulario(esquemaVacante(ctxVacante), vacanteOk).valido).toBe(true);
    const r = validarFormulario(esquemaVacante({ ...ctxVacante, cambiaEstado: true }), vacanteOk);
    expect(r.problemas.map((p) => p.campo)).toEqual(['motivo']);
    expect(validarFormulario(esquemaVacante({ ...ctxVacante, cambiaEstado: true }), { ...vacanteOk, motivo: 'Se cubrió' }).valido).toBe(true);
  });

  it('el aviso nombra los campos pendientes', () => {
    const r = validarFormulario(esquemaVacante(ctxVacante), { ...vacanteOk, oportunidad: '', titulo: '' });
    expect(resumenProblemas(r, ETIQUETAS_VACANTE)).toBe('Revisa: Oportunidad de origen, Título.');
  });
});

describe('esquemaCandidato', () => {
  const ok = { nombre: 'Ana Ruiz', documento: '123', email: '', telefono: '' };
  const cargado = { email: '', telefono: '' };

  it('nombre y documento son obligatorios; correo y teléfono son opcionales', () => {
    expect(validarFormulario(esquemaCandidato({ cargado }), ok).valido).toBe(true);
    const r = validarFormulario(esquemaCandidato({ cargado }), { ...ok, nombre: '', documento: ' ' });
    expect(r.problemas.map((p) => p.campo)).toEqual(['nombre', 'documento']);
  });

  it('valida formato de correo y teléfono al escribirlos', () => {
    const r = validarFormulario(esquemaCandidato({ cargado }), { ...ok, email: 'no-es-correo', telefono: '12' });
    expect(erroresVisibles(r, false)).toEqual({ email: 'Revisa el formato: nombre@dominio.com', telefono: 'Teléfono inválido (7 a 20 caracteres).' });
  });

  it('respeta un correo antiguo con formato raro mientras no se edite', () => {
    const r = validarFormulario(esquemaCandidato({ cargado: { email: 'viejo@@x', telefono: '' } }), { ...ok, email: 'viejo@@x' });
    expect(r.valido).toBe(true);
  });
});

describe('esquemaTarea', () => {
  const ok = { titulo: 'Llamar', fecha: '2026-10-05', responsable: 'a@x.com', entidadTipo: 'General', entidadId: '' };

  it('una tarea General no necesita registro', () => {
    expect(validarFormulario(esquemaTarea, ok).valido).toBe(true);
  });

  it('una tarea ligada a un registro lo exige, aunque falten otros campos', () => {
    const r = validarFormulario(esquemaTarea, { ...ok, titulo: '', entidadTipo: 'Vacante' });
    expect(r.problemas.map((p) => p.campo).sort()).toEqual(['registro', 'titulo']);
    expect(resumenProblemas(r, ETIQUETAS_TAREA)).toContain('Registro');
    expect(validarFormulario(esquemaTarea, { ...ok, entidadTipo: 'Vacante', entidadId: 'v1' }).valido).toBe(true);
  });
});
