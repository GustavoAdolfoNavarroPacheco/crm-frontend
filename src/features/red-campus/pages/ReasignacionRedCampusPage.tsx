import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, CalendarRange, FolderKanban, Handshake, ListChecks, Repeat, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/shared/EmptyState';
import { EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { MotivoDialog } from '../components/MotivoDialog';
import { Persona } from '../components/comunes/Persona';
import {
  elementosAsignadosA, ORDEN_REASIGNACION, reasignarElementos, responsablesConElementos, type ElementoReasignable, type ResultadoReasignacion, type TipoReasignable,
} from '../data/reasignacionStore';
import { useActividades, useAliados, useCompromisos, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

const SIN_VALOR = 'none';
const ROTULO: Record<TipoReasignable, { singular: string; plural: string }> = {
  Aliado: { singular: 'aliado', plural: 'Aliados' },
  Oportunidad: { singular: 'oportunidad', plural: 'Oportunidades en marcha' },
  Compromiso: { singular: 'compromiso', plural: 'Compromisos pendientes' },
  Proyecto: { singular: 'proyecto o convenio', plural: 'Proyectos y convenios abiertos' },
  Actividad: { singular: 'actividad', plural: 'Actividades abiertas' },
};

const ICONO: Record<TipoReasignable, LucideIcon> = { Aliado: Building2, Oportunidad: Handshake, Compromiso: ListChecks, Proyecto: FolderKanban, Actividad: CalendarRange };

const cuantos = (n: number) => `${n} elemento${n === 1 ? '' : 's'}`;

/**
 * Reasignación general: pasa de una persona a otra, con un solo motivo, todo lo que tiene a su cargo en Red Campus. Solo el Líder y el acceso total
 * (las reglas de Firestore lo exigen en cada elemento, aquí o por separado). Cada elemento queda con su evento de historial y su motivo.
 */
export default function ReasignacionRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados, cargando: c1 } = useAliados();
  const { datos: oportunidades, cargando: c2 } = useOportunidades();
  const { datos: compromisos, cargando: c3 } = useCompromisos();
  const { datos: proyectos, cargando: c4 } = useProyectos();
  const { datos: actividades, cargando: c5 } = useActividades();

  const [desde, setDesde] = useState('');
  const [hacia, setHacia] = useState('');
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoReasignacion | null>(null);

  const datos = useMemo(() => ({ aliados, oportunidades, compromisos, proyectos, actividades }), [aliados, oportunidades, compromisos, proyectos, actividades]);
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const opcionesDesde = useMemo(
    () => [...responsablesConElementos(datos)].map(([correo, n]) => ({ correo, n })).sort((a, b) => nombrePersona(personas, a.correo).localeCompare(nombrePersona(personas, b.correo), 'es')),
    [datos, personas],
  );
  const elementos = useMemo(() => elementosAsignadosA(desde, datos), [desde, datos]);
  const clavesActuales = useMemo(() => elementos.map((e) => e.clave).join('|'), [elementos]);

  // Al elegir a otra persona se marca todo lo suyo: lo habitual es pasarlo todo, y se desmarca lo que no.
  useEffect(() => {
    setSeleccion(new Set(clavesActuales ? clavesActuales.split('|') : []));
  }, [desde]); // eslint-disable-line react-hooks/exhaustive-deps

  const seleccionados = useMemo(() => elementos.filter((e) => seleccion.has(e.clave)), [elementos, seleccion]);
  const porTipo = useMemo(() => {
    const mapa = new Map<TipoReasignable, ElementoReasignable[]>();
    for (const tipo of ORDEN_REASIGNACION) mapa.set(tipo, elementos.filter((e) => e.tipo === tipo));
    return mapa;
  }, [elementos]);

  const alternar = (claves: string[], marcar: boolean) => setSeleccion((previa) => {
    const nueva = new Set(previa);
    for (const c of claves) { if (marcar) nueva.add(c); else nueva.delete(c); }
    return nueva;
  });

  if (!permisos.puedeReasignar) {
    return <EmptyState icon={<Repeat />} title="Solo el Líder reasigna" description="La reasignación general la hacen el Líder de Red Campus y el acceso total, con motivo y registro. Pídesela al líder del área." />;
  }
  if (c1 || c2 || c3 || c4 || c5) return <EsqueletoTabla filas={6} columnas={3} />;

  const destinos = personas.filter((p) => p.email !== desde);
  const puedeReasignar = !!desde && !!hacia && seleccionados.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-xs">
          <label htmlFor="re-desde" className="text-sm font-medium text-foreground">De</label>
          <Select value={desde || SIN_VALOR} onValueChange={(v) => { setDesde(v === SIN_VALOR ? '' : v); setHacia(''); setResultado(null); }}>
            <SelectTrigger id="re-desde" className={CONTROL_SELECT}><SelectValue placeholder="Elige a quién se le quita" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige a quién se le quita</SelectItem>
              {opcionesDesde.map((o) => <SelectItem key={o.correo} value={o.correo}>{nombreDe(o.correo)} ({o.n})</SelectItem>)}
            </SelectContent>
          </Select>
          {desde && elementos.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1" aria-label="Lo que tiene a su cargo">
              {ORDEN_REASIGNACION.slice().reverse().map((tipo) => {
                const n = porTipo.get(tipo)?.length ?? 0;
                if (n === 0) return null;
                const Icono = ICONO[tipo];
                return (
                  <span key={tipo} title={`${n} ${n === 1 ? ROTULO[tipo].singular : ROTULO[tipo].plural.toLowerCase()}`} className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-muted/40 px-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                    <Icono className="h-3.5 w-3.5" aria-hidden="true" />{n}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <span aria-hidden="true" className="hidden items-center justify-center sm:flex">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs"><ArrowRight className="h-4 w-4" /></span>
        </span>

        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-xs">
          <label htmlFor="re-hacia" className="text-sm font-medium text-foreground">A</label>
          <Select value={hacia || SIN_VALOR} onValueChange={(v) => setHacia(v === SIN_VALOR ? '' : v)} disabled={!desde}>
            <SelectTrigger id="re-hacia" className={CONTROL_SELECT}><SelectValue placeholder="Elige quién la recibe" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige quién la recibe</SelectItem>
              {destinos.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          {hacia && <div className="pt-1"><Persona nombre={nombreDe(hacia)} className="text-xs text-muted-foreground" /></div>}
        </div>
      </section>

      {resultado && (
        <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-xs" aria-live="polite">
          <p className="text-sm font-semibold text-foreground">
            Se reasignaron {resultado.reasignados.length} de {resultado.intentados}.
          </p>
          {resultado.fallos.length > 0 && (
            <div role="alert" className="flex flex-col gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
              <p className="flex items-center gap-1.5 font-semibold"><TriangleAlert className="h-4 w-4" aria-hidden="true" /> {cuantos(resultado.fallos.length)} no se pudieron reasignar</p>
              <ul className="flex flex-col gap-1 text-xs">
                {resultado.fallos.map((f) => <li key={f.elemento.clave}><strong>{ROTULO[f.elemento.tipo].singular}</strong> «{f.elemento.nombre}»: {f.error}</li>)}
              </ul>
              <p className="text-xs">Siguen a nombre de la persona anterior, abajo: corrige lo que dice y vuelve a intentarlo solo con esos.</p>
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-fit" onClick={() => setResultado(null)}>Cerrar el resumen</Button>
        </section>
      )}

      {!desde && <EmptyState icon={<Repeat />} title={opcionesDesde.length === 0 ? 'Nadie tiene nada en marcha' : 'Elige a quién se le quita'} description={opcionesDesde.length === 0 ? 'Cuando alguien tenga aliados, oportunidades, compromisos, proyectos o actividades a cargo, aparecerá aquí.' : 'Verás todo lo que tiene a su cargo para pasarlo a otra persona.'} />}

      {desde && elementos.length === 0 && <EmptyState icon={<Repeat />} title="No tiene nada en marcha" description="Esta persona ya no tiene aliados, oportunidades, compromisos, proyectos ni actividades por reasignar." />}

      {elementos.length > 0 && (
        <>
          <div className="flex flex-col gap-4">
            {ORDEN_REASIGNACION.slice().reverse().map((tipo) => {
              const lista = porTipo.get(tipo) ?? [];
              if (lista.length === 0) return null;
              const marcados = lista.filter((e) => seleccion.has(e.clave)).length;
              const IconoTipo = ICONO[tipo];
              return (
                <section key={tipo} className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                  <label className="flex cursor-pointer items-center gap-2.5 border-b border-border bg-muted/30 px-4 py-3 text-sm font-semibold text-foreground">
                    <Checkbox
                      checked={marcados === lista.length ? true : marcados > 0 ? 'indeterminate' : false}
                      onCheckedChange={(m) => alternar(lista.map((e) => e.clave), m === true)}
                      aria-label={`Seleccionar todos: ${ROTULO[tipo].plural}`}
                    />
                    <IconoTipo className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    {ROTULO[tipo].plural}
                  </label>
                  <ul className="divide-y divide-border">
                    {lista.map((e) => (
                      <li key={e.clave}>
                        <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40">
                          <Checkbox checked={seleccion.has(e.clave)} onCheckedChange={(m) => alternar([e.clave], m === true)} className="mt-0.5" aria-label={e.nombre} />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-foreground">{e.nombre}</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">{e.detalle}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-md backdrop-blur">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {seleccionados.length === 0 ? 'No hay nada seleccionado.' : `${cuantos(seleccionados.length)} seleccionado${seleccionados.length === 1 ? '' : 's'}${hacia ? ` para pasar a ${nombreDe(hacia)}` : ''}.`}
            </p>
            <Button type="button" disabled={!puedeReasignar} onClick={() => setConfirmando(true)} className="gap-1.5">
              <Repeat className="h-4 w-4" aria-hidden="true" /> Reasignar
            </Button>
          </div>
        </>
      )}

      <MotivoDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        titulo={`Reasignar ${cuantos(seleccionados.length)}`}
        descripcion={`De ${nombreDe(desde)} a ${nombreDe(hacia)}. Cada elemento queda con este motivo en su historial.`}
        textoConfirmar="Reasignar"
        etiquetaMotivo="Motivo de la reasignación"
        onConfirmar={async (motivo) => {
          const r = await reasignarElementos(seleccionados, hacia, permisos.email, motivo, { aliados, proyectos });
          setResultado(r);
          if (r.fallos.length === 0) toast.success('Reasignación completa', { description: `${cuantos(r.reasignados.length)} pasaron a ${nombreDe(hacia)}.` });
          else toast.error('Reasignación incompleta', { description: `${r.fallos.length} de ${r.intentados} no se pudieron reasignar.` });
        }}
      />
    </div>
  );
}
