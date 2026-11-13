import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { AliadoRedCampus, DocumentoRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { TIPOS_DOCUMENTO_RED_CAMPUS } from '../reglas/documentos';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  crear: vi.fn(),
  crearConArchivo: vi.fn(),
  actualizar: vi.fn(),
  subirVersion: vi.fn(),
  cambiarEstado: vi.fn(),
  eliminar: vi.fn(),
  urlDeArchivo: vi.fn(),
  toastError: vi.fn(),
  toastOk: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastOk, warning: mocks.toastWarning } }));
vi.mock('../hooks/usePermisosRedCampus', () => ({
  usePermisosRedCampus: () => mocks.permisos,
  textoSoloLecturaRedCampus: (que: string) => `Solo lectura: ${que}`,
}));
vi.mock('../hooks/useUsuariosRedCampus', () => ({
  useUsuariosRedCampus: () => [{ email: 'gestor@campuslands.com', nombre: 'Gabriela Gestora' }, { email: 'lider@campuslands.com', nombre: 'Luis Líder' }],
  nombrePersona: (personas: { email: string; nombre: string }[], correo?: string) => personas.find((p) => p.email === correo)?.nombre ?? correo ?? 'Sin asignar',
}));
vi.mock('../data/documentosStore', () => ({
  crearDocumento: mocks.crear,
  crearDocumentoConArchivo: mocks.crearConArchivo,
  actualizarDocumento: mocks.actualizar,
  subirVersionDocumento: mocks.subirVersion,
  cambiarEstadoDocumento: mocks.cambiarEstado,
  eliminarDocumento: mocks.eliminar,
}));
vi.mock('../data/almacenamientoDocumentos', () => ({ urlDeArchivo: mocks.urlDeArchivo, subirArchivo: vi.fn(), borrarArchivo: vi.fn() }));

import { DocumentoDialog } from './DocumentoDialog';
import { DocumentosLista } from './DocumentosLista';
import { EstadoDocumentoDialog } from './EstadoDocumentoDialog';
import { VersionDocumentoDialog } from './VersionDocumentoDialog';

const aliado = (): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: 'lider@campuslands.com',
  equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'],
});
const proyecto = (): ProyectoRedCampus => ({
  id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 10,
  responsable: 'gestor@campuslands.com', equipo: [], visiblePara: ['gestor@campuslands.com'],
});
const version = (n: number) => ({ version: n, ruta: `red-campus/documentos/d1/${n}_x.pdf`, nombreArchivo: `convenio_v${n}.pdf`, tamano: 2048, subidoPor: 'gestor@campuslands.com', fecha: '2026-11-05T15:00:00.000Z' });
const documento = (extra: Partial<DocumentoRedCampus> = {}): DocumentoRedCampus => ({
  id: 'd1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', tipo: 'Convenio', nombre: 'Convenio marco', estado: 'Borrador', versiones: [],
  visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], ...extra,
});

const base = { puedeLeer: true, soloLoSuyo: false, puedeReasignar: false, documentos: { tiposLeidos: null as readonly string[] | null, tiposQueCrea: [] as string[], puedeCrear: false } };
const PERMISOS_LIDER = { ...base, email: 'lider@campuslands.com', funcion: 'Líder', roles: ['red-campus'], puedeReasignar: true, documentos: { tiposLeidos: null, tiposQueCrea: TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== 'Presupuesto'), puedeCrear: true } };
const PERMISOS_GESTOR = { ...base, email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', roles: ['red-campus'], soloLoSuyo: true, documentos: { tiposLeidos: null, tiposQueCrea: TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== 'Presupuesto'), puedeCrear: true } };
const PERMISOS_FIN = { ...base, email: 'fin@campuslands.com', funcion: 'Dirección Financiera', roles: ['red-campus'], puedeLeer: false, documentos: { tiposLeidos: ['Presupuesto'], tiposQueCrea: ['Presupuesto'], puedeCrear: true } };
const PERMISOS_ACAD = { ...base, email: 'acad@campuslands.com', funcion: 'Dirección Académica', roles: ['red-campus'], puedeLeer: false, documentos: { tiposLeidos: ['Propuesta', 'Informe'], tiposQueCrea: [], puedeCrear: false } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.crear.mockResolvedValue('nuevo');
  mocks.crearConArchivo.mockResolvedValue({ id: 'nuevo', conArchivo: true });
  mocks.actualizar.mockResolvedValue(undefined);
  mocks.subirVersion.mockResolvedValue({ version: 1 });
  mocks.cambiarEstado.mockResolvedValue(undefined);
  mocks.eliminar.mockResolvedValue(undefined);
  mocks.urlDeArchivo.mockResolvedValue('https://almacen.example/archivo.pdf');
  mocks.permisos = PERMISOS_LIDER;
});

const dibujarLista = (docs: DocumentoRedCampus[], extra: { mostrarAliado?: boolean; aliados?: AliadoRedCampus[] } = {}) =>
  render(<MemoryRouter><DocumentosLista documentos={docs} aliados={extra.aliados ?? [aliado()]} proyectos={[proyecto()]} mostrarAliado={extra.mostrarAliado} /></MemoryRouter>);

const pdf = (nombre = 'Convenio final.pdf', bytes = 3000) => new File([new Uint8Array(bytes)], nombre, { type: 'application/pdf' });
/** El selector de archivos oculto de ZonaArchivo: es el único input de tipo archivo del diálogo. */
const entradaDeArchivo = (contenedor: HTMLElement = document.body) => contenedor.querySelector('input[type="file"]') as HTMLInputElement;

/** Abre el menú «⋯» del documento y devuelve el nombre de cada acción; sin menú (nada que hacer) devuelve []. */
const accionesDelMenu = async (user: ReturnType<typeof userEvent.setup>): Promise<string[]> => {
  const boton = screen.queryByRole('button', { name: /Más acciones de/ });
  if (!boton) return [];
  await user.click(boton);
  return (await screen.findAllByRole('menuitem')).map((i) => i.textContent ?? '');
};
const tiene = (acciones: string[], patron: RegExp) => acciones.some((a) => patron.test(a));

describe('DocumentosLista', () => {
  it('muestra lo esencial: nombre, tipo, proyecto, versión, estado y quién lo aprueba; el detalle del archivo queda en el historial', () => {
    dibujarLista([documento({ estado: 'En revisión', versiones: [version(2), version(1)], descripcion: 'Texto del convenio', proyectoNombre: 'Réplica regional' })]);
    expect(screen.getByText('Convenio marco')).toBeInTheDocument();
    expect(screen.getByText('En revisión')).toBeInTheDocument();
    expect(screen.getByText('Versión 2')).toBeInTheDocument();
    expect(screen.getByText(/Lo aprueba Líder/)).toBeInTheDocument();
    expect(screen.getByText(/Réplica regional/)).toBeInTheDocument();
    expect(screen.queryByText('Texto del convenio')).toBeNull();
    expect(screen.queryByText(/convenio_v2\.pdf/)).toBeNull();
  });

  it('un documento sin archivo lo dice, y no ofrece abrir ni el historial de versiones', () => {
    dibujarLista([documento()]);
    expect(screen.getByText(/Sin archivo todavía/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abrir la versión/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ver las/ })).toBeNull();
  });

  it('abrir la última versión pide la dirección en ese momento y la abre en otra pestaña; si falla, avisa', async () => {
    const user = userEvent.setup();
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    dibujarLista([documento({ versiones: [version(1)] })]);
    await user.click(screen.getByRole('button', { name: /Abrir la versión 1 de Convenio marco/ }));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://almacen.example/archivo.pdf', '_blank', 'noopener,noreferrer'));
    expect(mocks.urlDeArchivo).toHaveBeenCalledWith('red-campus/documentos/d1/1_x.pdf');

    mocks.urlDeArchivo.mockRejectedValueOnce(new Error('storage/unauthorized'));
    await user.click(screen.getByRole('button', { name: /Abrir la versión 1 de Convenio marco/ }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo abrir el archivo', { description: 'storage/unauthorized' }));
    abrir.mockRestore();
  });

  it('con varias versiones se puede ver el historial completo, con su comentario, y abrir cada una', async () => {
    const user = userEvent.setup();
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    dibujarLista([documento({ versiones: [version(2), { ...version(1), comentario: 'Primer borrador' }] })]);
    expect(screen.queryByRole('list', { name: /Versiones de Convenio marco/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Ver las 2 versiones/ }));
    const historial = screen.getByRole('list', { name: /Versiones de Convenio marco/ });
    expect(within(historial).getAllByRole('listitem')).toHaveLength(2);
    expect(within(historial).getByText(/«Primer borrador»/)).toBeInTheDocument();
    expect(within(historial).getByText(/convenio_v2\.pdf/)).toBeInTheDocument();
    await user.click(within(historial).getByRole('button', { name: /Abrir la versión 1/ }));
    await waitFor(() => expect(mocks.urlDeArchivo).toHaveBeenCalledWith('red-campus/documentos/d1/1_x.pdf'));
    abrir.mockRestore();
  });

  it('el Líder tiene subir, cambiar el estado, editar y eliminar en «⋯»; el Gestor, todo menos eliminar', async () => {
    const user = userEvent.setup();
    const { unmount } = dibujarLista([documento()]);
    const lider = await accionesDelMenu(user);
    for (const nombre of [/Subir una versión/, /Cambiar el estado/, /Editar/, /Eliminar/]) expect(tiene(lider, nombre)).toBe(true);
    unmount();

    mocks.permisos = PERMISOS_GESTOR;
    dibujarLista([documento()]);
    const gestor = await accionesDelMenu(user);
    for (const nombre of [/Subir una versión/, /Cambiar el estado/, /Editar/]) expect(tiene(gestor, nombre)).toBe(true);
    expect(tiene(gestor, /Eliminar/)).toBe(false);
  });

  it('un documento bloqueado no se sube ni se edita; solo quien lo aprueba o el Líder lo puede mover o eliminar', async () => {
    const user = userEvent.setup();
    const bloqueado = documento({ estado: 'Aprobado', versiones: [version(1)] });
    mocks.permisos = PERMISOS_GESTOR;
    const { unmount } = dibujarLista([bloqueado]);
    expect(await accionesDelMenu(user)).toEqual([]);
    unmount();

    mocks.permisos = PERMISOS_LIDER;
    dibujarLista([bloqueado]);
    const lider = await accionesDelMenu(user);
    expect(tiene(lider, /Subir una versión/)).toBe(false);
    expect(tiene(lider, /Editar/)).toBe(false);
    expect(tiene(lider, /Cambiar el estado/)).toBe(true);
    expect(tiene(lider, /Eliminar/)).toBe(true);
  });

  it('Dirección Académica ve solo lo que aprueba: cambiar el estado de un informe en revisión, pero no subir, editar ni eliminar', async () => {
    const user = userEvent.setup();
    mocks.permisos = PERMISOS_ACAD;
    dibujarLista([documento({ tipo: 'Informe', estado: 'En revisión', versiones: [version(1)] })]);
    const acciones = await accionesDelMenu(user);
    expect(tiene(acciones, /Cambiar el estado/)).toBe(true);
    for (const nombre of [/Subir una versión/, /Editar/, /Eliminar/]) expect(tiene(acciones, nombre)).toBe(false);
    expect(screen.getByText(/Lo aprueba Dirección Académica/)).toBeInTheDocument();
  });

  it('un presupuesto lo mueve y lo elimina Dirección Financiera; el Líder no lo sube ni lo edita, pero sí lo reabre una vez aprobado', async () => {
    const user = userEvent.setup();
    mocks.permisos = PERMISOS_LIDER;
    const { unmount } = dibujarLista([documento({ tipo: 'Presupuesto', estado: 'Borrador' })]);
    expect(await accionesDelMenu(user)).toEqual([]);
    unmount();
    dibujarLista([documento({ tipo: 'Presupuesto', estado: 'Aprobado', versiones: [version(1)] })]);
    const acciones = await accionesDelMenu(user);
    expect(tiene(acciones, /Cambiar el estado/)).toBe(true);
    expect(tiene(acciones, /Eliminar/)).toBe(false);
  });

  it('eliminar exige motivo y lo manda al store', async () => {
    const user = userEvent.setup();
    const d = documento({ versiones: [version(1)] });
    dibujarLista([d]);
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Eliminar Convenio marco/ }));
    await user.type(await screen.findByLabelText(/Motivo/), 'Se subió por error');
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(d, 'Se subió por error', 'lider@campuslands.com'));
  });

  it('muestra el aliado con enlace solo si se pide y quien mira puede leer aliados; sin documentos dice que no hay', () => {
    const { unmount } = dibujarLista([documento()], { mostrarAliado: true });
    expect(screen.getByRole('link', { name: 'Alcaldía de Prueba' })).toHaveAttribute('href', '/red-campus/aliados/a1');
    unmount();
    mocks.permisos = PERMISOS_FIN;
    const sinAcceso = dibujarLista([documento({ tipo: 'Presupuesto' })], { mostrarAliado: true });
    expect(screen.queryByRole('link', { name: 'Alcaldía de Prueba' })).toBeNull();
    expect(screen.getByText(/Alcaldía de Prueba/)).toBeInTheDocument();
    sinAcceso.unmount();
    render(<MemoryRouter><DocumentosLista documentos={[]} aliados={[]} proyectos={[]} vacio="Este aliado aún no tiene documentos." /></MemoryRouter>);
    expect(screen.getByText('Este aliado aún no tiene documentos.')).toBeInTheDocument();
  });
});

describe('VersionDocumentoDialog', () => {
  const abrir = (d: DocumentoRedCampus | null = documento({ versiones: [version(1)] }), alCerrar = vi.fn()) => {
    const r = render(<VersionDocumentoDialog open onOpenChange={alCerrar} documento={d} />);
    return { ...r, alCerrar };
  };

  it('sin archivo no sube nada y lo pide', async () => {
    const user = userEvent.setup();
    abrir();
    expect(screen.getByText(/será la versión 2/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Subir versión' }));
    expect(await screen.findByText('Elige el archivo de la versión.')).toBeInTheDocument();
    expect(mocks.subirVersion).not.toHaveBeenCalled();
  });

  it('un archivo que no sirve (tipo o peso) se rechaza al elegirlo, sin subir nada', async () => {
    const user = userEvent.setup({ applyAccept: false });
    abrir();
    await user.upload(entradaDeArchivo(), new File(['x'], 'programa.exe'));
    expect(mocks.toastError).toHaveBeenCalledWith('Ese archivo no sirve', { description: expect.stringMatching(/no se admite/) });
    expect(screen.queryByText('programa.exe')).toBeNull();
  });

  it('sube la versión con su comentario, a nombre de quien la sube, y cierra', async () => {
    const user = userEvent.setup();
    const d = documento({ versiones: [version(1)] });
    const { alCerrar } = abrir(d);
    const archivo = pdf();
    await user.upload(entradaDeArchivo(), archivo);
    expect(await screen.findByText('Convenio final.pdf')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Comentario'), 'Con las cláusulas nuevas');
    await user.click(screen.getByRole('button', { name: 'Subir versión' }));
    await waitFor(() => expect(mocks.subirVersion).toHaveBeenCalledWith(d, archivo, 'Con las cláusulas nuevas', 'lider@campuslands.com'));
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.subirVersion.mockRejectedValue(new Error('El documento está aprobado: reábrelo antes de cambiarlo.'));
    const { alCerrar } = abrir();
    await user.upload(entradaDeArchivo(), pdf());
    await user.click(await screen.findByRole('button', { name: 'Subir versión' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo subir la versión', { description: 'El documento está aprobado: reábrelo antes de cambiarlo.' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});

describe('EstadoDocumentoDialog', () => {
  const abrir = (d: DocumentoRedCampus, alCerrar = vi.fn()) => {
    render(<EstadoDocumentoDialog open onOpenChange={alCerrar} documento={d} />);
    return alCerrar;
  };
  const elegirEstado = async (user: ReturnType<typeof userEvent.setup>, estado: string) => {
    await user.click(screen.getByRole('combobox', { name: /Nuevo estado/ }));
    await user.click(await screen.findByRole('option', { name: estado }));
  };

  it('ofrece solo los estados a los que esta función puede llevarlo', async () => {
    const user = userEvent.setup();
    mocks.permisos = PERMISOS_GESTOR;
    abrir(documento());
    await user.click(screen.getByRole('combobox', { name: /Nuevo estado/ }));
    const opciones = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(opciones).toEqual(['Elige el estado', 'En revisión']);
  });

  it('rechazar pide el motivo y no cambia nada sin él; con motivo lo manda al store', async () => {
    const user = userEvent.setup();
    mocks.permisos = { ...PERMISOS_ACAD, documentos: { ...PERMISOS_ACAD.documentos } };
    const d = documento({ tipo: 'Informe', estado: 'En revisión', versiones: [version(1)] });
    const alCerrar = abrir(d);
    await elegirEstado(user, 'Rechazado');
    expect(screen.getByText('Motivo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    expect(await screen.findByText(/Escribe el motivo/)).toBeInTheDocument();
    expect(mocks.cambiarEstado).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Motivo/), 'Falta el anexo técnico');
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledWith(d, 'Rechazado', 'acad@campuslands.com', 'Falta el anexo técnico'));
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('aprobar no pide motivo: el comentario es opcional', async () => {
    const user = userEvent.setup();
    mocks.permisos = PERMISOS_ACAD;
    const d = documento({ tipo: 'Informe', estado: 'En revisión', versiones: [version(1)] });
    abrir(d);
    await elegirEstado(user, 'Aprobado');
    expect(screen.getByText('Comentario')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledWith(d, 'Aprobado', 'acad@campuslands.com', undefined));
  });

  it('reabrir un documento aprobado pide motivo', async () => {
    const user = userEvent.setup();
    abrir(documento({ estado: 'Aprobado', versiones: [version(1)] }));
    await elegirEstado(user, 'Borrador');
    expect(screen.getByText('Motivo')).toBeInTheDocument();
  });

  it('sin elegir el estado no cambia nada', async () => {
    const user = userEvent.setup();
    abrir(documento({ estado: 'En revisión' }));
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    expect(await screen.findByText('Elige el nuevo estado.')).toBeInTheDocument();
    expect(mocks.cambiarEstado).not.toHaveBeenCalled();
  });
});

describe('DocumentoDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof DocumentoDialog>> = {}) => {
    const alCerrar = vi.fn();
    render(<DocumentoDialog open onOpenChange={alCerrar} aliados={[aliado()]} proyectos={[proyecto()]} aliadoInicialId="a1" {...extra} />);
    return alCerrar;
  };

  it('crear: pide el tipo y el nombre y no escribe nada si faltan', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('Elige el tipo de documento.')).toBeInTheDocument();
    expect(screen.getByText('Escribe el nombre del documento.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
    expect(mocks.crearConArchivo).not.toHaveBeenCalled();
  });

  it('el Líder elige entre todos los tipos menos el presupuesto', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('combobox', { name: /Tipo de documento/ }));
    const tipos = (await screen.findAllByRole('option')).map((o) => o.textContent).filter((t) => t !== 'Elige el tipo');
    expect(tipos).toEqual(TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== 'Presupuesto'));
  });

  it('Dirección Financiera, que no lee aliados, elige un proyecto y su único tipo, presupuesto, ya viene elegido', async () => {
    const user = userEvent.setup();
    mocks.permisos = PERMISOS_FIN;
    const alCerrar = abrir({ aliados: [], aliadoInicialId: undefined });
    expect(screen.getByRole('combobox', { name: /Tipo de documento/ })).toHaveTextContent('Presupuesto');
    await user.type(screen.getByLabelText(/Nombre/), 'Presupuesto 2026');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('Elige el proyecto o convenio al que pertenece.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: /Proyecto o convenio/ }));
    await user.click(await screen.findByRole('option', { name: /Réplica regional/ }));
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    expect(mocks.crear).toHaveBeenCalledWith(
      { aliado: { id: 'a1', nombre: 'Alcaldía de Prueba', responsable: 'gestor@campuslands.com', equipo: [] }, proyecto: expect.objectContaining({ id: 'p1' }) },
      { tipo: 'Presupuesto', nombre: 'Presupuesto 2026', descripcion: '' },
      'fin@campuslands.com',
    );
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('crear con archivo: el nombre se propone desde el archivo y se crea y sube de una vez', async () => {
    const user = userEvent.setup();
    mocks.permisos = { ...PERMISOS_LIDER, documentos: { ...PERMISOS_LIDER.documentos, tiposQueCrea: ['Convenio'] } };
    const alCerrar = abrir();
    const archivo = pdf('Convenio marco 2026.pdf');
    await user.upload(entradaDeArchivo(), archivo);
    expect(await screen.findByLabelText(/Nombre/)).toHaveValue('Convenio marco 2026');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.crearConArchivo).toHaveBeenCalledTimes(1));
    expect(mocks.crearConArchivo.mock.calls[0][0]).toMatchObject({ aliado: { id: 'a1' } });
    expect(mocks.crearConArchivo.mock.calls[0][1]).toMatchObject({ tipo: 'Convenio', nombre: 'Convenio marco 2026' });
    expect(mocks.crearConArchivo.mock.calls[0][2]).toBe(archivo);
    expect(mocks.crearConArchivo.mock.calls[0][4]).toBe('lider@campuslands.com');
    expect(mocks.toastOk).toHaveBeenCalledWith('Documento registrado', expect.anything());
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('si el documento se crea pero el archivo no sube, avisa con una advertencia y no pierde el documento', async () => {
    const user = userEvent.setup();
    mocks.permisos = { ...PERMISOS_LIDER, documentos: { ...PERMISOS_LIDER.documentos, tiposQueCrea: ['Convenio'] } };
    mocks.crearConArchivo.mockResolvedValue({ id: 'nuevo', conArchivo: false, errorArchivo: new Error('storage/unauthorized') });
    const alCerrar = abrir();
    await user.upload(entradaDeArchivo(), pdf());
    await user.click(await screen.findByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.toastWarning).toHaveBeenCalledWith('El documento se creó, pero el archivo no se subió', { description: expect.stringContaining('storage/unauthorized') }));
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('crear sin archivo es válido: queda en borrador y el archivo se sube después', async () => {
    const user = userEvent.setup();
    mocks.permisos = { ...PERMISOS_LIDER, documentos: { ...PERMISOS_LIDER.documentos, tiposQueCrea: ['Acta'] } };
    abrir();
    await user.type(screen.getByLabelText(/Nombre/), 'Acta de la reunión');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    expect(mocks.crear.mock.calls[0][1]).toMatchObject({ tipo: 'Acta', nombre: 'Acta de la reunión' });
    expect(mocks.crearConArchivo).not.toHaveBeenCalled();
  });

  it('editar: cambia el nombre y la descripción; el tipo no se puede cambiar', async () => {
    const user = userEvent.setup();
    const d = documento();
    abrir({ documento: d });
    expect(screen.queryByRole('combobox', { name: /Tipo de documento/ })).toBeNull();
    const nombre = screen.getByLabelText(/Nombre/);
    await user.clear(nombre);
    await user.type(nombre, 'Convenio marco v2');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][0]).toBe(d);
    expect(mocks.actualizar.mock.calls[0][1]).toMatchObject({ nombre: 'Convenio marco v2' });
    expect(mocks.actualizar.mock.calls[0][1]).not.toHaveProperty('proyecto');
    expect(mocks.actualizar.mock.calls[0][3]).toBe('lider@campuslands.com');
  });

  it('el Gestor no ve el selector de proyecto al editar: mover el documento (quién lo ve) es del Líder', () => {
    mocks.permisos = PERMISOS_GESTOR;
    const { unmount } = render(<DocumentoDialog open onOpenChange={vi.fn()} aliados={[aliado()]} proyectos={[proyecto()]} documento={documento()} />);
    expect(screen.queryByText('Proyecto o convenio')).toBeNull();
    unmount();
    mocks.permisos = PERMISOS_LIDER;
    render(<DocumentoDialog open onOpenChange={vi.fn()} aliados={[aliado()]} proyectos={[proyecto()]} documento={documento()} />);
    expect(screen.getByText('Proyecto o convenio')).toBeInTheDocument();
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.permisos = { ...PERMISOS_LIDER, documentos: { ...PERMISOS_LIDER.documentos, tiposQueCrea: ['Acta'] } };
    mocks.crear.mockRejectedValue(new Error('No hay permiso'));
    const alCerrar = abrir();
    await user.type(screen.getByLabelText(/Nombre/), 'Acta');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo guardar el documento', { description: 'No hay permiso' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});
