import type { ZodType } from 'zod';

/** Un problema de un campo. `alEnviar` marca los «obligatorio»: se muestran solo tras el primer
 * intento de guardar (no regañar a quien aún no empieza); los de formato se muestran de inmediato. */
export interface ProblemaCampo {
  campo: string;
  mensaje: string;
  alEnviar: boolean;
}

export interface ResultadoValidacion {
  valido: boolean;
  /** Un problema por campo (el primero que reporta el esquema). */
  problemas: ProblemaCampo[];
}

export type ErroresVisibles = Record<string, string | undefined>;

/** Parámetros de un `refine` que solo debe mostrarse tras intentar guardar. */
export const AL_ENVIAR = { alEnviar: true } as const;
export const MENSAJE_OBLIGATORIO = 'Este campo es obligatorio.';

/** Valida `valores` con el esquema. Una sola fuente de reglas por formulario: la misma lista sirve
 * para pintar los errores bajo cada campo y para decidir si se puede guardar. */
export function validarFormulario(esquema: ZodType, valores: unknown): ResultadoValidacion {
  const r = esquema.safeParse(valores);
  if (r.success) return { valido: true, problemas: [] };
  const vistos = new Set<string>();
  const problemas: ProblemaCampo[] = [];
  for (const issue of r.error.issues) {
    const campo = issue.path.join('.') || '_';
    if (vistos.has(campo)) continue;
    vistos.add(campo);
    const params = (issue as { params?: { alEnviar?: boolean } }).params;
    problemas.push({ campo, mensaje: issue.message, alEnviar: !!params?.alEnviar });
  }
  return { valido: false, problemas };
}

/** Errores a pintar ahora: los de formato siempre; los «obligatorio» solo si ya se intentó guardar. */
export function erroresVisibles(resultado: ResultadoValidacion, intentado: boolean): ErroresVisibles {
  const out: ErroresVisibles = {};
  for (const p of resultado.problemas) if (intentado || !p.alEnviar) out[p.campo] = p.mensaje;
  return out;
}

/** Texto para el aviso al fallar el guardado: «Revisa: Título, Responsable.» */
export function resumenProblemas(resultado: ResultadoValidacion, etiquetas: Record<string, string>): string {
  const nombres = resultado.problemas.map((p) => etiquetas[p.campo] ?? p.campo);
  return `Revisa: ${nombres.join(', ')}.`;
}
