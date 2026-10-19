import { describe, expect, it } from 'vitest';
import type { RoleSlug } from '@/lib/permissions';
import {
  ESTADOS_APROBATORIOS,
  ESTADOS_DOCUMENTO_BLOQUEADOS,
  ESTADOS_DOCUMENTO_FORMALIZACION,
  puedeCambiarEstadoDocumentoFormalizacion,
  type EstadoDocumentoFormalizacion,
} from './documentosFormalizacionData';

const COMERCIAL: RoleSlug[] = ['tech-leap'];
const ACCESO_TOTAL: RoleSlug[] = ['ceo'];

/** Un cambio de estado de un documento de ese tipo, por quien tiene esa función dentro de Tech Leap. */
const puede = (
  roles: RoleSlug[],
  funcion: 'Comercial' | 'Operativo' | 'Líderes' | 'Administrativa/Jurídica' | 'Financiera' | undefined,
  tipo: 'Cotización' | 'Contrato' | 'Otro',
  estadoActual: EstadoDocumentoFormalizacion,
  nuevoEstado: EstadoDocumentoFormalizacion,
) => puedeCambiarEstadoDocumentoFormalizacion({ estadoActual, nuevoEstado, tipo }, roles, funcion);

describe('puedeCambiarEstadoDocumentoFormalizacion (G-03)', () => {
  it('las listas de estados coinciden con la definición de la aplicación', () => {
    expect(ESTADOS_DOCUMENTO_BLOQUEADOS).toEqual(['Aprobado', 'Pendiente de firma', 'Firmado']);
    expect(ESTADOS_APROBATORIOS).toEqual(['Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']);
  });

  it('un documento sin bloquear cambia de estado libremente entre Borrador, En revisión y Rechazado (para quien tiene acceso)', () => {
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'Borrador', 'En revisión')).toBe(true);
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'En revisión', 'Borrador')).toBe(true);
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'Rechazado', 'En revisión')).toBe(true);
    // No cambiar de estado es siempre válido en un documento sin bloquear.
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'En revisión', 'En revisión')).toBe(true);
  });

  it('aprobar, rechazar, pasar a pendiente de firma o a firmado exige la función del tipo', () => {
    expect(puede(COMERCIAL, 'Comercial', 'Cotización', 'En revisión', 'Aprobado')).toBe(true);
    expect(puede(COMERCIAL, 'Comercial', 'Cotización', 'En revisión', 'Rechazado')).toBe(true);
    expect(puede(COMERCIAL, 'Operativo', 'Cotización', 'En revisión', 'Aprobado')).toBe(false);
    expect(puede(COMERCIAL, 'Comercial', 'Contrato', 'En revisión', 'Aprobado')).toBe(false);
    // G-03: entrar en pendiente de firma o firmado también requiere aprobación (no solo Aprobado/Rechazado).
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'En revisión', 'Pendiente de firma')).toBe(false);
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'Borrador', 'Firmado')).toBe(false);
    expect(puede(COMERCIAL, 'Administrativa/Jurídica', 'Contrato', 'En revisión', 'Pendiente de firma')).toBe(true);
    expect(puede(COMERCIAL, 'Administrativa/Jurídica', 'Contrato', 'Pendiente de firma', 'Firmado')).toBe(true);
  });

  it('un documento aprobado, pendiente de firma o firmado solo lo cambia quien lo puede reabrir', () => {
    for (const bloqueado of ESTADOS_DOCUMENTO_BLOQUEADOS) {
      // Quien no aprueba Contratos ni es Líder no lo revoca, ni lo reabre, ni siquiera sin cambiar el estado.
      expect(puede(COMERCIAL, 'Operativo', 'Contrato', bloqueado, 'En revisión')).toBe(false);
      expect(puede(COMERCIAL, 'Operativo', 'Contrato', bloqueado, bloqueado)).toBe(false);
      // Quien aprueba el tipo sí lo reabre.
      expect(puede(COMERCIAL, 'Administrativa/Jurídica', 'Contrato', bloqueado, 'En revisión')).toBe(true);
      // Un Líder lo reabre aunque no apruebe ese tipo, pero no lo aprueba.
      expect(puede(COMERCIAL, 'Líderes', 'Contrato', bloqueado, 'Borrador')).toBe(true);
      expect(puede(COMERCIAL, 'Líderes', 'Contrato', bloqueado, 'Rechazado')).toBe(false);
    }
  });

  it('entre estados bloqueados, quien lo reabre avanza (aprobado → pendiente de firma → firmado)', () => {
    expect(puede(COMERCIAL, 'Administrativa/Jurídica', 'Contrato', 'Aprobado', 'Pendiente de firma')).toBe(true);
    expect(puede(COMERCIAL, 'Administrativa/Jurídica', 'Contrato', 'Pendiente de firma', 'Firmado')).toBe(true);
    expect(puede(COMERCIAL, 'Operativo', 'Contrato', 'Aprobado', 'Pendiente de firma')).toBe(false);
  });

  it('acceso total aprueba y reabre cualquier tipo', () => {
    expect(puede(ACCESO_TOTAL, undefined, 'Contrato', 'Firmado', 'Borrador')).toBe(true);
    expect(puede(ACCESO_TOTAL, undefined, 'Cotización', 'Aprobado', 'Rechazado')).toBe(true);
  });

  it('un estado que no existe nunca se acepta (no puede salir del bloqueo escribiendo otra cadena)', () => {
    expect(puede(ACCESO_TOTAL, undefined, 'Contrato', 'Aprobado', 'firmado' as EstadoDocumentoFormalizacion)).toBe(false);
    expect(puede(ACCESO_TOTAL, undefined, 'Contrato', 'Aprobado', 'Aprobado ' as EstadoDocumentoFormalizacion)).toBe(false);
    expect(puede(COMERCIAL, 'Comercial', 'Cotización', 'Borrador', 'Aprobado ' as EstadoDocumentoFormalizacion)).toBe(false);
  });

  it('sin función y sin acceso total no cambia nada que requiera aprobación', () => {
    expect(puede(COMERCIAL, undefined, 'Cotización', 'En revisión', 'Aprobado')).toBe(false);
    expect(puede(COMERCIAL, undefined, 'Otro', 'Aprobado', 'En revisión')).toBe(false);
  });

  it('cubre todos los estados del enum sin excepciones no declaradas', () => {
    for (const actual of ESTADOS_DOCUMENTO_FORMALIZACION) {
      for (const nuevo of ESTADOS_DOCUMENTO_FORMALIZACION) {
        expect(typeof puede(ACCESO_TOTAL, undefined, 'Contrato', actual, nuevo)).toBe('boolean');
      }
    }
  });
});
