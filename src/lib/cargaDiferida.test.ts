import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importarConReintento } from './cargaDiferida';

describe('importarConReintento', () => {
  const recargar = vi.fn();
  const locationOriginal = window.location;

  beforeEach(() => {
    sessionStorage.clear();
    recargar.mockClear();
    Object.defineProperty(window, 'location', { configurable: true, value: { ...locationOriginal, reload: recargar } });
  });
  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: locationOriginal });
  });

  it('devuelve el módulo cuando la importación funciona y no recarga', async () => {
    await expect(importarConReintento(async () => ({ default: 'pagina' }))).resolves.toEqual({ default: 'pagina' });
    expect(recargar).not.toHaveBeenCalled();
  });

  it('si el fragmento ya no existe (despliegue nuevo), recarga la página una sola vez', async () => {
    const falla = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));
    // Se queda pendiente a propósito: la página se está recargando.
    const resultado = Promise.race([importarConReintento(falla), new Promise((r) => setTimeout(() => r('pendiente'), 30))]);
    await expect(resultado).resolves.toBe('pendiente');
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it('si vuelve a fallar tras recargar, propaga el error en vez de entrar en un bucle', async () => {
    sessionStorage.setItem('cargaDiferida:recargado', '1');
    await expect(importarConReintento(() => Promise.reject(new Error('sin conexión')))).rejects.toThrow('sin conexión');
    expect(recargar).not.toHaveBeenCalled();
  });

  it('una importación exitosa limpia la marca para poder reintentar en un despliegue futuro', async () => {
    sessionStorage.setItem('cargaDiferida:recargado', '1');
    await importarConReintento(async () => ({ default: 'ok' }));
    expect(sessionStorage.getItem('cargaDiferida:recargado')).toBeNull();
  });
});
