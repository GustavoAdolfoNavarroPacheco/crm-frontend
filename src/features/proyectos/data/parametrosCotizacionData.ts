// Parámetros del Cotizador (Proyectos › Cotización): lo que antes estaba escrito dentro de FaseCotizacion.tsx.
// Cambian con el tiempo (el salario mínimo y el auxilio de transporte, cada año; los salarios por perfil, con la
// nómina), así que viven en Firestore y se editan desde la propia fase. Los valores de aquí son el RESPALDO: lo que se
// usa mientras no haya nada guardado (o si la lectura falla) — son exactamente los que tenía el código.

import type { ParametrosPropiosCotizacion } from '@/types';

export interface RolCotizacion {
  /** Identificador estable: las cotizaciones guardadas lo usan como clave de los días por perfil. No se edita. */
  id: string;
  label: string;
  fullLabel: string;
  /** Salario básico mensual (COP). */
  basico: number;
  /** Bonificación mensual (COP). */
  bono: number;
  /** Otros costos mensuales del perfil (COP). */
  otros: number;
}

export interface ParametrosCotizacion {
  /** Multiplicador del básico por prestaciones y aportes (p. ej. 1.405 = 1 + 18 % + 22,5 %). */
  cargaLaboral: number;
  /** Horas productivas al mes con las que se divide el costo mensual para obtener el valor por hora. */
  horasMensuales: number;
  /** Horas de una jornada (para convertir días en horas). */
  jornada: number;
  /** Costos fijos mensuales por persona (COP). */
  costosFijos: number;
  salarioMinimo: number;
  /** Se suma al costo de quien gana hasta 2 salarios mínimos. */
  auxilioTransporte: number;
  /** AIU (administración, imprevistos y utilidad) como fracción del costo por hora: 0,10 = 10 %. Se aplica a todos los perfiles. */
  aiu: number;
  roles: RolCotizacion[];
}

export const PARAMETROS_COTIZACION_POR_DEFECTO: ParametrosCotizacion = {
  cargaLaboral: 1.405,
  horasMensuales: 156.36923076923077,
  jornada: 8,
  costosFijos: 520000,
  salarioMinimo: 1750905,
  auxilioTransporte: 249095,
  aiu: 0.1,
  roles: [
    { id: 'DB', label: 'DB', fullLabel: 'DB, Lider, Arquitecto, Scrum', basico: 6480000, bono: 1080000, otros: 0 },
    { id: 'UX', label: 'UX', fullLabel: 'Diseño UI/UX', basico: 3240000, bono: 540000, otros: 0 },
    { id: 'FM', label: 'FM', fullLabel: 'FrontEnd Medium', basico: 3240000, bono: 540000, otros: 0 },
    { id: 'BS', label: 'BS', fullLabel: 'BackEnd Senior', basico: 4320000, bono: 1620000, otros: 0 },
    { id: 'BM', label: 'BM', fullLabel: 'BackEnd Semi-Senior', basico: 3780000, bono: 1080000, otros: 0 },
    { id: 'QA', label: 'QA', fullLabel: 'QA, Test', basico: 2700000, bono: 1080000, otros: 54000 },
    { id: 'IM', label: 'IM', fullLabel: 'Implementación, Capacitación', basico: 2700000, bono: 1080000, otros: 0 },
    { id: 'MS', label: 'MS', fullLabel: 'Mobile Semi-Senior', basico: 8100000, bono: 2160000, otros: 132000 },
    { id: 'MM', label: 'MM', fullLabel: 'Mobile Medium', basico: 3240000, bono: 1080000, otros: 132000 },
    { id: 'IA', label: 'IA', fullLabel: 'BackEnd IA', basico: 3240000, bono: 1080000, otros: 0 },
  ],
};

/**
 * Valor de una hora de un perfil: (básico × carga + bono + otros + costos fijos + auxilio si aplica) ÷ horas del mes × (1 + AIU).
 * Es la fórmula de la hoja de cálculo de referencia (columna «Valor Hora»); ver parametrosCotizacionExcel.test.ts.
 */
export function valorHoraRol(rolId: string, parametros: ParametrosCotizacion): number {
  const rol = parametros.roles.find((r) => r.id === rolId);
  if (!rol) return 0;

  const aplicaAuxilio = rol.basico <= parametros.salarioMinimo * 2;
  const valorAuxilio = aplicaAuxilio ? parametros.auxilioTransporte : 0;

  const costoMensual = rol.basico * parametros.cargaLaboral + rol.bono + rol.otros + parametros.costosFijos + valorAuxilio;
  return (costoMensual / parametros.horasMensuales) * (1 + parametros.aiu);
}

const esMonto = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const esPositivo = (v: unknown): v is number => esMonto(v) && v > 0;

/**
 * Mezcla lo guardado con una base (por defecto, el respaldo del código; en un proyecto, los valores por defecto vigentes): cada valor
 * inválido, ausente (o null) o de un perfil que ya no existe se descarta y se usa el de la base, de modo que un documento incompleto o
 * dañado nunca deja el cotizador con NaN. Los perfiles siempre son los de la base (mismos ids y orden): lo guardado solo cambia sus montos.
 */
export function combinarParametrosCotizacion(guardados: unknown, base: ParametrosCotizacion = PARAMETROS_COTIZACION_POR_DEFECTO): ParametrosCotizacion {
  if (!guardados || typeof guardados !== 'object') return base;
  const g = guardados as Partial<Record<keyof ParametrosCotizacion, unknown>>;

  const rolesGuardados = Array.isArray(g.roles) ? (g.roles as Partial<RolCotizacion>[]) : [];
  return {
    cargaLaboral: esPositivo(g.cargaLaboral) ? g.cargaLaboral : base.cargaLaboral,
    horasMensuales: esPositivo(g.horasMensuales) ? g.horasMensuales : base.horasMensuales,
    jornada: esPositivo(g.jornada) ? g.jornada : base.jornada,
    costosFijos: esMonto(g.costosFijos) ? g.costosFijos : base.costosFijos,
    salarioMinimo: esPositivo(g.salarioMinimo) ? g.salarioMinimo : base.salarioMinimo,
    auxilioTransporte: esMonto(g.auxilioTransporte) ? g.auxilioTransporte : base.auxilioTransporte,
    // Los parámetros guardados antes de que existiera el AIU no lo traen: usan el de respaldo (10 %), como la hoja de referencia.
    aiu: esMonto(g.aiu) ? g.aiu : base.aiu,
    roles: base.roles.map((rolBase) => {
      const guardado = rolesGuardados.find((r) => r?.id === rolBase.id);
      return {
        ...rolBase,
        basico: esMonto(guardado?.basico) ? guardado.basico : rolBase.basico,
        bono: esMonto(guardado?.bono) ? guardado.bono : rolBase.bono,
        otros: esMonto(guardado?.otros) ? guardado.otros : rolBase.otros,
      };
    }),
  };
}

const CAMPOS_NUMERICOS = ['cargaLaboral', 'horasMensuales', 'jornada', 'costosFijos', 'salarioMinimo', 'auxilioTransporte', 'aiu'] as const;

/**
 * Lo que `editados` cambia respecto de `base`, para guardarlo en un proyecto; null si no cambia nada (el proyecto usa los valores por
 * defecto). Cada número escalar va siempre —con null cuando coincide con la base—: al guardar con `merge` el null sobrescribe un valor propio
 * anterior, así volver al valor por defecto no deja restos. De los perfiles solo van los que difieren, y de cada uno solo sus montos distintos.
 */
export function diferenciasParametrosCotizacion(base: ParametrosCotizacion, editados: ParametrosCotizacion): ParametrosPropiosCotizacion | null {
  const resultado: ParametrosPropiosCotizacion = {};
  let hayCambios = false;

  for (const campo of CAMPOS_NUMERICOS) {
    const cambia = editados[campo] !== base[campo];
    resultado[campo] = cambia ? editados[campo] : null;
    if (cambia) hayCambios = true;
  }

  const roles: NonNullable<ParametrosPropiosCotizacion['roles']> = [];
  for (const rolBase of base.roles) {
    const rol = editados.roles.find((r) => r.id === rolBase.id);
    if (!rol) continue;
    const propio: { id: string; basico?: number; bono?: number; otros?: number } = { id: rolBase.id };
    for (const monto of ['basico', 'bono', 'otros'] as const) {
      if (rol[monto] !== rolBase[monto]) propio[monto] = rol[monto];
    }
    if (Object.keys(propio).length > 1) roles.push(propio);
  }
  if (roles.length > 0) {
    resultado.roles = roles;
    hayCambios = true;
  }

  return hayCambios ? resultado : null;
}
