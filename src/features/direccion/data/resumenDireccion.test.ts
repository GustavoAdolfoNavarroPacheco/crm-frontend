import { describe, expect, it } from 'vitest';
import { armarDireccion, elegirAvisos, type AvisoDireccion, type EntradaDireccion } from './resumenDireccion';

function entrada(parcial: Partial<EntradaDireccion> = {}): EntradaDireccion {
  const base: EntradaDireccion = {
    mes: 'noviembre',
    fullservice: {
      listo: true,
      facturado: 1_000_000,
      metaFacturacion: 2_000_000,
      porcentajeFacturacion: 50,
      recaudado: 400_000,
      metaRecaudo: 800_000,
      porcentajeRecaudo: 50,
      proyectosActivos: 4,
      start: 1,
      develop: 2,
      carteraSaldo: 0,
      carteraFacturas: 0,
      avisos: [],
    },
    ia: {
      listo: true,
      activas: 3,
      avancePromedio: 40,
      enFormacion: 12,
      formados: 4,
      retirados: 1,
      solicitudesPendientes: 0,
      abiertas: 2,
      pipelineActivo: 500_000,
      ganado: 100_000,
      ganadas: 1,
      perdidas: 1,
      tasaConversion: 50,
    },
    techLeap: {
      listo: true,
      pipelineActivo: 800_000,
      ganado: 200_000,
      abiertas: 3,
      ganadas: 1,
      perdidas: 0,
      tasaConversion: 100,
      vacantesActivas: 2,
      sinMovimiento: 0,
      tareasVencidas: 0,
      avisos: [],
    },
    hubux: {
      listo: true,
      ocupacionHoy: 25,
      espaciosActivos: 2,
      pipelineActivo: 300_000,
      porFacturar: 0,
      cierresPorFacturar: 0,
      facturado: 50_000,
      facturadas: 1,
      cantidadActivas: 2,
      sinMovimiento: 0,
      reservasHoy: 0,
    },
    redCampus: {
      listo: true,
      aliadosActivos: 6,
      oportunidadesEnCurso: 2,
      compromisosVencidos: 0,
      sinContacto: 0,
      proyectosEnEjecucion: 1,
      presupuesto: 1_000_000,
      ejecutado: 200_000,
      porcentajeEjecutado: 20,
      fases: [{ etiqueta: 'Relación', cantidad: 1, color: 'abierto' }],
      avisos: [],
    },
  };
  return {
    ...base,
    ...parcial,
    fullservice: { ...base.fullservice, ...parcial.fullservice },
    ia: { ...base.ia, ...parcial.ia },
    techLeap: { ...base.techLeap, ...parcial.techLeap },
    hubux: { ...base.hubux, ...parcial.hubux },
    redCampus: { ...base.redCampus, ...parcial.redCampus },
  };
}

describe('armarDireccion', () => {
  it('marca urgente solo con una señal real, y al día cuando no la hay', () => {
    const quieto = armarDireccion(entrada());
    expect(quieto.pulso.map((p) => p.tono)).toEqual(['al-dia', 'al-dia', 'al-dia', 'al-dia', 'al-dia']);

    const conMora = armarDireccion(entrada({
      fullservice: { ...entrada().fullservice, carteraFacturas: 2, carteraSaldo: 90_000 },
    }));
    expect(conMora.pulso[0].tono).toBe('urgente');
    expect(conMora.pulso[0].motivo).toBe('2 facturas vencidas');
  });

  it('no trata una solicitud pendiente como urgente, ni una reserva de hoy como un simple aviso', () => {
    const modelo = armarDireccion(entrada({
      ia: { ...entrada().ia, solicitudesPendientes: 3 },
      hubux: { ...entrada().hubux, reservasHoy: 1 },
    }));
    expect(modelo.pulso.find((p) => p.id === 'ia-academy')?.tono).toBe('atencion');
    expect(modelo.pulso.find((p) => p.id === 'hubux')?.tono).toBe('urgente');
  });

  it('no suma cifras de áreas distintas ni presenta el facturado de Hubux como factura', () => {
    const modelo = armarDireccion(entrada());
    expect(modelo.cifras.map((c) => c.id)).not.toContain('total');
    expect(modelo.cifras.reduce((s, c) => s + c.valor, 0)).not.toBe(
      modelo.pulso.reduce((s, p) => s + (p.valor ?? 0), 0),
    );
    expect(modelo.cifras.find((c) => c.id === 'hx-facturado')?.nota).toMatch(/no un comprobante/i);
    expect(modelo.cifras.find((c) => c.id === 'ia-pipeline')?.nota).toMatch(/no es ingreso/i);
  });

  it('no repite en las cifras lo que ya es el titular de una tarjeta del pulso', () => {
    const modelo = armarDireccion(entrada());
    const titulares = modelo.pulso.map((p) => p.etiqueta);
    for (const c of modelo.cifras) expect(titulares).not.toContain(c.etiqueta);
    expect(modelo.cifras.some((c) => c.id === 'fs-recaudado')).toBe(true);
  });

  it('omite el presupuesto de Red Campus en cero o mientras no ha respondido', () => {
    const modelo = armarDireccion(entrada({
      redCampus: { ...entrada().redCampus, presupuesto: null, porcentajeEjecutado: null },
    }));
    expect(modelo.cifras.some((c) => c.id === 'rc-presupuesto')).toBe(false);
    const enCero = armarDireccion(entrada({
      redCampus: { ...entrada().redCampus, presupuesto: 0, ejecutado: 0, porcentajeEjecutado: null },
    }));
    expect(enCero.cifras.some((c) => c.id === 'rc-presupuesto')).toBe(false);
  });

  it('no fabrica una conversión de 0 % cuando no hay cierres', () => {
    const modelo = armarDireccion(entrada({
      ia: { ...entrada().ia, ganadas: 0, perdidas: 0, tasaConversion: 0 },
    }));
    const conversion = modelo.detalles.find((d) => d.id === 'ia-academy')?.metricas.find((m) => m.etiqueta === 'Conversión CRM');
    expect(conversion?.valor).toBeNull();
    expect(conversion?.contexto).toMatch(/no hay cierres/);
  });

  it('mientras un área carga, no anuncia que está al día ni mete avisos vacíos', () => {
    const modelo = armarDireccion(entrada({
      fullservice: { ...entrada().fullservice, listo: false, carteraFacturas: 9, avisos: [{ id: 'x', titulo: 'No debe salir', detalle: '', meta: '', href: '/fullservice', urgente: true }] },
    }));
    expect(modelo.pulso[0].listo).toBe(false);
    expect(modelo.avisos.some((a) => a.area === 'FullService')).toBe(false);
  });

  it('arma una ficha dedicada por área con 4 indicadores y todos los avisos propios sin recortar por el cupo global', () => {
    const muchosAvisos = Array.from({ length: 10 }, (_, i) => ({
      id: `fs-${i}`,
      titulo: `Factura ${i}`,
      detalle: '',
      meta: `${i + 1} d`,
      href: '/fullservice/cartera',
      urgente: i < 2,
    }));
    const modelo = armarDireccion(entrada({
      fullservice: { ...entrada().fullservice, avisos: muchosAvisos },
    }));
    expect(modelo.fichas.map((f) => f.id)).toEqual(['fullservice', 'ia-academy', 'tech-leap', 'hubux', 'red-campus']);
    expect(modelo.fichas.every((f) => f.indicadores.length === 4)).toBe(true);
    expect(modelo.fichas.every((f) => f.graficaXY.datos.length > 0)).toBe(true);
    expect(modelo.fichas.every((f) => f.graficaCircular.segmentos.length > 0)).toBe(true);
    const fs = modelo.fichas.find((f) => f.id === 'fullservice');
    expect(fs?.avisos).toHaveLength(10);
    expect(fs?.avisos.slice(0, 2).every((a) => a.urgente)).toBe(true);
  });
});

describe('elegirAvisos', () => {
  const aviso = (id: string, urgente: boolean): AvisoDireccion => ({
    id, area: id[0], titulo: id, detalle: '', meta: '', href: '/', urgente,
  });

  it('reparte el cupo: lo urgente de cada área entra antes de que una sola llene la lista', () => {
    const elegidos = elegirAvisos([
      [aviso('a1', true), aviso('a2', true), aviso('a3', true)],
      [aviso('b1', true)],
      [aviso('c1', false)],
    ], 3);
    expect(elegidos.map((a) => a.id)).toEqual(['a1', 'b1', 'a2']);
  });
});
