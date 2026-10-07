import { describe, it, expect } from 'vitest';
import { altoNecesarioTarjeta, LARGO_MOTIVO_UNA_LINEA } from './permisosData';

describe('altoNecesarioTarjeta', () => {
  it('una solicitud aprobada necesita menos alto que una pendiente (lleva botones)', () => {
    expect(altoNecesarioTarjeta({ estado: 'Aprobado' })).toBeLessThan(altoNecesarioTarjeta({ estado: 'Pendiente' }));
  });

  it('un motivo de rechazo largo (segunda línea) necesita más alto que uno corto', () => {
    const corto = altoNecesarioTarjeta({ estado: 'Rechazado', motivoRechazo: 'Hay una sesión programada' });
    const largo = altoNecesarioTarjeta({ estado: 'Rechazado', motivoRechazo: 'x'.repeat(LARGO_MOTIVO_UNA_LINEA + 1) });
    expect(largo).toBeGreaterThan(corto);
  });

  it('un rechazo sin motivo se trata como una tarjeta sin aviso', () => {
    expect(altoNecesarioTarjeta({ estado: 'Rechazado' })).toBe(altoNecesarioTarjeta({ estado: 'Aprobado' }));
  });
});
