import React from 'react';
import { Proyecto } from '@/types';
import { useData } from '@/contexts/DataContext';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Button } from '@/components/ui/button';
import { Calculator, CalendarCheck, CalendarRange, ChevronLeft, ChevronRight, Clock, Loader2, Save, TrendingUp, Wallet } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, pct, plural } from '@/components/shared/metricas/formatos';
import { cn, formatCurrency } from '@/lib/utils';

interface FaseProyeccionProps {
    proyecto: Proyecto;
}

const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const availableYears = ['2025', '2026', '2027', '2028', '2029', '2030'];

/**
 * Proyección mensual del proyecto: un valor por mes del año elegido. Cada cambio se guarda al
 * escribir (como antes); "Guardar proyección" marca la fase como guardada y registra la fecha.
 * Encima, fuera de la tarjeta, la franja de KPIs: total del año, cuántos meses tienen valor, el
 * promedio de esos meses y el mes más alto; bajo cada mes con valor, una barra con su peso dentro del total.
 */
export function FaseProyeccion({ proyecto }: FaseProyeccionProps) {
    const { updateProyecto } = useData();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = React.useState(false);
    const [selectedYear, setSelectedYear] = React.useState(new Date().getFullYear().toString());

    const hoy = new Date();
    const valoresAnio = (proyecto.proyeccion || {})[selectedYear] || {};
    const valorMes = (mes: string) => Number(valoresAnio[mes]) || 0;
    const total = meses.reduce((acc, mes) => acc + valorMes(mes), 0);
    const mesesConValor = meses.filter((mes) => valorMes(mes) > 0);
    const promedio = mesesConValor.length > 0 ? total / mesesConValor.length : 0;
    const mayor = mesesConValor.reduce<string | null>((max, mes) => (max === null || valorMes(mes) > valorMes(max) ? mes : max), null);
    const indiceAnio = availableYears.indexOf(selectedYear);
    const ultimoGuardado = proyecto.metadataFases?.['proyeccion']?.lastUpdated;

    const handleSave = async () => {
        const now = new Date();
        setIsSaving(true);
        try {
            await updateProyecto(proyecto.id, {
                metadataFases: {
                    ...(proyecto.metadataFases || {}),
                    proyeccion: {
                        ...proyecto.metadataFases?.['proyeccion'],
                        lastUpdated: now
                    }
                },
                faseActual: 'proyeccion',
                etapaActual: 'START',
                faseGuardada: 'proyeccion',
                etapaGuardada: 'START'
            });

            toast({
                title: "Proyección guardada",
                description: "Los valores mensuales han sido actualizados."
            });
        } catch (error) {
            console.error('Error saving proyeccion:', error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo guardar la proyección."
            });
        } finally {
            setIsSaving(false);
        }
    };

    const actualizarMes = (mes: string, val: number) => {
        const currentProyeccion = proyecto.proyeccion || {};
        const yearProyeccion = currentProyeccion[selectedYear] || {};
        updateProyecto(proyecto.id, {
            proyeccion: {
                ...currentProyeccion,
                [selectedYear]: {
                    ...yearProyeccion,
                    [mes]: val
                }
            }
        });
    };

    return (
        <div className="flex w-full flex-col gap-4">
            {/* Estadísticas del año, fuera de la tarjeta: la franja de KPIs estándar, justo bajo
                las pestañas de fases. */}
            <KpiGrid>
                <KpiCard indice={0} icon={Wallet} label={`Total proyectado ${selectedYear}`} value={total} formato={fmtCOP} contexto={formatCurrency(total)} />
                <KpiCard
                    indice={1}
                    icon={CalendarCheck}
                    label="Meses con proyección"
                    value={`${mesesConValor.length} de 12`}
                    progreso={{ porcentaje: pct(mesesConValor.length, 12), etiqueta: mesesConValor.length === 12 ? 'Todo el año proyectado' : `${12 - mesesConValor.length} meses sin valor` }}
                />
                <KpiCard
                    indice={2}
                    icon={Calculator}
                    label="Promedio por mes proyectado"
                    value={mesesConValor.length > 0 ? promedio : '—'}
                    formato={fmtCOP}
                    contexto={mesesConValor.length > 0 ? `Sobre ${plural(mesesConValor.length, 'mes', 'meses')} con valor` : 'Sin meses proyectados'}
                />
                <KpiCard
                    indice={3}
                    icon={TrendingUp}
                    label="Mes más alto"
                    value={mayor ? valorMes(mayor) : '—'}
                    formato={fmtCOP}
                    contexto={mayor ? `${mayor} · ${Math.round(pct(valorMes(mayor), total))} % del total` : 'Sin meses proyectados'}
                />
            </KpiGrid>

            <section className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
                {/* Encabezado: qué es y el año que se está proyectando. */}
                <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
                    <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                            <CalendarRange className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold leading-tight text-foreground">Proyección mensual</h2>
                            <p className="mt-1 text-[13px] text-muted-foreground">Ingresa el dinero proyectado para cada mes del año. Los cambios se guardan al escribir.</p>
                        </div>
                    </div>
                    <div className="flex h-10 items-center rounded-lg border border-border bg-card p-1" role="group" aria-label="Año de la proyección">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setSelectedYear(availableYears[indiceAnio - 1])}
                            disabled={indiceAnio <= 0}
                            aria-label="Año anterior"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <span key={selectedYear} className="w-14 text-center text-sm font-semibold tabular-nums text-foreground animate-in fade-in-0 zoom-in-95 duration-200" aria-live="polite">
                            {selectedYear}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setSelectedYear(availableYears[indiceAnio + 1])}
                            disabled={indiceAnio === -1 || indiceAnio >= availableYears.length - 1}
                            aria-label="Año siguiente"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </header>

                {/* Meses: 4 por fila en escritorio (un trimestre por columna de lectura). */}
                <div key={selectedYear} className="grid grid-cols-1 gap-x-5 gap-y-5 px-6 py-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {meses.map((mes, indice) => {
                        const valor = valorMes(mes);
                        const esActual = selectedYear === String(hoy.getFullYear()) && indice === hoy.getMonth();
                        const peso = total > 0 ? (valor / total) * 100 : 0;
                        return (
                            <div
                                key={mes}
                                className="group flex min-w-0 flex-col gap-1.5 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none"
                                style={{ animationDelay: `${indice * 20}ms`, animationDuration: '300ms' }}
                            >
                                <label htmlFor={`mes-${mes}`} className="flex min-h-5 items-center justify-between gap-2 text-[13px] font-medium text-foreground">
                                    <span className="flex items-center gap-2 transition-colors group-focus-within:text-primary">
                                        {mes}
                                        {esActual && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Actual</span>}
                                    </span>
                                    {valor > 0 && total > 0 && (
                                        <span className="text-[11px] font-normal tabular-nums text-muted-foreground">{Math.round(peso)}%</span>
                                    )}
                                </label>
                                <CurrencyInput
                                    id={`mes-${mes}`}
                                    className={cn(CONTROL, 'tabular-nums', valor > 0 ? 'font-medium' : 'text-muted-foreground')}
                                    value={valor}
                                    onChange={(val) => actualizarMes(mes, val)}
                                />
                                {/* Peso del mes dentro del total del año. */}
                                <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                                    <div
                                        className={cn('h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none', mes === mayor ? 'bg-primary' : 'bg-primary/35')}
                                        style={{ width: `${peso}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>

                <footer className="flex flex-col-reverse gap-3 border-t border-border bg-muted/30 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {ultimoGuardado
                            ? `Último guardado: ${new Date(ultimoGuardado).toLocaleString('es-CO')}`
                            : 'Aún no se ha guardado esta fase'}
                    </p>
                    <Button onClick={handleSave} className="h-10 min-w-[180px] gap-2 shadow-sm" disabled={isSaving}>
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Guardar proyección
                    </Button>
                </footer>
            </section>
        </div>
    );
}
