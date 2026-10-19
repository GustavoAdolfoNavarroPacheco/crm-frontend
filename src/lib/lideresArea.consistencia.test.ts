import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { AREAS_USUARIOS, MAX_LIDERES_POR_AREA, USER_MANAGER_ROLES } from './permissions';

/**
 * Los líderes de área se nombran en la Cloud Function `usuariosAsignarLiderArea` (functions/usuarios/), y el CRM y las reglas de
 * Firestore usan las mismas áreas, marcas y tope. Son dos copias (el CRM es TypeScript; las funciones, CommonJS), así que esta prueba
 * falla si divergen: una marca distinta dejaría a un líder nombrado sin poder agregar a nadie, o al revés.
 */
const servidor = createRequire(import.meta.url)(join(process.cwd(), 'functions', 'usuarios', 'areas.js')) as {
  MAX_LIDERES_POR_AREA: number;
  ROLES_QUE_ASIGNAN_LIDERES: string[];
  AREAS_USUARIOS: Record<string, { id: string; nombre: string; rol: string; marca: string }>;
};

describe('líderes de área: el CRM y la Cloud Function coinciden', () => {
  it('el tope de líderes por área es el mismo', () => {
    expect(servidor.MAX_LIDERES_POR_AREA).toBe(MAX_LIDERES_POR_AREA);
  });

  it('nombran líderes los mismos roles que gestionan usuarios', () => {
    expect([...servidor.ROLES_QUE_ASIGNAN_LIDERES].sort()).toEqual([...USER_MANAGER_ROLES].sort());
  });

  it('las áreas tienen el mismo id, nombre, rol y marca', () => {
    const delCrm = Object.fromEntries(AREAS_USUARIOS.map((a) => [a.id, { id: a.id, nombre: a.nombre, rol: a.rol, marca: a.marca }]));
    expect(servidor.AREAS_USUARIOS).toEqual(delCrm);
  });
});
