import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { usuario, datos, sensibles, useDocumentos } = vi.hoisted(() => ({
  usuario: { currentUser: { email: 'ana@fullservices.co' }, roles: ['ceo'] },
  datos: { allowedUsers: [] as unknown[] },
  sensibles: { valoresComerciales: true, valoresVinculacion: true, salarioVacante: true, datosPersonalesCandidato: true, documentosFormalizacion: true },
  useDocumentos: vi.fn(() => []),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('../data/documentosFormalizacionStore', () => ({
  useDocumentosFormalizacion: useDocumentos,
  crearDocumentoFormalizacion: vi.fn(),
  subirNuevaVersionDocumento: vi.fn(),
  cambiarEstadoDocumentoFormalizacion: vi.fn(),
  eliminarDocumentoFormalizacion: vi.fn(),
}));
vi.mock('../hooks/useGoogleWorkspaceAction', () => ({ useGoogleWorkspaceAction: () => ({ ejecutar: vi.fn() }) }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));

import { DocumentosFormalizacionPanel } from './DocumentosFormalizacionPanel';

describe('DocumentosFormalizacionPanel', () => {
  const documentoAprobado = {
    id: 'd1', entidadTipo: 'Vinculacion', entidadId: 'v1', tipo: 'Contrato', nombre: 'Contrato Q4', estado: 'Aprobado',
    versiones: [{ version: 1, url: 'https://ejemplo.test/c.pdf', nombreArchivo: 'c.pdf', subidoPor: 'ana@fullservices.co', fecha: '2026-10-01T00:00:00.000Z' }],
    actualizadoPor: 'ana@fullservices.co', observaciones: '',
  } as never;

  beforeEach(() => {
    useDocumentos.mockClear();
    useDocumentos.mockImplementation(() => []);
    usuario.roles = ['ceo'];
    datos.allowedUsers = [];
    sensibles.documentosFormalizacion = true;
  });

  it('con permiso se suscribe a los documentos de la entidad', () => {
    render(<DocumentosFormalizacionPanel entidadTipo="Oportunidad" entidadId="o1" entidadNombre="Staffing Q4" />);

    expect(useDocumentos).toHaveBeenLastCalledWith('o1', true);
    expect(screen.queryByText('Solo quien redacta o aprueba documentos de formalización los ve.')).toBeNull();
  });

  it('sin permiso no se suscribe y muestra el aviso en vez de los documentos', () => {
    sensibles.documentosFormalizacion = false;
    render(<DocumentosFormalizacionPanel entidadTipo="Vinculacion" entidadId="v1" entidadNombre="Ana Ruiz" />);

    expect(useDocumentos).toHaveBeenLastCalledWith('v1', false);
    expect(screen.getByText('Solo quien redacta o aprueba documentos de formalización los ve.')).toBeInTheDocument();
    expect(screen.queryByText('Agregar documento')).toBeNull();
  });

  it('G-03: un documento aprobado, pendiente de firma o firmado lo tocan solo quien aprueba su tipo o los Líderes', () => {
    usuario.roles = ['tech-leap'];
    datos.allowedUsers = [{ id: 'ana@fullservices.co', email: 'ana@fullservices.co', roles: ['tech-leap'], funcionTechLeap: 'Operativo' }];
    useDocumentos.mockImplementation(() => [documentoAprobado]);
    render(<DocumentosFormalizacionPanel entidadTipo="Vinculacion" entidadId="v1" entidadNombre="Ana Ruiz" />);

    expect(screen.getByRole('combobox', { name: 'Estado de Contrato Q4' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Eliminar documento Contrato Q4' })).toBeDisabled();
  });

  it('G-03: quien aprueba el tipo sí puede cambiar el estado y eliminar un documento bloqueado', () => {
    usuario.roles = ['tech-leap'];
    datos.allowedUsers = [{ id: 'ana@fullservices.co', email: 'ana@fullservices.co', roles: ['tech-leap'], funcionTechLeap: 'Administrativa/Jurídica' }];
    useDocumentos.mockImplementation(() => [documentoAprobado]);
    render(<DocumentosFormalizacionPanel entidadTipo="Vinculacion" entidadId="v1" entidadNombre="Ana Ruiz" />);

    expect(screen.getByRole('combobox', { name: 'Estado de Contrato Q4' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Eliminar documento Contrato Q4' })).toBeEnabled();
  });
});
