import { useMemo, useState } from 'react';
import { AlertCircle, Clock, Info, Loader2, Plus, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/shared/EmptyState';
import { FILA_LISTA } from '@/components/shared/formulario/estilos';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import type { Candidato } from '../../data/candidatosData';
import type { Vacante } from '../../data/vacantesData';
import { AREA_POR_ID, JORNADA_DESCRIPCION, TECNOLOGIA_POR_ID, nombreExperiencia, normalizarTexto } from '../../data/matchingCatalogos';
import {
  PESOS_MATCH, clasificarCandidatos, perfilDeCandidato, requisitosDeVacante, resumenRequisitos,
  type CandidatoClasificado, type CriterioMatch, type NivelMatch, type ResultadoMatch,
} from '../../data/matchingCandidatos';
import { inicialesCandidato } from '../../data/postulacionesData';

/** Color del punto junto al puntaje: la única señal de nivel, para no recargar la fila. */
const PUNTO_NIVEL: Record<NivelMatch, string> = {
  Excelente: 'bg-emerald-500/70',
  Alto: 'bg-sky-500/70',
  Medio: 'bg-amber-500/70',
  Bajo: 'bg-slate-400/70',
};

const ETIQUETA_CRITERIO: Record<CriterioMatch, string> = {
  tecnologias: 'Tecnologías',
  habilidades: 'Habilidades técnicas',
  disponibilidad: 'Disponibilidad',
  experiencia: 'Experiencia',
};
const ORDEN_CRITERIOS: CriterioMatch[] = ['tecnologias', 'habilidades', 'disponibilidad', 'experiencia'];

const LOTE = 12;

const nombreTec = (id: string) => TECNOLOGIA_POR_ID.get(id)?.nombre ?? id;
const nombreArea = (id: string) => AREA_POR_ID.get(id)?.nombre ?? id;

function Chip({ children, tono = 'neutro' }: { children: React.ReactNode; tono?: 'ok' | 'falta' | 'neutro' }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center whitespace-nowrap rounded-md border px-2 text-xs',
        tono === 'ok' && 'border-primary/25 bg-primary/[0.07] text-primary',
        tono === 'falta' && 'border-dashed border-rose-300/70 text-rose-600/90 dark:text-rose-400',
        tono === 'neutro' && 'border-border bg-muted/40 text-muted-foreground',
      )}
    >
      {children}
    </span>
  );
}

function BarraCumplimiento({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-xs text-muted-foreground">No aplica</span>;
  const pct = Math.round(valor * 100);
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span className="block h-full rounded-full bg-primary/70" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-9 text-right text-xs tabular-nums text-foreground">{pct} %</span>
    </span>
  );
}

function DetalleCriterios({ match, requisitos }: { match: ResultadoMatch; requisitos: ReturnType<typeof requisitosDeVacante> }) {
  const { tecnologias, habilidades, disponibilidad, experiencia } = match;
  const cumplimientos: Record<CriterioMatch, number | null> = {
    tecnologias: tecnologias.cumplimiento,
    habilidades: habilidades.cumplimiento,
    disponibilidad: disponibilidad.cumplimiento,
    experiencia: experiencia.cumplimiento,
  };
  const marca = (ok: boolean, sinDato: boolean) => (sinDato ? 'sin dato' : ok ? 'sí' : 'no');

  return (
    <div className="mt-2 grid gap-x-8 gap-y-3 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs sm:grid-cols-2">
      {/* Solo los criterios que esta vacante exige: los demás no aportan y solo estorbarían. */}
      {ORDEN_CRITERIOS.filter((c) => cumplimientos[c] !== null).map((c) => (
        <div key={c} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-foreground">{ETIQUETA_CRITERIO[c]} <span className="text-muted-foreground">· {PESOS_MATCH[c]} pts</span></span>
            <BarraCumplimiento valor={cumplimientos[c]} />
          </div>

          {c === 'tecnologias' && (tecnologias.cumplimiento !== null) && (
            <div className="flex flex-wrap gap-1">
              {tecnologias.coinciden.map((id) => <Chip key={id} tono="ok">{nombreTec(id)}</Chip>)}
              {tecnologias.faltanRequeridas.map((id) => <Chip key={id} tono="falta">Falta {nombreTec(id)}</Chip>)}
              {tecnologias.deseablesCoinciden.map((id) => <Chip key={id} tono="ok">{nombreTec(id)} (deseable)</Chip>)}
              {tecnologias.deseablesFaltan.map((id) => <Chip key={id}>{nombreTec(id)} (deseable)</Chip>)}
            </div>
          )}

          {c === 'habilidades' && habilidades.cumplimiento !== null && (
            <div className="flex flex-wrap gap-1">
              {habilidades.coinciden.map((id) => <Chip key={id} tono="ok">{nombreArea(id)}</Chip>)}
              {habilidades.faltan.map((id) => <Chip key={id} tono="falta">Falta {nombreArea(id)}</Chip>)}
            </div>
          )}

          {c === 'disponibilidad' && (
            <ul className="flex flex-col gap-0.5 text-muted-foreground">
              <li>Modalidad {requisitos.modalidad.toLowerCase()}: {marca(disponibilidad.modalidad.cumplimiento === 1, disponibilidad.modalidad.sinDato)}{!disponibilidad.modalidad.sinDato && disponibilidad.modalidad.cumplimiento > 0 && disponibilidad.modalidad.cumplimiento < 1 ? ' (parcial)' : ''}</li>
              {disponibilidad.jornada && requisitos.jornada && (
                <li title={JORNADA_DESCRIPCION[requisitos.jornada]}>Jornada {requisitos.jornada.toLowerCase()}: {marca(disponibilidad.jornada.cumplimiento === 1, disponibilidad.jornada.sinDato)}</li>
              )}
              {disponibilidad.movilidad && (
                <li>
                  Ubicación: {disponibilidad.movilidad.sinDato ? 'sin dato' : disponibilidad.movilidad.mismaCiudad ? 'misma ciudad' : disponibilidad.movilidad.cumplimiento === 0 ? 'otra ciudad, no puede desplazarse' : 'otra ciudad, puede desplazarse'}
                </li>
              )}
            </ul>
          )}

          {c === 'experiencia' && experiencia.cumplimiento !== null && (
            <p className="text-muted-foreground">
              {experiencia.anios === undefined ? 'Sin dato de experiencia' : nombreExperiencia(experiencia.anios)} · mínimo {nombreExperiencia(experiencia.requerida).toLowerCase()}
            </p>
          )}
        </div>
      ))}
      {match.datosInferidos.length > 0 && (
        <p className="flex items-start gap-1.5 text-muted-foreground sm:col-span-2">
          <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {`Se interpretaron de su texto libre: ${match.datosInferidos.join(', ')}. Complétalos en su ficha para un resultado exacto.`}
        </p>
      )}
    </div>
  );
}

interface FilaProps {
  posicion: number;
  item: CandidatoClasificado;
  requisitos: ReturnType<typeof requisitosDeVacante>;
  expandida: boolean;
  onAlternar: () => void;
  puedePostular: boolean;
  textoSinPermiso: string;
  postulando: boolean;
  deshabilitarPostular: boolean;
  onPostular: () => void;
}

function FilaSugerido({ posicion, item, requisitos, expandida, onAlternar, puedePostular, textoSinPermiso, postulando, deshabilitarPostular, onPostular }: FilaProps) {
  const { candidato, match } = item;
  const totalRequeridas = requisitos.requeridas.length;
  const cubre = match.tecnologias.coinciden.length;
  const resumen = [
    totalRequeridas > 0 ? `Cubre ${cubre} de ${totalRequeridas} ${totalRequeridas === 1 ? 'tecnología' : 'tecnologías'}` : null,
    match.experiencia.anios !== undefined ? nombreExperiencia(match.experiencia.anios).toLowerCase() : null,
    `espera ${match.diasEspera} ${match.diasEspera === 1 ? 'día' : 'días'}`,
  ].filter(Boolean).join(' · ');

  return (
    <li className={FILA_LISTA}>
      <div className={cn('flex items-center gap-3 rounded-lg px-2 py-3 transition-colors', expandida ? 'bg-muted/40' : 'hover:bg-muted/30')}>
        <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground" aria-label={`Puesto ${posicion}`}>{posicion}</span>

        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={expandida}
          aria-label={`Ver el desglose de ${candidato.nombreCompleto}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs text-primary" aria-hidden="true">
            {inicialesCandidato(candidato.nombreCompleto)}
          </span>
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm text-foreground">{candidato.nombreCompleto}</span>
              {match.desempatePorEspera && (
                <span title="Va por delante de candidatos con el mismo puntaje porque lleva más tiempo esperando" aria-label="Prioridad por espera" className="shrink-0 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{resumen}</span>
          </span>
        </button>

        {match.puntaje !== null ? (
          <span className="flex shrink-0 items-center gap-1.5" aria-label={`Puntaje ${match.puntaje} de 100, nivel ${match.nivel?.toLowerCase()}`} title={`Afinidad ${match.nivel?.toLowerCase()}`}>
            <span className={cn('h-1.5 w-1.5 rounded-full', match.nivel && PUNTO_NIVEL[match.nivel])} aria-hidden="true" />
            <span className="text-base tabular-nums text-foreground">{match.puntaje}</span>
          </span>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">—</span>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5 bg-card text-xs hover:border-primary/40 hover:text-primary"
          disabled={!puedePostular || postulando || deshabilitarPostular}
          title={puedePostular ? undefined : textoSinPermiso}
          aria-label={`Postular a ${candidato.nombreCompleto}`}
          onClick={onPostular}
        >
          {postulando ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          Postular
        </Button>
      </div>
      {expandida && <div className="px-2 pb-2"><DetalleCriterios match={match} requisitos={requisitos} /></div>}
    </li>
  );
}

interface CandidatosSugeridosProps {
  vacante: Vacante;
  /** Candidatos que todavía se pueden postular a esta vacante. */
  candidatos: Candidato[];
  /** Ciudad de la empresa de la vacante (código DANE), para comparar con la del candidato. */
  ciudadVacante?: string;
  /** Sin datos personales el documento no se ve ni se busca por él. */
  verDatosPersonales: boolean;
  puedePostular: boolean;
  textoSinPermiso: string;
  /** Id del candidato que se está postulando ahora mismo. */
  postulandoId: string | null;
  onPostular: (candidato: Candidato) => void;
}

/**
 * Candidatos del banco de talento ordenados del que mejor encaja con la vacante al que menos
 * (ver matchingCandidatos.ts), con el desglose de por qué y un botón para postularlos.
 */
export function CandidatosSugeridos({ vacante, candidatos, ciudadVacante, verDatosPersonales, puedePostular, textoSinPermiso, postulandoId, onPostular }: CandidatosSugeridosProps) {
  const [busqueda, setBusqueda] = useState('');
  const [limite, setLimite] = useState(LOTE);
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const ahora = useMemo(() => new Date(), []);

  const clasificados = useMemo(() => clasificarCandidatos(vacante, candidatos, ahora, ciudadVacante), [vacante, candidatos, ahora, ciudadVacante]);
  const requisitos = useMemo(() => requisitosDeVacante(vacante, ciudadVacante), [vacante, ciudadVacante]);
  const resumen = useMemo(() => resumenRequisitos(vacante, ciudadVacante), [vacante, ciudadVacante]);

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busqueda);
    const conPosicion = clasificados.map((item, i) => ({ item, posicion: i + 1 }));
    if (!q) return conPosicion;
    return conPosicion.filter(({ item }) => {
      // Se busca entre TODAS las tecnologías del candidato, no solo las que pide esta vacante.
      const tecnologias = perfilDeCandidato(item.candidato).tecnologias.map(nombreTec).join(' ');
      const documento = verDatosPersonales ? item.candidato.documento : '';
      return normalizarTexto(`${item.candidato.nombreCompleto} ${documento} ${tecnologias}`).includes(q);
    });
  }, [clasificados, busqueda, verDatosPersonales]);

  const visibles = filtrados.slice(0, limite);

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Requisitos de la vacante" className="text-sm">
        {resumen.hayPerfil ? (
          <p className="text-muted-foreground">
            <span className="text-foreground">Se compara con: </span>
            {[
              ...requisitos.requeridas.map(nombreTec),
              ...requisitos.deseables.map((id) => `${nombreTec(id)} (deseable)`),
              ...requisitos.areas.map(nombreArea),
              requisitos.anios !== undefined ? `mín. ${nombreExperiencia(requisitos.anios).toLowerCase()}` : null,
              requisitos.modalidad.toLowerCase(),
              requisitos.jornada ? `jornada ${requisitos.jornada.toLowerCase()}` : null,
            ].filter(Boolean).join(' · ')}
            {resumen.inferido && (
              <span title="Parte de estos requisitos se interpretó del texto del perfil. Confírmalos en «Requisitos del perfil» de la vacante." className="ml-1.5 inline-flex align-middle">
                <Info className="h-3.5 w-3.5" aria-label="Requisitos interpretados del texto del perfil" />
              </span>
            )}
          </p>
        ) : (
          <p className="flex items-start gap-2 text-muted-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Esta vacante no tiene tecnologías, áreas ni experiencia definidas, así que el orden solo refleja la disponibilidad. Completa «Requisitos del perfil» en la vacante para un orden preciso.</span>
          </p>
        )}
      </section>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={busqueda}
          onChange={(e) => { setBusqueda(e.target.value); setLimite(LOTE); }}
          placeholder={verDatosPersonales ? 'Buscar por nombre, documento o tecnología…' : 'Buscar por nombre o tecnología…'}
          aria-label="Buscar candidato sugerido"
          maxLength={TEXT_LIMITS.busqueda}
          className="h-9 bg-card pl-9 text-sm"
        />
      </div>

      {clasificados.length === 0 ? (
        <EmptyState icon={<Users />} title="No hay candidatos para postular" description="Todos los candidatos del banco de talento ya están postulados a esta vacante." />
      ) : filtrados.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Ningún candidato coincide con «{busqueda}».</p>
      ) : (
        <>
          <ol aria-label="Candidatos ordenados por afinidad con la vacante">
            {visibles.map(({ item, posicion }) => (
              <FilaSugerido
                key={item.candidato.id}
                posicion={posicion}
                item={item}
                requisitos={requisitos}
                expandida={expandidoId === item.candidato.id}
                onAlternar={() => setExpandidoId((actual) => (actual === item.candidato.id ? null : item.candidato.id))}
                puedePostular={puedePostular}
                textoSinPermiso={textoSinPermiso}
                postulando={postulandoId === item.candidato.id}
                deshabilitarPostular={postulandoId !== null}
                onPostular={() => onPostular(item.candidato)}
              />
            ))}
          </ol>
          {filtrados.length > visibles.length && (
            <Button type="button" variant="ghost" size="sm" className="self-center text-xs text-muted-foreground" onClick={() => setLimite((l) => l + LOTE)}>
              Ver {Math.min(LOTE, filtrados.length - visibles.length)} más · {filtrados.length - visibles.length} restantes
            </Button>
          )}
        </>
      )}
    </div>
  );
}
