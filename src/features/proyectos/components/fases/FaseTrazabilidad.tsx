import { useState, useEffect, useRef } from 'react';
import { Save, Plus, Trash2, Route, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useData } from '@/contexts/DataContext';
import { Proyecto, Visita } from '@/types';
import { TEXT_LIMITS } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { CampoFormulario, ChipOpcion } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';

interface FaseTrazabilidadProps {
    proyecto: Proyecto;
}

/** Atajos del campo Medio: un clic lo llena; se puede seguir escribiendo cualquier otro. */
const MEDIOS_RAPIDOS = ['Presencial', 'Virtual', 'Google Meet', 'Teams', 'Llamada'];

/** La fecha puede llegar como Date, texto ISO o Timestamp de Firestore. */
function comoFecha(valor: unknown): Date | null {
    if (!valor) return null;
    if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
    if (typeof valor === 'string') {
        const f = new Date(valor);
        return Number.isNaN(f.getTime()) ? null : f;
    }
    if (typeof valor === 'object' && 'toDate' in valor && typeof (valor as { toDate: unknown }).toDate === 'function') {
        return (valor as { toDate: () => Date }).toDate();
    }
    return null;
}

function fechaInput(valor: unknown): string {
    if (typeof valor === 'string') return valor.split('T')[0];
    const f = comoFecha(valor);
    return f ? f.toISOString().split('T')[0] : '';
}

function fechaLegible(valor: unknown): string {
    const f = comoFecha(valor);
    return f ? f.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Sin fecha';
}

function nuevaVisita(): Visita {
    return { id: crypto.randomUUID(), fecha: new Date(), ubicacion: '', descripcion: '', medio: '' };
}

/**
 * Trazabilidad: historial de visitas, reuniones y agendamientos del proyecto, como una línea de
 * tiempo — cada visita numerada, con su fecha legible arriba y sus datos debajo. Los cambios
 * quedan en pantalla hasta pulsar "Guardar trazabilidad" (igual que antes).
 */
export function FaseTrazabilidad({ proyecto }: FaseTrazabilidadProps) {
    const { updateProyecto } = useData();
    const { toast } = useToast();
    const [visitas, setVisitas] = useState<Visita[]>(proyecto.trazabilidad || []);
    const [isSaving, setIsSaving] = useState(false);
    // Visita recién agregada: se desplaza a la vista y se enfoca su primer campo.
    const [recienAgregada, setRecienAgregada] = useState<string | null>(null);
    const listaRef = useRef<HTMLOListElement>(null);

    useEffect(() => {
        if (!proyecto.trazabilidad || proyecto.trazabilidad.length === 0) {
            if (visitas.length === 0) {
                setVisitas([nuevaVisita()]);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [proyecto.id]);

    useEffect(() => {
        if (!recienAgregada) return;
        const item = listaRef.current?.querySelector<HTMLElement>(`[data-visita="${recienAgregada}"]`);
        item?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        item?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
        setRecienAgregada(null);
    }, [recienAgregada]);

    const handleAddVisita = () => {
        const visita = nuevaVisita();
        setVisitas([...visitas, visita]);
        setRecienAgregada(visita.id);
    };

    const handleRemoveVisita = (id: string) => {
        setVisitas(visitas.filter(v => v.id !== id));
    };

    const handleChange = <K extends keyof Visita>(id: string, field: K, value: Visita[K]) => {
        setVisitas(visitas.map(v =>
            v.id === id ? { ...v, [field]: value } : v
        ));
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await updateProyecto(proyecto.id, {
                trazabilidad: visitas,
                faseActual: 'trazabilidad',
                etapaActual: 'START',
                faseGuardada: 'trazabilidad',
                etapaGuardada: 'START'
            });

            toast({
                title: "Trazabilidad actualizada",
                description: "Las visitas han sido guardadas exitosamente."
            });
        } catch (error) {
            console.error('Error saving trazabilidad:', error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo guardar la trazabilidad."
            });
        } finally {
            setIsSaving(false);
        }
    };

    const conContenido = visitas.filter(v => v.ubicacion.trim() || v.medio.trim() || v.descripcion.trim()).length;

    return (
        <section className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
                <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                        <Route className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="text-base font-semibold leading-tight text-foreground">Historial de visitas y seguimiento</h2>
                        <p className="mt-1 text-[13px] text-muted-foreground">Registra agendamientos, reuniones y visitas con el cliente, en orden.</p>
                    </div>
                </div>
                <Button onClick={handleAddVisita} variant="outline" className="h-10 gap-2 bg-card">
                    <Plus className="h-4 w-4" />
                    Agregar visita
                </Button>
            </header>

            {/* Línea de tiempo: un punto numerado por visita, unidos por una línea vertical. */}
            <ol ref={listaRef} className="px-6 py-6">
                {visitas.map((visita, index) => {
                    const ultima = index === visitas.length - 1;
                    return (
                        <li
                            key={visita.id}
                            data-visita={visita.id}
                            className="relative flex gap-4 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-300 motion-reduce:animate-none"
                            style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                        >
                            <div className="flex flex-col items-center" aria-hidden="true">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold tabular-nums text-primary-foreground shadow-sm ring-4 ring-primary/10">
                                    {index + 1}
                                </span>
                                {!ultima && <span className="w-px flex-1 bg-border" />}
                            </div>

                            <div className={cn('group min-w-0 flex-1', !ultima && 'pb-6')}>
                                <div className="flex min-h-8 items-center justify-between gap-3">
                                    <p className="min-w-0 text-sm">
                                        <span className="font-semibold text-foreground">Visita {index + 1}</span>
                                        <span className="text-muted-foreground"> · {fechaLegible(visita.fecha)}</span>
                                    </p>
                                    {visitas.length > 1 && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 gap-1.5 px-2 text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                                            onClick={() => handleRemoveVisita(visita.id)}
                                            title="Eliminar visita"
                                            aria-label={`Eliminar visita ${index + 1}`}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            <span className="text-xs">Eliminar</span>
                                        </Button>
                                    )}
                                </div>

                                <div className="mt-3 grid gap-4 rounded-xl border border-border bg-muted/20 p-4 transition-colors duration-200 focus-within:border-primary/40 focus-within:bg-primary/[0.02] md:grid-cols-2">
                                    <CampoFormulario id={`visita-${visita.id}-fecha`} label="Fecha">
                                        <InputFecha
                                            id={`visita-${visita.id}-fecha`}
                                            value={fechaInput(visita.fecha)}
                                            onChange={(e) => {
                                                if (!e.target.value) return;
                                                const [y, m, d] = e.target.value.split('-').map(Number);
                                                handleChange(visita.id, 'fecha', new Date(y, m - 1, d, 12, 0, 0));
                                            }}
                                        />
                                    </CampoFormulario>

                                    <CampoFormulario id={`visita-${visita.id}-ubicacion`} label="Ubicación">
                                        <Input
                                            id={`visita-${visita.id}-ubicacion`}
                                            placeholder="Lugar de la reunión"
                                            value={visita.ubicacion}
                                            onChange={(e) => handleChange(visita.id, 'ubicacion', e.target.value)}
                                            maxLength={TEXT_LIMITS.ubicacionLibre}
                                            className={CONTROL}
                                        />
                                    </CampoFormulario>

                                    <CampoFormulario id={`visita-${visita.id}-medio`} label="Medio" className="md:col-span-2">
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                            <Input
                                                id={`visita-${visita.id}-medio`}
                                                placeholder="Ej. Google Meet, oficina del cliente…"
                                                value={visita.medio}
                                                onChange={(e) => handleChange(visita.id, 'medio', e.target.value)}
                                                maxLength={TEXT_LIMITS.cargo}
                                                className={cn(CONTROL, 'sm:max-w-sm')}
                                            />
                                            <div className="flex flex-wrap gap-1.5" aria-label="Medios frecuentes">
                                                {MEDIOS_RAPIDOS.map((medio) => (
                                                    <ChipOpcion
                                                        key={medio}
                                                        activo={visita.medio.trim().toLowerCase() === medio.toLowerCase()}
                                                        onClick={() => handleChange(visita.id, 'medio', medio)}
                                                    >
                                                        {medio}
                                                    </ChipOpcion>
                                                ))}
                                            </div>
                                        </div>
                                    </CampoFormulario>

                                    <CampoFormulario id={`visita-${visita.id}-descripcion`} label="Descripción / notas" className="md:col-span-2">
                                        <Textarea
                                            id={`visita-${visita.id}-descripcion`}
                                            placeholder="Acuerdos, próximos pasos y detalles importantes de la visita…"
                                            value={visita.descripcion}
                                            onChange={(e) => handleChange(visita.id, 'descripcion', e.target.value)}
                                            maxLength={TEXT_LIMITS.comentarioLargo}
                                            className={CONTROL_AREA}
                                        />
                                    </CampoFormulario>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ol>

            <footer className="flex flex-col-reverse gap-3 border-t border-border bg-muted/30 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                    {visitas.length === 1 ? '1 visita' : `${visitas.length} visitas`}
                    {conContenido < visitas.length && ` · ${visitas.length - conContenido} sin datos`}
                    {' · '}Los cambios se guardan al pulsar «Guardar trazabilidad»
                </p>
                <Button onClick={handleSave} disabled={isSaving} className="h-10 min-w-[180px] gap-2 shadow-sm">
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Guardar trazabilidad
                </Button>
            </footer>
        </section>
    );
}
