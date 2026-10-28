import { describe, expect, it } from 'vitest';
import { errorDeArchivoCliente, nombreSeguroArchivo, rutaDocumentoCliente } from './archivosCliente';

describe('documentos del cliente (G-10)', () => {
  it('acepta PDF e imágenes PNG o JPG, sin importar mayúsculas', () => {
    expect(errorDeArchivoCliente({ name: 'RUT.pdf', size: 1000 })).toBeNull();
    expect(errorDeArchivoCliente({ name: 'camara.JPG', size: 1000 })).toBeNull();
    expect(errorDeArchivoCliente({ name: 'scan.png', size: 1000 })).toBeNull();
  });

  it('rechaza otros tipos, archivos vacíos o de más de 10 MB', () => {
    expect(errorDeArchivoCliente({ name: 'datos.xlsx', size: 1000 })).toMatch(/PDF o una imagen/);
    expect(errorDeArchivoCliente({ name: 'sin-extension', size: 1000 })).toMatch(/PDF o una imagen/);
    expect(errorDeArchivoCliente({ name: 'a.pdf', size: 0 })).toMatch(/vacío/);
    expect(errorDeArchivoCliente({ name: 'a.pdf', size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
  });

  it('el nombre de la ruta queda sin tildes ni espacios, y la ruta lleva empresa, tipo y hora', () => {
    expect(nombreSeguroArchivo('Cámara de Comercio (2026).pdf')).toBe('Camara_de_Comercio_2026_.pdf');
    expect(rutaDocumentoCliente('e1', 'rut', 'RUT Acme.pdf', 123)).toBe('clientes/e1/rut/123_RUT_Acme.pdf');
  });
});
