import { describe, expect, it } from 'vitest';
import { comentarioBitacoraCorreo } from './correoBitacora';

describe('comentarioBitacoraCorreo', () => {
  it('a un candidato no registra la dirección del correo (dato personal), solo que se envió y el asunto', () => {
    const texto = comentarioBitacoraCorreo('Candidato', 'ana.privada@ejemplo.com', '  Entrevista del martes  ');

    expect(texto).toBe('Correo enviado al candidato — Asunto: "Entrevista del martes".');
    expect(texto).not.toContain('ana.privada@ejemplo.com');
    expect(texto).not.toContain('@');
  });

  it('a un contacto de empresa sigue registrando el destinatario y el asunto', () => {
    expect(comentarioBitacoraCorreo('Oportunidad', 'rrhh@acme.com', 'Propuesta')).toBe('Correo enviado a rrhh@acme.com — Asunto: "Propuesta".');
    expect(comentarioBitacoraCorreo('Vinculacion', 'contabilidad@acme.com', ' Factura ')).toBe('Correo enviado a contabilidad@acme.com — Asunto: "Factura".');
    expect(comentarioBitacoraCorreo('Vacante', 'compras@acme.com', 'Requisición')).toBe('Correo enviado a compras@acme.com — Asunto: "Requisición".');
  });
});
