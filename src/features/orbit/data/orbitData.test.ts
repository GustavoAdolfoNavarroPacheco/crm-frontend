import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RoleSlug } from '@/lib/permissions';
import {
  AREAS_CONSULTA_ORBIT, CARGOS_ORBIT, MAX_APODO_ORBIT, MAX_NOMBRE_AGENTE_ORBIT, NOMBRE_AGENTE_ORBIT, TONOS_ORBIT,
  areasDeOrbit, cargoDeOrbit, listaDeAreasOrbit, placeholderOrbit, primerNombre, sugerenciasOrbit,
} from './orbitData';

// El servidor (CommonJS, sin dependencias en este archivo) es la fuente de verdad de los tonos, los límites y las áreas: se carga tal cual para compararlos.
const requerirPersonalidad = createRequire(join(process.cwd(), 'functions', 'asistenteAreas', 'personalidad.js'));
const servidor = requerirPersonalidad('./personalidad.js') as {
  IDS_TONO: string[];
  TONOS: Record<string, { etiqueta: string; descripcion: string }>;
  MAX_APODO: number;
  MAX_NOMBRE_AGENTE: number;
  nombreAgentePorDefecto: (nombreArea: string) => string;
  primerNombre: (nombre: string) => string;
};
const requerirOrbit = createRequire(join(process.cwd(), 'functions', 'asistenteAreas', 'orbit.js'));
const orbit = requerirOrbit('./orbit.js') as { CARGOS: [string, string][]; cargoDe: (roles: string[]) => string | null };
const registro = createRequire(join(process.cwd(), 'functions', 'asistenteAreas', 'registro.js'))('./registro.js') as {
  AREAS_ORBIT: Record<string, { id: string; nombre: string; alcance: string; rolesPropios: string[] }>;
};

describe('Orbit: lo que la pantalla ofrece coincide con lo que el servidor entiende', () => {
  it('los tonos son los mismos, en el mismo orden y con las mismas etiquetas y descripciones', () => {
    expect(TONOS_ORBIT.map((t) => t.id)).toEqual(servidor.IDS_TONO);
    for (const t of TONOS_ORBIT) {
      expect(t.etiqueta, t.id).toBe(servidor.TONOS[t.id].etiqueta);
      expect(t.descripcion, t.id).toBe(servidor.TONOS[t.id].descripcion);
    }
    expect(TONOS_ORBIT.map((t) => t.etiqueta)).toEqual(['Directo', 'Amigable', 'Profesional', 'Argumentativo']);
  });

  it('los largos máximos son los mismos', () => {
    expect(MAX_APODO_ORBIT).toBe(servidor.MAX_APODO);
    expect(MAX_NOMBRE_AGENTE_ORBIT).toBe(servidor.MAX_NOMBRE_AGENTE);
  });

  it('el nombre original del agente es «Orbit», igual que en el servidor', () => {
    expect(NOMBRE_AGENTE_ORBIT).toBe('Orbit');
    expect(servidor.nombreAgentePorDefecto('')).toBe(NOMBRE_AGENTE_ORBIT);
  });

  it('el primer nombre se saca igual que en el servidor', () => {
    for (const nombre of ['LUIS GÓMEZ', 'ana pérez', '  María   José ', '', 'Madonna']) expect(primerNombre(nombre), nombre).toBe(servidor.primerNombre(nombre));
    expect(primerNombre('LUIS GÓMEZ')).toBe('Luis');
  });

  it('las cuatro áreas, su nombre, su alcance y el rol que da acceso son los mismos que los del servidor, en el mismo orden', () => {
    const servidorAreas = Object.values(registro.AREAS_ORBIT);
    expect(AREAS_CONSULTA_ORBIT.map((a) => a.id)).toEqual(servidorAreas.map((a) => a.id));
    for (const area of AREAS_CONSULTA_ORBIT) {
      const delServidor = registro.AREAS_ORBIT[area.id];
      expect(area.nombre, area.id).toBe(delServidor.nombre);
      expect(area.alcance, area.id).toBe(delServidor.alcance);
      expect(delServidor.rolesPropios, area.id).toEqual([area.rol]);
    }
  });

  it('los cargos de quien supervisa son los mismos que dice el servidor, y salen en el mismo orden', () => {
    expect(CARGOS_ORBIT).toEqual(orbit.CARGOS);
    for (const [rol, etiqueta] of CARGOS_ORBIT) expect(cargoDeOrbit([rol]), rol).toBe(etiqueta);
    expect(cargoDeOrbit(['dev', 'ceo'])).toBe('CEO');
    expect(orbit.cargoDe(['dev', 'ceo'])).toBe('CEO');
  });

  it('el texto de la pantalla no promete más que el prompt: las áreas se listan con las mismas palabras', () => {
    const prompt = readFileSync(join(process.cwd(), 'functions', 'asistenteAreas', 'orbit.js'), 'utf-8');
    expect(prompt).toContain('las ${areas.length} áreas actuales');
    expect(listaDeAreasOrbit(AREAS_CONSULTA_ORBIT)).toBe('FullService, IA Academy, Tech Leap y Hubux');
  });
});

describe('áreas, cargo y preguntas de Orbit según los roles', () => {
  const nombres = (roles: RoleSlug[]) => areasDeOrbit(roles).map((a) => a.nombre);

  it('quien supervisa todo (DEV, CEO, Coordinador de Operaciones) ve las cuatro áreas y tiene cargo', () => {
    for (const rol of ['dev', 'ceo', 'coordinador-operaciones'] as RoleSlug[]) {
      expect(nombres([rol]), rol).toEqual(['FullService', 'IA Academy', 'Tech Leap', 'Hubux']);
      expect(cargoDeOrbit([rol]), rol).not.toBeNull();
    }
    expect(cargoDeOrbit(['dev'])).toBe('DEV (desarrollo)');
    expect(cargoDeOrbit(['coordinador-operaciones'])).toBe('Coordinador de Operaciones (CO)');
  });

  it('cada rol de área ve solo SU área y no tiene cargo; varios roles suman sus áreas; un rol sin área no ve ninguna', () => {
    expect(nombres(['hubux'])).toEqual(['Hubux']);
    expect(nombres(['fullservice'])).toEqual(['FullService']);
    expect(nombres(['ia-academy'])).toEqual(['IA Academy']);
    expect(nombres(['tech-leap'])).toEqual(['Tech Leap']);
    expect(nombres(['hubux', 'fullservice'])).toEqual(['FullService', 'Hubux']);
    expect(nombres(['area-ti'])).toEqual([]);
    expect(cargoDeOrbit(['hubux'])).toBeNull();
    expect(cargoDeOrbit(['hubux', 'fullservice'])).toBeNull();
  });

  it('las preguntas de arranque: con una sola área, las suyas; con varias, una de cada una, hasta cuatro', () => {
    const una = areasDeOrbit(['hubux']);
    expect(sugerenciasOrbit(una)).toEqual(una[0].sugeridas);
    const todas = sugerenciasOrbit(areasDeOrbit(['ceo']));
    expect(todas).toHaveLength(4);
    expect(todas).toEqual(AREAS_CONSULTA_ORBIT.map((a) => a.sugeridas[1]));
    const dos = sugerenciasOrbit(areasDeOrbit(['hubux', 'fullservice']));
    expect(dos).toHaveLength(4);
    expect(new Set(dos).size).toBe(4);
  });

  it('el cuadro de mensaje usa el texto del área si es una sola, y uno general si son varias', () => {
    expect(placeholderOrbit(areasDeOrbit(['hubux']))).toBe(AREAS_CONSULTA_ORBIT[3].placeholder);
    expect(placeholderOrbit(areasDeOrbit(['ceo']))).toBe('Pregunta por cualquiera de tus áreas…');
  });
});
