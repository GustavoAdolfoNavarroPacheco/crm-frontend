import { beforeEach, describe, expect, it, vi } from 'vitest';
import { obtenerToastsParaPruebas, reiniciarToastsParaPruebas, retirarToast, toast, limpiarActividad } from './toast';

const estado = () => obtenerToastsParaPruebas();

describe('toast (sistema único de avisos)', () => {
  beforeEach(() => reiniciarToastsParaPruebas());

  it('crea avisos por nivel con la duración propia de cada uno', () => {
    toast.success('Guardado');
    toast.error('Falló');
    const [error, exito] = estado().toasts;
    expect(exito).toMatchObject({ nivel: 'exito', titulo: 'Guardado', duracion: 4000 });
    expect(error).toMatchObject({ nivel: 'error', titulo: 'Falló', duracion: 8000 });
  });

  it('el aviso más reciente queda primero', () => {
    toast.info('uno');
    toast.info('dos');
    expect(estado().toasts.map((t) => t.titulo)).toEqual(['dos', 'uno']);
  });

  it('mismo id: actualiza en sitio y reinicia la cuenta regresiva', () => {
    toast.warning('Sin conexión', { id: 'offline', duration: Infinity });
    toast.warning('Sin conexión', { id: 'offline', duration: Infinity, description: 'sigue sin red' });
    const { toasts } = estado();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatchObject({ id: 'offline', descripcion: 'sigue sin red', version: 1, duracion: Infinity });
  });

  it('mensaje idéntico seguido: no apila, cuenta repeticiones', () => {
    toast.error('No se pudo guardar');
    toast.error('No se pudo guardar');
    toast.error('No se pudo guardar');
    const { toasts, historial } = estado();
    expect(toasts).toHaveLength(1);
    expect(toasts[0].repeticiones).toBe(3);
    expect(historial).toHaveLength(1);
    expect(historial[0].repeticiones).toBe(3);
  });

  it('un aviso con acciones dura como mínimo lo suficiente para decidir', () => {
    toast.success('Eliminado', { action: { label: 'Deshacer', onClick: () => undefined } });
    expect(estado().toasts[0].duracion).toBeGreaterThanOrEqual(9000);
    expect(estado().toasts[0].acciones).toHaveLength(1);
  });

  it('dismiss marca la salida, avisa al dueño y retirar lo quita', () => {
    const alCerrar = vi.fn();
    const id = toast.info('Hola', { onDismiss: alCerrar });
    toast.dismiss(id);
    expect(estado().toasts[0].estado).toBe('saliendo');
    expect(alCerrar).toHaveBeenCalledTimes(1);
    toast.dismiss(id);
    expect(alCerrar).toHaveBeenCalledTimes(1);
    retirarToast(id);
    expect(estado().toasts).toHaveLength(0);
  });

  it('dismiss sin id cierra todos', () => {
    toast.info('a');
    toast.error('b');
    toast.dismiss();
    expect(estado().toasts.every((t) => t.estado === 'saliendo')).toBe(true);
  });

  it('toast.notificacion guarda el tipo y no se mezcla con avisos iguales de acción', () => {
    toast.notificacion('tech_leap_tarea_vencida', 'Tarea vencida: X', 'abc', [{ label: 'Ver', onClick: () => undefined }]);
    const t = estado().toasts[0];
    expect(t).toMatchObject({ id: 'notif_abc', nivel: 'notificacion', tipoNotificacion: 'tech_leap_tarea_vencida' });
  });

  it('promise pasa de «cargando» a éxito en el mismo aviso', async () => {
    const resultado = await toast.promise(Promise.resolve(7), { loading: 'Guardando…', success: (n) => `Listo ${n}`, error: 'Falló' });
    expect(resultado).toBe(7);
    const { toasts } = estado();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatchObject({ nivel: 'exito', titulo: 'Listo 7' });
  });

  it('promise convierte el fallo en error y lo relanza', async () => {
    await expect(toast.promise(Promise.reject(new Error('x')), { loading: 'Guardando…', success: 'ok', error: 'Falló' })).rejects.toThrow('x');
    expect(estado().toasts[0]).toMatchObject({ nivel: 'error', titulo: 'Falló' });
  });

  it('el historial conserva lo que ya se cerró y se puede limpiar', () => {
    const id = toast.success('Guardado');
    toast.dismiss(id);
    retirarToast(id);
    expect(estado().historial.map((h) => h.titulo)).toEqual(['Guardado']);
    limpiarActividad();
    expect(estado().historial).toHaveLength(0);
  });

  it('el historial se limita a 60 registros', () => {
    for (let i = 0; i < 80; i++) toast.info(`aviso ${i}`);
    expect(estado().historial).toHaveLength(60);
    expect(estado().historial[0].titulo).toBe('aviso 79');
  });
});
