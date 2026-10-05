import { Mail } from 'lucide-react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CampoFormulario, FilaFormulario, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { DatosLectura } from '@/components/shared/formulario/DatosLectura';
import { DetalleDosColumnas } from '@/components/shared/formulario/DetalleDosColumnas';
import { ESTADOS_TECH_LEAP, ESTADO_TECH_LEAP_STYLES, type EstadoTechLeap } from '@/types/techLeap';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import {
  CANALES_PROSPECCION_TECH_LEAP, ETAPAS_OPORTUNIDAD_TECH_LEAP, MODALIDADES_VINCULACION,
  type CanalProspeccionTechLeap, type EtapaOportunidadTechLeap, type ModalidadVinculacion, type OportunidadTechLeap,
} from '../../data/oportunidadesData';
import type { FormularioOportunidad } from '../../hooks/useFormularioOportunidad';

interface InformacionOportunidadProps {
  oportunidad: OportunidadTechLeap;
  form: FormularioOportunidad;
  /** Personas a quienes se puede asignar la oportunidad. */
  asignables: { id: string; email: string; nombre?: string }[];
  puedeVerValores: boolean;
  /** Ganada o Perdida: el valor y la modalidad quedan bloqueados (como en firestore.rules). */
  estaCerrada: boolean;
  onEnviarCorreo: () => void;
}

/**
 * Pestaña «Información» del detalle de una oportunidad, con la misma distribución que la de Vacante
 * (`DetalleDosColumnas`): seguimiento y notas a la izquierda; interlocutor y condiciones comerciales en la ficha
 * lateral. Los campos son siempre editables y se guardan juntos con «Guardar cambios».
 */
export function InformacionOportunidad({ oportunidad, form, asignables, puedeVerValores, estaCerrada, onEnviarCorreo }: InformacionOportunidadProps) {
  const principal = (
    <>
      <SeccionFormulario titulo="Seguimiento">
        <FilaFormulario>
          <CampoFormulario id="op-etapa" label="Etapa en el pipeline">
            <Select value={form.etapa} onValueChange={(v) => form.setEtapa(v as EtapaOportunidadTechLeap)}>
              <SelectTrigger id="op-etapa" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="op-estado-empresa" label="Estado de la empresa">
            <Select value={form.estadoTechLeap} onValueChange={(v) => form.setEstadoTechLeap(v as EstadoTechLeap | 'none')}>
              <SelectTrigger id="op-estado-empresa" className={CONTROL_SELECT}>
                <SelectValue placeholder="Sin estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin estado</SelectItem>
                {ESTADOS_TECH_LEAP.map((e) => (
                  <SelectItem key={e} value={e}>
                    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', ESTADO_TECH_LEAP_STYLES[e].badge)}>{e}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="op-responsable" label="Responsable">
            <Select value={form.responsableAsignado} onValueChange={form.setResponsableAsignado}>
              <SelectTrigger id="op-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Sin asignar" /></SelectTrigger>
              <SelectContent>
                {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="op-canal" label="Canal de prospección">
            <Select value={form.canalProspeccion} onValueChange={(v) => form.setCanalProspeccion(v as CanalProspeccionTechLeap | 'none')}>
              <SelectTrigger id="op-canal" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin especificar</SelectItem>
                {CANALES_PROSPECCION_TECH_LEAP.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>

        {form.cambiaEstado && (
          <CampoFormulario
            id="motivo-cambio-oportunidad"
            label="Motivo del cambio de estado"
            requerido
            ayuda="Queda en el historial con tu nombre y la fecha."
            error={form.intentadoMotivo && form.faltaMotivo && 'El motivo es obligatorio para cambiar el estado.'}
            className="animate-in fade-in-0 slide-in-from-top-1 duration-200"
          >
            <Textarea
              id="motivo-cambio-oportunidad"
              value={form.motivoCambio}
              onChange={(e) => form.setMotivoCambio(e.target.value)}
              placeholder={form.etapa === 'Perdida' ? 'Por qué se perdió la oportunidad…' : 'Por qué cambia la etapa o el estado de la empresa…'}
              maxLength={TEXT_LIMITS.comentarioCorto}
              aria-invalid={form.intentadoMotivo && form.faltaMotivo}
              className={cn(CONTROL_AREA, 'min-h-[72px]')}
            />
          </CampoFormulario>
        )}
      </SeccionFormulario>

      <SeccionFormulario titulo="Notas">
        <CampoFormulario
          id="op-observaciones"
          label="Observaciones y requerimientos"
          accionLabel={
            <span className="text-xs tabular-nums text-muted-foreground">
              {form.observaciones.length.toLocaleString('es-CO')} / {TEXT_LIMITS.comentarioLargo.toLocaleString('es-CO')}
            </span>
          }
        >
          <Textarea
            id="op-observaciones"
            value={form.observaciones}
            onChange={(e) => form.setObservaciones(e.target.value)}
            placeholder="Notas de negociación, acuerdos especiales o detalles del requerimiento…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={cn(CONTROL_AREA, 'min-h-[132px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </>
  );

  const lateral = (
    <>
      <SeccionFormulario titulo="Interlocutor">
        <DatosLectura
          apilado
          datos={[
            { etiqueta: 'Nombre', valor: oportunidad.contactoNombre },
            {
              etiqueta: 'Correo',
              valor: oportunidad.contactoEmail ? (
                <button
                  type="button"
                  onClick={onEnviarCorreo}
                  title={`Enviar correo a ${oportunidad.contactoEmail} por Gmail`}
                  className="group inline-flex max-w-full items-center gap-1.5 text-left font-medium transition-colors hover:text-primary"
                >
                  <span className="min-w-0 truncate">{oportunidad.contactoEmail}</span>
                  <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </button>
              ) : null,
            },
            { etiqueta: 'Teléfono', valor: oportunidad.contactoTelefono ? <span className="tabular-nums">{oportunidad.contactoTelefono}</span> : null },
          ]}
        />
      </SeccionFormulario>

      <SeccionFormulario titulo="Condiciones comerciales" descripcion={estaCerrada ? `Bloqueadas: la oportunidad está ${oportunidad.etapa.toLowerCase()}.` : undefined}>
        <CampoFormulario id="op-modalidad" label="Modalidad de vinculación">
          {estaCerrada ? (
            <p className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground">{form.modalidad}</p>
          ) : (
            <Select value={form.modalidad} onValueChange={(v) => form.setModalidad(v as ModalidadVinculacion)}>
              <SelectTrigger id="op-modalidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </CampoFormulario>
        <CampoFormulario id="op-valor" label="Valor estimado (COP)">
          {puedeVerValores ? (
            <CurrencyInput
              id="op-valor"
              value={form.valorEstimado}
              onChange={form.setValorEstimado}
              disabled={estaCerrada}
              className={cn(CONTROL, 'font-semibold tabular-nums disabled:opacity-70')}
            />
          ) : (
            <p className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm font-semibold text-muted-foreground" title="Solo Comercial y Líderes ven los valores">•••••</p>
          )}
        </CampoFormulario>
      </SeccionFormulario>
    </>
  );

  return <DetalleDosColumnas principal={principal} lateral={lateral} etiquetaLateral="Interlocutor y condiciones comerciales" />;
}
