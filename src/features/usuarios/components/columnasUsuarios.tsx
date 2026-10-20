import type { ColumnConfig } from '@/types';
import type { UserPermission } from '@/contexts/DataContext';
import { formatearFecha, formatearIngreso, nombreDeQuienAsigno } from '../data/formatoUsuarios';
import { EtiquetasPermisos } from './EtiquetasPermisos';
import { TextoCelda } from './TextoCelda';
import { CeldaUsuario, type ColumnaTablaUsuarios } from './TablaUsuarios';

/**
 * Las columnas de «Usuarios», las mismas en Configuración y en las cuatro áreas: Usuario, Permisos, Asignado por, Fecha de asignación y
 * Último ingreso. Las áreas que tienen datos propios (la función en Tech Leap o en IA Academy, el celular) agregan las suyas con `extras`,
 * que van antes de «Asignado por»; `finales` van después de «Último ingreso» (en Configuración, «Bot Credenciales»).
 */
export function columnasEstandarUsuarios(todos: UserPermission[], extras: ColumnaTablaUsuarios[] = [], finales: ColumnaTablaUsuarios[] = []): ColumnaTablaUsuarios[] {
  return [
    { key: 'usuario', header: 'Usuario', render: (u, compacta) => <CeldaUsuario usuario={u} compacta={compacta} /> },
    { key: 'permisos', header: 'Permisos', ancho: 250, render: (u) => <EtiquetasPermisos usuario={u} /> },
    ...extras,
    { key: 'asignadoPor', header: 'Asignado por', ancho: 180, render: (u) => <TextoCelda apagado>{nombreDeQuienAsigno(u, todos)}</TextoCelda> },
    { key: 'fechaAsignacion', header: 'Fecha de asignación', ancho: 160, render: (u) => <TextoCelda apagado>{formatearFecha(u.createdAt)}</TextoCelda> },
    { key: 'ultimoIngreso', header: 'Último ingreso', ancho: 200, render: (u) => <TextoCelda apagado>{formatearIngreso(u.ultimoIngreso)}</TextoCelda> },
    ...finales,
  ];
}

/** Las columnas para el botón «Vista» (que lista las que se pueden ocultar). */
export const columnasParaVista = (columnas: ColumnaTablaUsuarios[]): ColumnConfig<unknown>[] => columnas.map((c) => ({ key: c.key, header: c.header }));

/** Las columnas que se dibujan: todas menos las ocultas. La primera («Usuario») identifica la fila y nunca se oculta. */
export const columnasQueSeVen = (columnas: ColumnaTablaUsuarios[], ocultas: ReadonlySet<string>): ColumnaTablaUsuarios[] =>
  columnas.filter((c, i) => i === 0 || !ocultas.has(c.key));
