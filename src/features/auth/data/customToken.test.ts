import { describe, expect, it } from 'vitest';
import { describirTiempo, leerCustomToken, mensajeErrorToken } from './customToken';

const b64url = (obj: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (carga: unknown) => `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url(carga)}.firma_cualquiera`;
const AHORA = new Date('2026-10-06T12:00:00Z');
const seg = (d: Date) => Math.floor(d.getTime() / 1000);

describe('leerCustomToken', () => {
  it('vacío o solo espacios', () => {
    expect(leerCustomToken('').estado).toBe('vacio');
    expect(leerCustomToken('  \n ').estado).toBe('vacio');
  });

  it('lee uid, claims, emisión y vencimiento de un token vigente', () => {
    const info = leerCustomToken(token({ uid: 'qa-hubux', iat: seg(AHORA) - 600, exp: seg(AHORA) + 3000, claims: { rol: 'hubux' } }), AHORA);
    expect(info.estado).toBe('vigente');
    expect(info.uid).toBe('qa-hubux');
    expect(info.claims).toEqual({ rol: 'hubux' });
    expect(info.segundosRestantes).toBe(3000);
    expect(info.venceEn?.toISOString()).toBe('2026-10-06T12:50:00.000Z');
    expect(info.emitidoEn?.toISOString()).toBe('2026-10-06T11:50:00.000Z');
  });

  it('un token vencido se reconoce, con los segundos en negativo', () => {
    const info = leerCustomToken(token({ uid: 'qa', exp: seg(AHORA) - 90 }), AHORA);
    expect(info.estado).toBe('vencido');
    expect(info.segundosRestantes).toBe(-90);
  });

  it('el instante exacto de vencer ya cuenta como vencido', () => {
    expect(leerCustomToken(token({ uid: 'qa', exp: seg(AHORA) }), AHORA).estado).toBe('vencido');
  });

  it('tolera espacios y saltos de línea al pegar (el token suele partirse en líneas)', () => {
    const t = token({ uid: 'qa', exp: seg(AHORA) + 100 });
    expect(leerCustomToken(`  ${t.slice(0, 40)}\n${t.slice(40)}  `, AHORA).estado).toBe('vigente');
  });

  it('lee uid con tildes y símbolos (UTF-8, base64url sin relleno)', () => {
    expect(leerCustomToken(token({ uid: 'ñandú-áéí?>', exp: seg(AHORA) + 10 }), AHORA).uid).toBe('ñandú-áéí?>');
  });

  it.each([
    ['texto cualquiera', 'hola mundo'],
    ['dos partes', 'aaa.bbb'],
    ['parte vacía', 'aaa..ccc'],
    ['carga que no es base64', 'aaa.@@@.ccc'],
    ['carga que no es JSON', `aaa.${btoa('no json')}.ccc`],
    ['JSON sin uid', token({ exp: seg(AHORA) + 10 })],
    ['JSON sin exp', token({ uid: 'qa' })],
    ['exp que no es número', token({ uid: 'qa', exp: 'mañana' })],
    ['carga que no es objeto', token(42)],
  ])('malformado: %s', (_n, t) => {
    expect(leerCustomToken(t, AHORA).estado).toBe('malformado');
  });

  it('sin `claims` o con un valor que no es objeto, claims queda indefinido', () => {
    expect(leerCustomToken(token({ uid: 'qa', exp: seg(AHORA) + 10 }), AHORA).claims).toBeUndefined();
    expect(leerCustomToken(token({ uid: 'qa', exp: seg(AHORA) + 10, claims: 'x' }), AHORA).claims).toBeUndefined();
  });
});

describe('describirTiempo', () => {
  it('minutos, horas y menos de un minuto', () => {
    expect(describirTiempo(3500)).toBe('58 min');
    expect(describirTiempo(3600)).toBe('1 h');
    expect(describirTiempo(3900)).toBe('1 h 5 min');
    expect(describirTiempo(40)).toBe('menos de 1 min');
  });
  it('si ya venció, dice «hace …»', () => {
    expect(describirTiempo(-300)).toBe('hace 5 min');
    expect(describirTiempo(-7200)).toBe('hace 2 h');
    expect(describirTiempo(-20)).toBe('menos de 1 min');
  });
});

describe('mensajeErrorToken', () => {
  it('traduce los códigos de Firebase a una acción concreta', () => {
    expect(mensajeErrorToken({ code: 'auth/invalid-custom-token' })).toMatch(/no reconoce este token/);
    expect(mensajeErrorToken({ code: 'auth/custom-token-mismatch' })).toMatch(/otro proyecto/);
    expect(mensajeErrorToken({ code: 'auth/network-request-failed' })).toMatch(/conexión/);
    expect(mensajeErrorToken({ code: 'auth/too-many-requests' })).toMatch(/Espera/);
  });
  it('cualquier otro error da un mensaje genérico y no filtra el detalle', () => {
    expect(mensajeErrorToken(new Error('detalle interno'))).toMatch(/Pide uno nuevo/);
    expect(mensajeErrorToken(null)).toMatch(/Pide uno nuevo/);
  });
});
