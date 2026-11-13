import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as XLSX from 'xlsx';

const { candidatos, sensibles, permisos, auth, datos, crear, buscarId, cambiarActivo } = vi.hoisted(() => ({
  candidatos: [
    { id: 'c1', nombreCompleto: 'Ana Pérez', documento: '1001', email: 'ana@ejemplo.com', telefono: '3001112233', habilidadesTecnicas: 'React', disponibilidad: 'Inmediata', experiencia: '2 años', createdAt: '2026-09-01T00:00:00Z' },
  ] as Record<string, unknown>[],
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: false, datosPersonalesCandidato: true, documentosFormalizacion: false },
  permisos: { candidatos: true, funcion: 'Operativo' },
  auth: { currentUser: { email: 'ana@x.com' }, roles: ['tech-leap'] },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@x.com', nombre: 'Ana', roles: ['tech-leap'], funcionTechLeap: 'Operativo' }] },
  crear: vi.fn(async () => 'id-creado'),
  cambiarActivo: vi.fn(async () => undefined),
  // Documentos que ya existen en el índice de cédulas: solo el '1001' está registrado.
  buscarId: vi.fn(async (documento: string) => (documento === '1001' ? 'c1' : null)),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('@/services/firebaseService', () => ({ nuevoIdDocumento: () => 'id-nuevo' }));
vi.mock('../data/candidatosStore', () => {
  class DocumentoDuplicadoError extends Error {}
  return {
    useCandidatosTechLeapConEstado: () => ({ datos: candidatos, cargando: false }),
    eliminarCandidatoTechLeap: vi.fn(),
    crearCandidatoTechLeap: crear,
    cambiarActivoCandidatoTechLeap: cambiarActivo,
    buscarIdCandidatoPorDocumento: buscarId,
    normalizeDocumento: (documento: string) => documento.replace(/\s+/g, ''),
    DocumentoDuplicadoError,
  };
});
vi.mock('../data/postulacionesStore', () => ({
  usePostulacionesTechLeapConEstado: () => ({ datos: [], cargando: false }),
}));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({
  usePermisosSensiblesTechLeap: () => sensibles,
}));
// Los diálogos y el resumen tienen sus propias pruebas; aquí la vista previa solo muestra filas y un botón.
vi.mock('../components/CandidatoDialog', () => ({ CandidatoDialog: () => null }));
vi.mock('../components/ResumenesTechLeap', () => ({ ResumenCandidatos: () => null }));
vi.mock('../components/CandidatoImportPreviewDialog', () => ({
  CandidatoImportPreviewDialog: ({ open, rows, onConfirm }: {
    open: boolean;
    rows: { rowNum: number; status: string; reason?: string }[];
    onConfirm: () => void;
  }) => (open ? (
    <div role="dialog">
      {rows.map((r) => <p key={r.rowNum}>{`${r.rowNum} ${r.status} ${r.reason ?? ''}`}</p>)}
      <button type="button" onClick={onConfirm}>Confirmar importación</button>
    </div>
  ) : null),
}));

import { TooltipProvider } from '@/components/ui/tooltip';
import CandidatosTechLeapPage from './CandidatosTechLeapPage';

function renderPagina() {
  return render(<TooltipProvider><CandidatosTechLeapPage /></TooltipProvider>);
}

function archivoExcel(filas: string[][]): File {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), 'Candidatos');
  const buffer = XLSX.write(libro, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return { name: 'candidatos.xlsx', arrayBuffer: async () => buffer } as unknown as File;
}

describe('CandidatosTechLeapPage', () => {
  beforeEach(() => {
    crear.mockClear();
    buscarId.mockClear();
    cambiarActivo.mockClear();
    candidatos.splice(1);
    delete candidatos[0].activo;
    sensibles.datosPersonalesCandidato = true;
    permisos.candidatos = true;
  });

  it('con permiso de datos personales muestra documento y contacto', () => {
    renderPagina();
    expect(screen.getByText('Doc. 1001')).toBeInTheDocument();
    expect(screen.getByText('Contacto')).toBeInTheDocument();
    expect(screen.getByText('ana@ejemplo.com')).toBeInTheDocument();
  });

  const candidatoDesactivado = { id: 'c2', nombreCompleto: 'Luis Pausado', documento: '2002', habilidadesTecnicas: 'Java', disponibilidad: 'Inmediata', experiencia: '1 año', createdAt: '2026-09-02T00:00:00Z', activo: false };

  it('los candidatos desactivados no están en la lista principal: tienen su lista aparte y se vuelve con «Ver activos»', async () => {
    const user = userEvent.setup();
    candidatos.push(candidatoDesactivado);
    renderPagina();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.queryByText('Luis Pausado')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ver desactivados' }));
    expect(screen.getByText('Luis Pausado')).toBeInTheDocument();
    expect(screen.queryByText('Ana Pérez')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ver activos' }));
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.queryByText('Luis Pausado')).toBeNull();
  });

  it('desactivar un candidato desde el menú de su fila lo manda al store con quién lo hizo; activar uno desactivado, igual', async () => {
    const user = userEvent.setup();
    candidatos.push(candidatoDesactivado);
    renderPagina();
    await user.click(screen.getByRole('button', { name: 'Acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Desactivar' }));
    await waitFor(() => expect(cambiarActivo).toHaveBeenCalledTimes(1));
    expect(cambiarActivo).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), false, 'ana@x.com');

    await user.click(screen.getByRole('button', { name: 'Ver desactivados' }));
    await user.click(screen.getByRole('button', { name: 'Acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Activar' }));
    await waitFor(() => expect(cambiarActivo).toHaveBeenCalledTimes(2));
    expect(cambiarActivo).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c2' }), true, 'ana@x.com');
  });

  it('quien no puede escribir candidatos no ve «Activar» ni «Desactivar»', async () => {
    const user = userEvent.setup();
    permisos.candidatos = false;
    renderPagina();
    // Sin permiso de escritura tampoco hay menú de acciones de fila con esa opción.
    const menu = screen.queryByRole('button', { name: 'Acciones' });
    if (menu) {
      await user.click(menu);
      expect(screen.queryByRole('menuitem', { name: 'Desactivar' })).toBeNull();
    }
    expect(screen.queryByRole('menuitem', { name: 'Desactivar' })).toBeNull();
  });

  it('sin permiso de datos personales no muestra documento, correo ni teléfono', async () => {
    sensibles.datosPersonalesCandidato = false;
    const user = userEvent.setup();
    renderPagina();

    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.queryByText(/Doc\. /)).toBeNull();
    expect(screen.queryByText('Contacto')).toBeNull();
    expect(screen.queryByText('ana@ejemplo.com')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    expect(screen.getByPlaceholderText('Nombre o habilidades…')).toBeInTheDocument();
  });

  it('la búsqueda por documento solo funciona con permiso de datos personales', async () => {
    sensibles.datosPersonalesCandidato = false;
    const user = userEvent.setup();
    const { unmount } = renderPagina();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.type(screen.getByPlaceholderText('Nombre o habilidades…'), '1001');
    expect(screen.queryByText('Ana Pérez')).toBeNull();
    unmount();

    sensibles.datosPersonalesCandidato = true;
    renderPagina();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.type(screen.getByPlaceholderText('Nombre, documento o habilidades…'), '1001');
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
  });

  it('la importación marca como duplicados los documentos ya registrados y los repetidos del archivo', async () => {
    const { container } = renderPagina();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const archivo = archivoExcel([
      ['Nombre completo', 'Documento', 'Correo', 'Teléfono'],
      ['Ana Pérez', '1001', 'ana@ejemplo.com', '3001112233'],
      ['Luis Gómez', '2002', 'luis@ejemplo.com', '3004445566'],
      ['Luis Gómez', '2002', 'luis@ejemplo.com', '3004445566'],
    ]);

    fireEvent.change(input, { target: { files: [archivo] } });

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/ya existe en el banco de talento/i)).toBeInTheDocument();
    expect(within(dialogo).getByText(/Repetido dentro del archivo/)).toBeInTheDocument();
    expect(buscarId).toHaveBeenCalledWith('1001');
    expect(buscarId).toHaveBeenCalledWith('2002');
  });

  it('al confirmar crea solo las filas válidas, con el id preasignado', async () => {
    const user = userEvent.setup();
    const { container } = renderPagina();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [archivoExcel([
          ['Nombre completo', 'Documento'],
          ['Ana Pérez', '1001'],
          ['Luis Gómez', '2002'],
        ])],
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Confirmar importación' }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear).toHaveBeenCalledWith(expect.objectContaining({ nombreCompleto: 'Luis Gómez', documento: '2002' }), 'ana@x.com', 'id-nuevo');
  });
});
