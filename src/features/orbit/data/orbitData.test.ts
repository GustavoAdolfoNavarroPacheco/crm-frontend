import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONFIG_ASISTENTE_AREAS } from '@/features/asistente-areas/data/asistenteAreasData';
import {
  MAX_APODO_ORBIT, MAX_NOMBRE_AGENTE_ORBIT, NOMBRE_AREA_ORBIT, TONOS_ORBIT, nombreAgentePorDefecto, primerNombre, type AreaOrbit,
} from './orbitData';

// El servidor (CommonJS, sin dependencias en este archivo) es la fuente de verdad de los tonos y los límites: se carga tal cual para compararlos.
const requerir = createRequire(join(process.cwd(), 'functions', 'asistenteAreas', 'personalidad.js'));
const servidor = requerir('./personalidad.js') as {
  IDS_TONO: string[];
  TONOS: Record<string, { etiqueta: string; descripcion: string }>;
  MAX_APODO: number;
  MAX_NOMBRE_AGENTE: number;
  nombreAgentePorDefecto: (nombreArea: string) => string;
  primerNombre: (nombre: string) => string;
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

  it('el nombre original del agente es «Orbit <área>» para las cuatro áreas, igual que en el servidor', () => {
    const areas: AreaOrbit[] = ['tech-leap', 'fullservice', 'ia-academy', 'hubux'];
    expect(nombreAgentePorDefecto('tech-leap')).toBe('Orbit Tech Leap');
    expect(nombreAgentePorDefecto('hubux')).toBe('Orbit Hubux');
    expect(nombreAgentePorDefecto('fullservice')).toBe('Orbit FullService');
    expect(nombreAgentePorDefecto('ia-academy')).toBe('Orbit IA Academy');
    for (const area of areas) expect(nombreAgentePorDefecto(area)).toBe(servidor.nombreAgentePorDefecto(NOMBRE_AREA_ORBIT[area]));
  });

  it('los nombres de área de Orbit coinciden con los de la configuración de cada asistente', () => {
    for (const [area, config] of Object.entries(CONFIG_ASISTENTE_AREAS)) expect(NOMBRE_AREA_ORBIT[area as AreaOrbit], area).toBe(config.nombre);
  });

  it('el primer nombre se saca igual que en el servidor', () => {
    for (const nombre of ['LUIS GÓMEZ', 'ana pérez', '  María   José ', '', 'Madonna']) expect(primerNombre(nombre), nombre).toBe(servidor.primerNombre(nombre));
    expect(primerNombre('LUIS GÓMEZ')).toBe('Luis');
  });
});
