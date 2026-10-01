import { beforeEach, describe, expect, it, vi } from 'vitest';

const { addItem, updateItem, deleteItem, registrarEvento, cargarPostulaciones } = vi.hoisted(() => ({
  addItem: vi.fn(),
  updateItem: vi.fn().mockResolvedValue(undefined),
  deleteItem: vi.fn().mockResolvedValue(undefined),
  registrarEvento: vi.fn().mockResolvedValue(undefined),
  cargarPostulaciones: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({ subscribeToCollection: vi.fn(), addItem, updateItem, deleteItem }));
vi.mock('./historialStore', () => ({ registrarEventoHistorial: registrarEvento }));
vi.mock('./postulacionesStore', () => ({ cargarPostulacionesDeVacante: cargarPostulaciones }));

import { actualizarVacanteTechLeap, crearVacanteTechLeap, eliminarVacanteTechLeap } from './vacantesStore';
import type { Vacante } from './vacantesData';

const vacante = { id: 'v1', titulo: 'Dev React', estado: 'Abierta' } as Vacante;

describe('vacantesStore', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('crear guarda con fecha de creación y registra el evento «Creación» con el id devuelto', async () => {
    addItem.mockResolvedValue({ id: 'nuevo-id' });
    const id = await crearVacanteTechLeap({ titulo: 'Dev React' } as Omit<Vacante, 'id' | 'createdAt'>, 'ana@x.com');

    expect(id).toBe('nuevo-id');
    expect(addItem).toHaveBeenCalledWith('tech_leap_vacantes', expect.objectContaining({ titulo: 'Dev React', createdAt: expect.any(String) }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidadTipo: 'Vacante', entidadId: 'nuevo-id', accion: 'Creación', responsable: 'ana@x.com' }));
  });

  it('actualizar sin cambio de estado no escribe historial', async () => {
    await actualizarVacanteTechLeap(vacante, { titulo: 'Dev React Sr' }, 'ana@x.com');
    expect(updateItem).toHaveBeenCalledWith('tech_leap_vacantes', 'v1', expect.objectContaining({ titulo: 'Dev React Sr', updatedAt: expect.any(String) }));
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it('cambiar de estado registra el valor anterior, el nuevo y el motivo', async () => {
    await actualizarVacanteTechLeap(vacante, { estado: 'Pausada' }, 'ana@x.com', '  Cliente congeló el proceso  ');
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      accion: 'Cambio de estado', valorAnterior: 'Abierta', valorNuevo: 'Pausada', motivo: 'Cliente congeló el proceso',
    }));
  });

  it('«Cubierta» sin candidato seleccionado ni vinculado se rechaza y no escribe nada', async () => {
    cargarPostulaciones.mockResolvedValue([]);
    await expect(actualizarVacanteTechLeap(vacante, { estado: 'Cubierta' }, 'ana@x.com', 'ok')).rejects.toBeTruthy();
    expect(updateItem).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it('eliminar borra el documento', async () => {
    await eliminarVacanteTechLeap('v1');
    expect(deleteItem).toHaveBeenCalledWith('tech_leap_vacantes', 'v1');
  });
});
