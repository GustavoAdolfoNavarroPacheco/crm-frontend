import { describe, expect, it } from 'vitest';
import { tituloDePestana } from './tituloPestana';

describe('tituloDePestana', () => {
  it('la raíz de un área y su Dashboard llevan el título de su tarjeta', () => {
    expect(tituloDePestana('/tech-leap')).toBe('Tech Leap · CRM Campuslands');
    expect(tituloDePestana('/red-campus')).toBe('Red Campus · CRM Campuslands');
  });

  it('un apartado de un área lleva el apartado, el área y la marca', () => {
    expect(tituloDePestana('/tech-leap/reportes')).toBe('Reportes · Tech Leap · CRM Campuslands');
    expect(tituloDePestana('/hubux/agendamiento')).toBe('Agendamiento · Hubux · CRM Campuslands');
    expect(tituloDePestana('/red-campus/proyectos')).toBe('Proyectos y convenios · Red Campus · CRM Campuslands');
  });

  it('el login tiene su propio título', () => {
    expect(tituloDePestana('/login')).toBe('Iniciar sesión · CRM Campuslands');
  });

  it('una ruta general usa su apartado, y una desconocida, solo la marca', () => {
    expect(tituloDePestana('/empresas')).toBe('Empresas · CRM Campuslands');
    expect(tituloDePestana('/')).toBe('CRM Campuslands');
    expect(tituloDePestana('/no-existe')).toBe('CRM Campuslands');
  });
});
