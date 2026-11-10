import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserPermission } from '@/contexts/DataContext';
import { MAX_LIDERES_POR_AREA } from '@/lib/permissions';

const updateItem = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/services/firebaseService', () => ({ updateItem }));

import { asignarLiderArea } from './lideresStore';

const persona = (id: string, extra: Partial<UserPermission> = {}): UserPermission => ({ id, email: id, roles: ['ia-academy'], isCotizador: false, ...extra });
const lider = (id: string) => persona(id, { adminUsuariosIaAcademy: true });

beforeEach(() => updateItem.mockClear());

describe('asignarLiderArea', () => {
  it('nombra a un líder escribiendo solo la marca de su área', async () => {
    await asignarLiderArea([persona('a@x.co')], 'A@x.co ', 'ia-academy', true);
    expect(updateItem).toHaveBeenCalledWith('allowed_users', 'a@x.co', { adminUsuariosIaAcademy: true });
  });

  it('retira el liderazgo escribiendo la marca en falso', async () => {
    await asignarLiderArea([lider('a@x.co')], 'a@x.co', 'ia-academy', false);
    expect(updateItem).toHaveBeenCalledWith('allowed_users', 'a@x.co', { adminUsuariosIaAcademy: false });
  });

  it('con el área llena no nombra a otro y explica por qué', async () => {
    const llena = Array.from({ length: MAX_LIDERES_POR_AREA }, (_, i) => lider(`l${i}@x.co`));
    await expect(asignarLiderArea([...llena, persona('n@x.co')], 'n@x.co', 'ia-academy', true)).rejects.toThrow(`ya tiene ${MAX_LIDERES_POR_AREA} líderes`);
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('una marca que quedó de otro rol no cuenta para el tope', async () => {
    const huerfana = persona('h@x.co', { roles: ['hubux'], adminUsuariosIaAcademy: true });
    const casiLlena = [...Array.from({ length: MAX_LIDERES_POR_AREA - 1 }, (_, i) => lider(`l${i}@x.co`)), huerfana];
    await asignarLiderArea([...casiLlena, persona('n@x.co')], 'n@x.co', 'ia-academy', true);
    expect(updateItem).toHaveBeenCalledTimes(1);
  });

  it('no nombra a quien no tiene el rol del área ni a quien no existe', async () => {
    await expect(asignarLiderArea([persona('o@x.co', { roles: ['hubux'] })], 'o@x.co', 'ia-academy', true)).rejects.toThrow('debe tener el rol de esa área');
    await expect(asignarLiderArea([], 'nadie@x.co', 'ia-academy', true)).rejects.toThrow('no tiene acceso al CRM');
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('si ya estaba en ese estado no escribe; pero sí limpia una marca vieja sin rol', async () => {
    await asignarLiderArea([lider('a@x.co')], 'a@x.co', 'ia-academy', true);
    await asignarLiderArea([persona('b@x.co')], 'b@x.co', 'ia-academy', false);
    expect(updateItem).not.toHaveBeenCalled();
    await asignarLiderArea([persona('h@x.co', { roles: ['hubux'], adminUsuariosIaAcademy: true })], 'h@x.co', 'ia-academy', false);
    expect(updateItem).toHaveBeenCalledWith('allowed_users', 'h@x.co', { adminUsuariosIaAcademy: false });
  });
});
