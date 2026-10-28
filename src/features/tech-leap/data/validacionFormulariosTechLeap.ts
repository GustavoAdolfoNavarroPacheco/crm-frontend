import { motivoValido } from '../reglas/requisitos';
import { z } from 'zod';
import { AL_ENVIAR, MENSAJE_OBLIGATORIO } from '@/lib/validarFormulario';
import { isValidCelular, isValidEmail, isValidFechaDDMMYYYY } from '@/lib/validation';

/** Reglas de los formularios de Tech Leap, en un solo lugar: cada diálogo pinta los errores y decide
 * si puede guardar con el MISMO esquema (antes cada uno repetía las reglas en dos sitios, con
 * mensajes distintos). Los «obligatorio» se muestran solo tras el primer intento de guardar. */

/** Campo de texto que no puede quedar vacío (ni solo espacios). Es un `refine` (no `.min`) porque
 * solo así el esquema conserva la marca «alEnviar» en el problema. */
const noVacio = (mensaje = MENSAJE_OBLIGATORIO) => z.string().refine((v) => v.trim().length > 0, { message: mensaje, params: AL_ENVIAR });
const obligatorio = noVacio();

/** Un dato antiguo ya guardado en otro formato no debe bloquear «Guardar»: el formato solo se exige
 * cuando la persona cambia el valor (problema real encontrado probando vacantes y candidatos). */
const formatoSoloSiCambia = (valor: string, cargado: string, esValido: (v: string) => boolean) =>
  valor.trim().length === 0 || valor === cargado || esValido(valor);

export interface ContextoVacante {
  /** Fecha de inicio tal como venía guardada al abrir el diálogo. */
  fechaCargada: string;
  /** Edición con cambio de estado: exige el motivo. */
  cambiaEstado: boolean;
}

/** `oportunidad` es el id ya resuelto (vacío si no hay una elegida). */
export const esquemaVacante = ({ fechaCargada, cambiaEstado }: ContextoVacante) =>
  z.object({
    oportunidad: obligatorio,
    titulo: obligatorio,
    responsable: obligatorio,
    fecha: z.string().refine((v) => formatoSoloSiCambia(v, fechaCargada, isValidFechaDDMMYYYY), { message: 'Usa el formato DD/MM/AAAA.' }),
    motivo: cambiaEstado ? z.string().refine((v) => motivoValido(v), { message: 'Escribe por qué cambia el estado (mínimo 3 caracteres).', params: AL_ENVIAR }) : z.string(),
  });

export const ETIQUETAS_VACANTE = { oportunidad: 'Oportunidad de origen', titulo: 'Título', responsable: 'Responsable', fecha: 'Inicio esperado', motivo: 'Motivo del cambio de estado' };

export interface ContextoCandidato {
  /** Correo y teléfono tal como venían guardados al abrir el diálogo. */
  cargado: { email: string; telefono: string };
}

export const esquemaCandidato = ({ cargado }: ContextoCandidato) =>
  z.object({
    nombre: obligatorio,
    documento: obligatorio,
    email: z.string().refine((v) => formatoSoloSiCambia(v, cargado.email, isValidEmail), { message: 'Revisa el formato: nombre@dominio.com' }),
    telefono: z.string().refine((v) => formatoSoloSiCambia(v, cargado.telefono, isValidCelular), { message: 'Teléfono inválido (7 a 20 caracteres).' }),
  });

export const ETIQUETAS_CANDIDATO = { nombre: 'Nombre completo', documento: 'Documento', email: 'Correo', telefono: 'Teléfono' };

/** `entidadTipo` distinto de «General» obliga a elegir el registro al que pertenece la tarea. */
export const esquemaTarea = z
  .object({
    titulo: obligatorio,
    fecha: obligatorio,
    responsable: obligatorio,
    entidadTipo: z.string(),
    entidadId: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.entidadTipo !== 'General' && !v.entidadId) {
      ctx.addIssue({ code: 'custom', path: ['registro'], message: 'Selecciona el registro o cambia a "General".', params: AL_ENVIAR });
    }
  });

export const ETIQUETAS_TAREA = { titulo: 'Título', fecha: 'Fecha de vencimiento', responsable: 'Responsable', registro: 'Registro' };
