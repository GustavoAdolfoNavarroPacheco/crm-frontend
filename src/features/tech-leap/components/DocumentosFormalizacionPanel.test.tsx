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
  beforeEach(() => {
    useDocumentos.mockClear();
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
});
