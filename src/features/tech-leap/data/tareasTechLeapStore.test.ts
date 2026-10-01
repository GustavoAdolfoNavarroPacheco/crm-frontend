import { beforeEach, describe, expect, it, vi } from 'vitest';

const { addItem, updateItem } = vi.hoisted(() => ({ addItem: vi.fn(), updateItem: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/services/firebaseService', () => ({ subscribeToCollection: vi.fn(), addItem, updateItem, deleteItem: vi.fn() }));

import { actualizarTareaTechLeap, cambiarEstadoTareaTechLeap, crearTareaTechLeap } from './tareasTechLeapStore';

describe('tareasTechLeapStore', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('toda tarea nueva nace «Pendiente»', async () => {
    addItem.mockResolvedValue({ id: 't1' });
    const id = await crearTareaTechLeap({
      titulo: 'Llamar', entidadTipo: 'General', prioridad: 'Media', responsable: 'a@x.com', creadoPor: 'a@x.com', fechaVencimiento: '2026-10-05',
    });
    expect(id).toBe('t1');
    expect(addItem).toHaveBeenCalledWith('tech_leap_tareas', expect.objectContaining({ titulo: 'Llamar', estado: 'Pendiente' }));
  });

  it('completar una tarea fija la fecha de cierre; reabrirla la limpia', async () => {
    await cambiarEstadoTareaTechLeap('t1', 'Completada');
    expect(updateItem).toHaveBeenLastCalledWith('tech_leap_tareas', 't1', expect.objectContaining({ estado: 'Completada', fechaCompletada: expect.any(String) }));

    await cambiarEstadoTareaTechLeap('t1', 'Pendiente');
    expect(updateItem).toHaveBeenLastCalledWith('tech_leap_tareas', 't1', expect.objectContaining({ estado: 'Pendiente', fechaCompletada: undefined }));
  });

  it('actualizar sella updatedAt', async () => {
    await actualizarTareaTechLeap('t1', { titulo: 'Nuevo' });
    expect(updateItem).toHaveBeenCalledWith('tech_leap_tareas', 't1', expect.objectContaining({ titulo: 'Nuevo', updatedAt: expect.any(String) }));
  });
});
