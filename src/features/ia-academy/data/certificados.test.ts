import { describe, it, expect, vi } from 'vitest';
import {
  generarCodigoCertificado,
  generarSufijoCertificado,
  prepararDatosCertificado,
} from './certificadosData';
import { generarCertificadoPDF } from './pdfCertificateGenerator';
import { Estudiante } from './estudiantesData';
import { Formacion } from './formacionesData';

describe('Certificados Data & PDF Generator', () => {
  const estudianteMock: Partial<Estudiante> = {
    id: 'est_101',
    nombre: 'Ana Maria Restrepo',
    cedula: '1098765432',
    correo: 'ana.restrepo@empresa.com',
  };

  const formacionMock: Partial<Formacion> = {
    id: 'form_202',
    nombre: 'IA Generativa Empresarial',
    horasTotales: 60,
    fechaFin: '15 de septiembre de 2026',
  };

  it('genera un código único de certificado válido y estructurado', () => {
    const code1 = generarCodigoCertificado('form_202', 'est_101');
    const code2 = generarCodigoCertificado('form_202', 'est_101');

    expect(code1).toMatch(/^CERT-IA-\d{4}-M202-T101-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    // Mismo estudiante y formación: lo único que cambia es el sufijo aleatorio.
    expect(code1).not.toBe(code2);
  });

  it('el sufijo sale del generador criptográfico, no de Math.random', () => {
    const aleatorio = vi.spyOn(Math, 'random');
    const cripto = vi.spyOn(crypto, 'getRandomValues');
    generarCodigoCertificado('f', 'e');
    expect(aleatorio).not.toHaveBeenCalled();
    expect(cripto).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it('usa solo símbolos legibles (sin 0, O, 1, I, L) y los reparte de forma pareja', () => {
    const conteo = new Map<string, number>();
    for (let i = 0; i < 4000; i++) {
      for (const c of generarSufijoCertificado().replace('-', '')) conteo.set(c, (conteo.get(c) ?? 0) + 1);
    }
    expect([...conteo.keys()].sort().join('')).toBe('23456789ABCDEFGHJKLMNPQRSTUVWXYZ');
    // 32.000 caracteres / 32 símbolos = 1.000 esperados por símbolo; ninguno se aleja más de un 20 %.
    for (const n of conteo.values()) {
      expect(n).toBeGreaterThan(800);
      expect(n).toBeLessThan(1200);
    }
  });

  it('no repite códigos: 20.000 emisiones del mismo estudiante dan 20.000 códigos distintos', () => {
    const codigos = new Set(Array.from({ length: 20000 }, () => generarCodigoCertificado('form_202', 'est_101')));
    expect(codigos.size).toBe(20000);
  });

  it('sin ids usa los prefijos de respaldo y sigue siendo válido', () => {
    expect(generarCodigoCertificado('', '')).toMatch(/^CERT-IA-\d{4}-IA-ST-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });

  it('prepara los datos del certificado con mayúsculas y valores por defecto', () => {
    const certData = prepararDatosCertificado(estudianteMock, formacionMock);

    expect(certData.estudianteNombre).toBe('ANA MARIA RESTREPO');
    expect(certData.estudianteDocumento).toBe('1098765432');
    expect(certData.horas).toBe(60);
    expect(certData.ciudad).toBe('Floridablanca, Santander');
    expect(certData.directorNombre).toBe('Diego Tarazona');
    expect(certData.directorCargo).toBe('Director General');
    expect(certData.dia).toBeDefined();
    expect(certData.mes).toBeDefined();
    expect(certData.anio).toBe(String(new Date().getFullYear()));
  });

  it('aplica personalizaciones y overrides en los datos del certificado', () => {
    const certData = prepararDatosCertificado(estudianteMock, formacionMock, {
      cursoNombre: 'Especialización en LLMs y Agentes',
      horas: 120,
      ciudad: 'Bucaramanga, Colombia',
      directorNombre: 'Carolina Gomez',
      directorCargo: 'Directora Académica',
    });

    expect(certData.cursoNombre).toBe('Especialización en LLMs y Agentes');
    expect(certData.horas).toBe(120);
    expect(certData.ciudad).toBe('Bucaramanga, Colombia');
    expect(certData.directorNombre).toBe('Carolina Gomez');
    expect(certData.directorCargo).toBe('Directora Académica');
  });

  it('genera el documento jsPDF con formato horizontal Landscape A4', () => {
    const certData = prepararDatosCertificado(estudianteMock, formacionMock);
    const pdfDoc = generarCertificadoPDF(certData);

    expect(pdfDoc).toBeDefined();
    const width = pdfDoc.internal.pageSize.getWidth();
    const height = pdfDoc.internal.pageSize.getHeight();

    // A4 Landscape: 297mm x 210mm
    expect(Math.round(width)).toBe(297);
    expect(Math.round(height)).toBe(210);

    const pdfOutput = pdfDoc.output('datauristring');
    expect(pdfOutput).toContain('data:application/pdf');
  });
});
