import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { DocumentoRedCampus } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  documentos: [] as unknown[],
  cargando: false,
}));

vi.mock('../hooks/usePermisosRedCampus', () => ({
  usePermisosRedCampus: () => mocks.permisos,
  textoSoloLecturaRedCampus: (que: string, funcion?: string) => `Solo lectura (${funcion ?? 'sin función'}): ${que}.`,
}));
vi.mock('../hooks/useDatosRedCampus', () => ({
  useDocumentos: () => ({ datos: mocks.documentos, cargando: mocks.cargando }),
  useAliados: () => ({ datos: [], cargando: false }),
  useProyectos: () => ({ datos: [], cargando: false }),
}));
// La lista y el diálogo tienen sus propias pruebas: aquí solo importa qué documentos le llegan y qué botones muestra la página.
vi.mock('../components/DocumentosLista', () => ({
  DocumentosLista: ({ documentos }: { documentos: DocumentoRedCampus[] }) => <ul aria-label="lista">{documentos.map((d) => <li key={d.id}>{d.nombre}</li>)}</ul>,
}));
vi.mock('../components/DocumentoDialog', () => ({ DocumentoDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Nuevo documento</div> : null) }));

import DocumentosRedCampusPage from './DocumentosRedCampusPage';

const doc = (id: string, extra: Partial<DocumentoRedCampus> = {}): DocumentoRedCampus => ({
  id, aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', tipo: 'Informe', nombre: `Doc ${id}`, estado: 'Borrador', versiones: [], visiblePara: [], ...extra,
});

const base = { puedeLeer: false, soloLoSuyo: false, accesoTotal: false, lee: { documentos: true }, documentos: { tiposLeidos: null as string[] | null, tiposQueCrea: [] as string[], puedeCrear: false } };
const ACAD = { ...base, funcion: 'Dirección Académica', roles: ['red-campus'], documentos: { tiposLeidos: ['Propuesta', 'Informe'], tiposQueCrea: [], puedeCrear: false } };
const LIDER = { ...base, funcion: 'Líder', roles: ['red-campus'], puedeLeer: true, documentos: { tiposLeidos: null, tiposQueCrea: ['Convenio'], puedeCrear: true } };
const SIN_ACCESO = { ...base, funcion: 'Junta Directiva', roles: ['red-campus'], lee: { documentos: false } };

const dibujar = () => render(<MemoryRouter><DocumentosRedCampusPage /></MemoryRouter>);

beforeEach(() => {
  mocks.permisos = LIDER;
  mocks.documentos = [];
  mocks.cargando = false;
});

describe('DocumentosRedCampusPage', () => {
  it('mientras llegan los datos muestra el esqueleto y no el estado vacío', () => {
    mocks.cargando = true;
    const { container } = dibujar();
    expect(screen.queryByText('No hay documentos')).toBeNull();
    expect(container.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
  });

  it('sin función que lea documentos lo dice y no muestra nada', () => {
    mocks.permisos = SIN_ACCESO;
    dibujar();
    expect(screen.getByText('Sin acceso a los documentos')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'lista' })).toBeNull();
  });

  it('sin documentos lo dice, y el Líder puede crear el primero', async () => {
    const user = userEvent.setup();
    dibujar();
    expect(screen.getByText('No hay documentos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Nuevo documento/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Nuevo documento');
  });

  it('quien no crea documentos (Dirección Académica) no ve el botón y lee el aviso de lo que ve', () => {
    mocks.permisos = ACAD;
    mocks.documentos = [doc('1')];
    dibujar();
    expect(screen.queryByRole('button', { name: /Nuevo documento/ })).toBeNull();
    expect(screen.getByText(/Solo lectura \(Dirección Académica\): los documentos\./)).toBeInTheDocument();
    expect(screen.getByText(/Ves los tipos de documento que tu función aprueba/)).toBeInTheDocument();
  });

  /** Abre «Filtros» y devuelve el selector de aprobación (null si la persona no tiene nada que aprobar). */
  const selectorAprobacion = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    return screen.queryByRole('combobox', { name: /Filtrar por aprobación/ });
  };

  it('el filtro «Esperan mi aprobación» deja solo los que están en revisión y son de un tipo que esa persona aprueba', async () => {
    const user = userEvent.setup();
    mocks.permisos = ACAD;
    mocks.documentos = [
      doc('1', { estado: 'En revisión' }),                       // informe en revisión: lo aprueba Dirección Académica
      doc('2', { estado: 'Borrador' }),                          // todavía no está en revisión
      doc('3', { estado: 'En revisión', tipo: 'Propuesta' }),    // propuesta en revisión: también
      doc('4', { estado: 'Aprobado' }),
    ];
    dibujar();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    const selector = await selectorAprobacion(user);
    expect(selector).not.toBeNull();
    await user.click(selector as HTMLElement);
    await user.click(await screen.findByRole('option', { name: 'Esperan mi aprobación' }));
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Doc 1', 'Doc 3']);
    await user.click(screen.getByRole('combobox', { name: /Filtrar por aprobación/ }));
    await user.click(await screen.findByRole('option', { name: 'Todos los documentos' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });

  it('el Líder no tiene «Aprobación» por un informe: lo aprueba Dirección Académica; sí por un convenio', async () => {
    const user = userEvent.setup();
    mocks.documentos = [doc('1', { estado: 'En revisión' })];
    const { unmount } = dibujar();
    expect(await selectorAprobacion(user)).toBeNull();
    unmount();
    mocks.documentos = [doc('2', { estado: 'En revisión', tipo: 'Convenio' })];
    dibujar();
    expect(await selectorAprobacion(user)).not.toBeNull();
  });

  it('un presupuesto en revisión espera la aprobación de Dirección Financiera, no la del Líder', async () => {
    const user = userEvent.setup();
    mocks.documentos = [doc('1', { estado: 'En revisión', tipo: 'Presupuesto' })];
    const { unmount } = dibujar();
    expect(await selectorAprobacion(user)).toBeNull();
    unmount();
    mocks.permisos = { ...base, funcion: 'Dirección Financiera', roles: ['red-campus'], documentos: { tiposLeidos: ['Presupuesto'], tiposQueCrea: ['Presupuesto'], puedeCrear: true } };
    dibujar();
    expect(await selectorAprobacion(user)).not.toBeNull();
  });
});
