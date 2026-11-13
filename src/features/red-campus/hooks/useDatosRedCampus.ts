import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where, type Query, type DocumentData } from 'firebase/firestore';
import { db } from '@/firebase';
import { convertDoc } from '@/services/firebaseService';
import {
  COLECCIONES_RED_CAMPUS as COL,
  type ActividadRedCampus, type AliadoRedCampus, type CompromisoRedCampus, type ContactoRedCampus, type DocumentoRedCampus, type EventoHistorialRedCampus, type InteraccionRedCampus, type OportunidadRedCampus,
  type FinancieroProyectoRedCampus, type MovimientoFinancieroRedCampus, type ProyectoRedCampus,
} from '../data/redCampusData';
import { usePermisosRedCampus } from './usePermisosRedCampus';
import type { RecursoRedCampus } from '../reglas/permisos';

interface Resultado<T> {
  datos: T[];
  /** Hasta la primera respuesta (o hasta que Firestore la rechaza): para mostrar un esqueleto sin que gire para siempre. */
  cargando: boolean;
}

/**
 * Suscripción en tiempo real a una colección de Red Campus. El Gestor de proyectos solo puede leer lo suyo (firestore.rules), así que su
 * consulta lleva el filtro `visiblePara array-contains su correo`; el Líder y el acceso total leen la colección completa. Sin permiso de
 * lectura (o sin función cargada) no se suscribe.
 */
function useColeccionRedCampus<T extends { id: string }>(
  coleccion: string,
  ajustar?: (q: Query<DocumentData>, soloLoSuyo: boolean) => Query<DocumentData>,
  claveAjuste = '',
  /** De qué recurso se pregunta si puede leer: no todos leen lo mismo (Dirección Financiera lee los proyectos pero no los aliados). */
  recurso: RecursoRedCampus | 'historial' | 'documentos' = 'aliados',
): Resultado<T> {
  const permisos = usePermisosRedCampus();
  const { email, soloLoSuyo } = permisos;
  const puedeLeer = permisos.lee?.[recurso] ?? permisos.puedeLeer;
  const [datos, setDatos] = useState<T[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!puedeLeer) {
      setDatos([]);
      setCargando(false);
      return;
    }
    setCargando(true);
    let q: Query<DocumentData> = collection(db, coleccion);
    if (soloLoSuyo) q = query(q, where('visiblePara', 'array-contains', email));
    if (ajustar) q = ajustar(q, soloLoSuyo);
    return onSnapshot(
      q,
      (snap) => {
        setDatos(snap.docs.map((d) => convertDoc<T>(d)));
        setCargando(false);
      },
      () => setCargando(false),
    );
    // `ajustar` cambia en cada render: lo que importa es su clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coleccion, puedeLeer, soloLoSuyo, email, claveAjuste]);

  return useMemo(() => ({ datos, cargando: puedeLeer && cargando }), [datos, cargando, puedeLeer]);
}

const porFechaDesc = <T extends { createdAt?: Date }>(lista: T[]) =>
  [...lista].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

export function useAliados(): Resultado<AliadoRedCampus> {
  const r = useColeccionRedCampus<AliadoRedCampus>(COL.aliados);
  return useMemo(() => ({ ...r, datos: [...r.datos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }), [r]);
}

export function useContactos(): Resultado<ContactoRedCampus> {
  return useColeccionRedCampus<ContactoRedCampus>(COL.contactos);
}

export function useOportunidades(): Resultado<OportunidadRedCampus> {
  const r = useColeccionRedCampus<OportunidadRedCampus>(COL.oportunidades);
  return useMemo(() => ({ ...r, datos: porFechaDesc(r.datos) }), [r]);
}

export function useInteracciones(): Resultado<InteraccionRedCampus> {
  const r = useColeccionRedCampus<InteraccionRedCampus>(COL.interacciones);
  return useMemo(() => ({ ...r, datos: [...r.datos].sort((a, b) => b.fecha.localeCompare(a.fecha)) }), [r]);
}

/** Compromisos, los que vencen primero arriba. */
export function useCompromisos(): Resultado<CompromisoRedCampus> {
  const r = useColeccionRedCampus<CompromisoRedCampus>(COL.compromisos);
  return useMemo(() => ({ ...r, datos: [...r.datos].sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite)) }), [r]);
}

/** Proyectos y convenios, los más recientes primero. */
export function useProyectos(): Resultado<ProyectoRedCampus> {
  const r = useColeccionRedCampus<ProyectoRedCampus>(COL.proyectos, undefined, '', 'proyectos');
  return useMemo(() => ({ ...r, datos: porFechaDesc(r.datos) }), [r]);
}

/** Actividades de los cronogramas, las que terminan primero arriba. */
export function useActividades(): Resultado<ActividadRedCampus> {
  const r = useColeccionRedCampus<ActividadRedCampus>(COL.actividades);
  return useMemo(() => ({ ...r, datos: [...r.datos].sort((a, b) => a.fechaFin.localeCompare(b.fechaFin)) }), [r]);
}

/** Presupuestos de los proyectos. Solo los lee el Líder, Dirección Financiera y el acceso total (firestore.rules); para el resto no se suscribe. */
export function useFinancieros(): Resultado<FinancieroProyectoRedCampus> {
  return useColeccionRedCampus<FinancieroProyectoRedCampus>(COL.financiero, undefined, '', 'financiero');
}

/** Movimientos de plata de los proyectos (aportes, inversiones, desembolsos), los más recientes primero. Mismo régimen de lectura que los presupuestos. */
export function useMovimientos(): Resultado<MovimientoFinancieroRedCampus> {
  const r = useColeccionRedCampus<MovimientoFinancieroRedCampus>(COL.movimientos, undefined, '', 'movimientos');
  return useMemo(() => ({ ...r, datos: [...r.datos].sort((a, b) => b.fecha.localeCompare(a.fecha)) }), [r]);
}

/**
 * Documentos (propuestas, presupuestos, convenios…), los más recientes primero. Cada quien lee solo lo que las reglas le dejan leer: el Gestor, lo suyo
 * (`visiblePara`, sin los presupuestos, que nunca llevan esa lista); Dirección Financiera y Dirección Académica, los tipos que aprueban, y para eso su consulta
 * lleva el filtro de tipo; el Líder y el acceso total, todo.
 */
export function useDocumentos(): Resultado<DocumentoRedCampus> {
  const { documentos } = usePermisosRedCampus();
  const tipos = documentos.tiposLeidos;
  const r = useColeccionRedCampus<DocumentoRedCampus>(
    COL.documentos,
    (q, soloLoSuyo) => (soloLoSuyo || tipos === null ? q : query(q, where('tipo', 'in', [...tipos]))),
    tipos === null ? 'todos' : tipos.join('|'),
    'documentos',
  );
  return useMemo(() => ({ ...r, datos: porFechaDesc(r.datos) }), [r]);
}

/** Línea de tiempo de un aliado: sus eventos, del más reciente al más antiguo. */
export function useHistorialAliado(aliadoId: string | undefined): Resultado<EventoHistorialRedCampus> {
  const r = useColeccionRedCampus<EventoHistorialRedCampus>(
    COL.historial,
    aliadoId ? (q) => query(q, where('aliadoId', '==', aliadoId)) : undefined,
    aliadoId ?? '',
  );
  return useMemo(() => ({ cargando: r.cargando, datos: aliadoId ? porFechaDesc(r.datos) : [] }), [r, aliadoId]);
}

/**
 * Últimos `cantidad` eventos (para el Dashboard). Quien lee todo los pide ordenados y acotados en Firestore; el Gestor, que ya filtra por
 * `visiblePara`, no los ordena allí (ordenar y filtrar por array-contains exigiría un índice compuesto) y los acota aquí.
 */
export function useHistorialReciente(cantidad: number): Resultado<EventoHistorialRedCampus> {
  const r = useColeccionRedCampus<EventoHistorialRedCampus>(
    COL.historial,
    (q, soloLoSuyo) => (soloLoSuyo ? q : query(q, orderBy('createdAt', 'desc'), limit(cantidad))),
    `reciente-${cantidad}`,
  );
  return useMemo(() => ({ ...r, datos: porFechaDesc(r.datos).slice(0, cantidad) }), [r, cantidad]);
}
