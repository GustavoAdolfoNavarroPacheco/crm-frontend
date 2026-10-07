import { useId, useRef, type FormEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { enfocarCampoInvalido, esEnvioPropio } from './enfocarCampoInvalido';

const ANCHOS = {
  sm: 'max-w-lg',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
} as const;

interface FormularioDialogoProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ícono del registro; solo se muestra en el encabezado estándar (no en `minimo`). */
  icon?: LucideIcon;
  titulo: string;
  /** Texto pequeño sobre el título (p. ej. «Editar vacante» cuando el título es el nombre del registro). */
  sobretitulo?: string;
  /** Una línea que explica para qué sirve el formulario (o, al editar, qué registro es). */
  descripcion?: ReactNode;
  tamano?: keyof typeof ANCHOS;
  /** Con pestañas, `alta` da más espacio al cuerpo (formularios en dos columnas). */
  altura?: 'normal' | 'alta';
  onSubmit: (e: FormEvent) => void;
  textoEnviar: string;
  textoEnviando?: string;
  enviando?: boolean;
  deshabilitado?: boolean;
  /** Encabezado mínimo: sin ícono, título y descripción más ligeros, y la X alineada con el título. */
  minimo?: boolean;
  /** Barra de pestañas (`PestanasDialogo`) pegada al borde inferior del encabezado. */
  pestanas?: ReactNode;
  /** El pie solo ofrece «Cerrar» (pestañas cuyos cambios se guardan al instante). */
  soloCerrar?: boolean;
  /** Reemplaza los botones del pie (p. ej. «Editar» / «Guardar» por pestaña). Con esto `textoEnviar` no se usa. */
  acciones?: ReactNode;
  /** Nota a la izquierda del pie cuando se usan `acciones` o `soloCerrar`. */
  notaPie?: string;
  /** Acciones secundarias en el encabezado (p. ej. eliminar), a la izquierda del botón cerrar. */
  accionesEncabezado?: ReactNode;
  children: ReactNode;
  /** Diálogos anidados (confirmaciones, envío de correo) que deben vivir dentro del mismo Dialog. */
  extra?: ReactNode;
}

/**
 * Estructura estándar de los formularios de creación/edición: encabezado fijo (ícono del
 * registro, título y para qué sirve), cuerpo con scroll propio cuando no cabe, y pie fijo con
 * la nota de obligatorios y las acciones — así "Crear" siempre está a la vista, sin importar
 * cuánto baje el usuario. Solo el cuerpo desplaza: nunca hay doble scroll con la página.
 */
export function FormularioDialogo({
  open,
  onOpenChange,
  icon: Icon,
  titulo,
  sobretitulo,
  descripcion,
  tamano = 'md',
  altura = 'normal',
  onSubmit,
  textoEnviar,
  textoEnviando = 'Guardando…',
  enviando = false,
  deshabilitado = false,
  minimo = false,
  pestanas,
  soloCerrar = false,
  acciones,
  notaPie,
  accionesEncabezado,
  children,
  extra,
}: FormularioDialogoProps) {
  const { formRef, cuerpoRef, handleSubmit } = useEnvioConFoco(onSubmit);
  const contenidoRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={contenidoRef}
        className={cn('flex max-h-[92vh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0', minimo && '[&>button.absolute]:top-[18px]', pestanas && (altura === 'alta' ? 'h-[min(760px,92vh)]' : 'h-[min(640px,92vh)]'), ANCHOS[tamano])}
        // El foco inicial va al primer campo del formulario, nunca a una acción del encabezado
        // (p. ej. "Eliminar"), que Radix elegiría por ser el primer elemento enfocable.
        onOpenAutoFocus={(e) => {
          const primero = formRef.current?.querySelector<HTMLElement>(
            'input:not([disabled]):not([type=hidden]), textarea:not([disabled]), button[role=combobox]:not([disabled]), button[role=checkbox]:not([disabled]), [role=radio][tabindex="0"]',
          );
          e.preventDefault();
          // Sin campos (pestañas en modo lectura) el foco queda en el propio diálogo: no en la primera pestaña.
          (primero ?? contenidoRef.current)?.focus();
        }}
      >
        <DialogHeader className={cn('shrink-0 space-y-0 border-b border-border px-6 text-left', pestanas ? 'pb-0 pt-4' : minimo ? 'pb-3 pt-4' : 'pb-4 pt-5')}>
          <div className={cn('flex items-start pr-8', minimo ? 'gap-4' : 'gap-3')}>
            {!minimo && Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              {sobretitulo && <p className="mb-1 text-xs font-medium leading-none text-muted-foreground">{sobretitulo}</p>}
              <DialogTitle className={cn('leading-tight tracking-tight text-foreground', sobretitulo ? 'line-clamp-2 wrap-break-word text-lg font-semibold' : cn('text-base', minimo ? 'font-medium' : 'font-semibold'))} title={sobretitulo ? titulo : undefined}>{titulo}</DialogTitle>
              {descripcion && <DialogDescription className={cn('leading-snug', minimo ? 'mt-1.5 text-sm' : 'mt-1 text-[13px]')}>{descripcion}</DialogDescription>}
            </div>
            {accionesEncabezado && <div className={cn('flex shrink-0 items-center gap-1', minimo && '-mt-1.5')}>{accionesEncabezado}</div>}
          </div>
          {pestanas}
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div ref={cuerpoRef} className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="flex flex-col">{children}</div>
          </div>

          <PieFormulario
            className="shrink-0 border-t border-border bg-muted/30 px-6 py-3.5"
            onCancelar={() => onOpenChange(false)}
            textoEnviar={textoEnviar}
            textoEnviando={textoEnviando}
            enviando={enviando}
            deshabilitado={deshabilitado}
            soloCerrar={soloCerrar}
            acciones={acciones}
            notaPie={notaPie}
          />
        </form>
        {extra}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Si el envío deja campos inválidos, el foco salta al primero de ellos (y lo desplaza a la
 * vista): el usuario no tiene que buscar qué le faltó. Dos frames: el primero deja que React
 * pinte los aria-invalid que acaba de calcular el formulario.
 */
function useEnvioConFoco(onSubmit: (e: FormEvent) => void) {
  const formRef = useRef<HTMLFormElement>(null);
  // Cuerpo con scroll propio (solo los diálogos lo asignan): ahí se desplaza el campo inválido.
  const cuerpoRef = useRef<HTMLDivElement>(null);
  const handleSubmit = (e: FormEvent) => {
    // Un formulario anidado (diálogo dentro de otro) no debe disparar el envío del padre.
    if (!esEnvioPropio(e)) return;
    onSubmit(e);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => enfocarCampoInvalido(formRef.current, cuerpoRef.current)),
    );
  };
  return { formRef, cuerpoRef, handleSubmit };
}

interface PieFormularioProps {
  className?: string;
  onCancelar: () => void;
  textoEnviar: string;
  textoEnviando: string;
  enviando: boolean;
  deshabilitado: boolean;
  soloCerrar?: boolean;
  acciones?: ReactNode;
  notaPie?: string;
}

function PieFormulario({ className, onCancelar, textoEnviar, textoEnviando, enviando, deshabilitado, soloCerrar = false, acciones, notaPie }: PieFormularioProps) {
  if (acciones) {
    return (
      <footer className={cn('flex items-center justify-between gap-3', className)}>
        {notaPie ? <p className="hidden text-xs text-muted-foreground sm:block">{notaPie}</p> : <span />}
        <div className="flex items-center gap-2">{acciones}</div>
      </footer>
    );
  }
  if (soloCerrar) {
    return (
      <footer className={cn('flex items-center justify-between gap-3', className)}>
        <p className="hidden text-xs text-muted-foreground sm:block">{notaPie ?? 'Los cambios de esta pestaña se guardan al instante'}</p>
        <Button type="button" variant="ghost" onClick={onCancelar} className="h-10 px-4">Cerrar</Button>
      </footer>
    );
  }
  return (
    <footer className={cn('flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
      <p className="hidden text-xs text-muted-foreground sm:block">
        <span className="font-semibold text-primary">*</span> Campo obligatorio
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={enviando} className="h-10 px-4">
          Cancelar
        </Button>
        <Button type="submit" disabled={enviando || deshabilitado} className="h-10 min-w-[140px] gap-2 px-5 shadow-xs">
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          {enviando ? textoEnviando : textoEnviar}
        </Button>
      </div>
    </footer>
  );
}

interface FormularioPaginaProps {
  icon: LucideIcon;
  titulo: string;
  descripcion?: string;
  onSubmit: (e: FormEvent) => void;
  /** Botón volver del encabezado y "Cancelar" del pie. */
  onCancelar: () => void;
  textoEnviar: string;
  textoEnviando?: string;
  enviando?: boolean;
  deshabilitado?: boolean;
  children: ReactNode;
}

/**
 * Variante de página completa (Nueva formación, Nuevo estudiante…) con el mismo lenguaje que
 * FormularioDialogo: tarjeta centrada, encabezado con volver + ícono + título, secciones y un
 * pie que queda pegado al borde inferior de la pantalla mientras se desplaza el formulario, así
 * "Guardar" nunca se pierde de vista en formularios largos.
 */
export function FormularioPagina({
  icon: Icon,
  titulo,
  descripcion,
  onSubmit,
  onCancelar,
  textoEnviar,
  textoEnviando = 'Guardando…',
  enviando = false,
  deshabilitado = false,
  children,
}: FormularioPaginaProps) {
  const { formRef, handleSubmit } = useEnvioConFoco(onSubmit);

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto flex w-full max-w-3xl flex-col rounded-xl border border-border bg-card shadow-xs animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
    >
      <header className="flex items-start gap-3 border-b border-border px-5 py-4 sm:px-7 sm:py-5">
        <button
          type="button"
          onClick={onCancelar}
          disabled={enviando}
          aria-label="Volver"
          title="Volver"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground outline-hidden transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold leading-tight tracking-tight text-foreground sm:text-lg">{titulo}</h1>
          {descripcion && <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{descripcion}</p>}
        </div>
      </header>

      <div className="flex flex-col px-5 py-5 sm:px-7 sm:py-6">{children}</div>

      <PieFormulario
        className="sticky bottom-0 z-10 rounded-b-xl border-t border-border bg-card/95 px-5 py-3.5 backdrop-blur-sm supports-backdrop-filter:bg-card/85 sm:px-7"
        onCancelar={onCancelar}
        textoEnviar={textoEnviar}
        textoEnviando={textoEnviando}
        enviando={enviando}
        deshabilitado={deshabilitado}
      />
    </form>
  );
}

interface SeccionFormularioProps {
  titulo: string;
  descripcion?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Grupo de campos relacionados con su propio título ("Contacto", "Condiciones"…): el usuario
 * entiende de un vistazo qué le pide cada bloque. Las secciones se separan con una línea fina.
 */
export function SeccionFormulario({ titulo, descripcion, children, className }: SeccionFormularioProps) {
  const idTitulo = `seccion-${useId()}`;
  return (
    <section
      aria-labelledby={idTitulo}
      className={cn('flex min-w-0 flex-col gap-4 border-t border-border/70 py-4 first:border-t-0 first:pt-0 last:pb-0', className)}
    >
      <header className="flex flex-col gap-0.5">
        <h3 id={idTitulo} className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          {titulo}
        </h3>
        {descripcion && <p className="text-xs text-muted-foreground/80">{descripcion}</p>}
      </header>
      {children}
    </section>
  );
}

/** Fila de la cuadrícula: 1 columna en móvil, `columnas` desde 640px. */
export function FilaFormulario({ columnas = 2, children }: { columnas?: 1 | 2 | 3; children: ReactNode }) {
  return (
    <div className={cn('grid grid-cols-1 gap-x-4 gap-y-4', columnas === 2 && 'sm:grid-cols-2', columnas === 3 && 'sm:grid-cols-3')}>
      {children}
    </div>
  );
}

interface CampoFormularioProps {
  id: string;
  label: string;
  requerido?: boolean;
  /** Pista breve bajo el control (formato esperado, para qué se usa). */
  ayuda?: string;
  /** Mensaje de error; reemplaza la ayuda mientras exista. */
  error?: string | false;
  /** Contenido a la derecha del label (p. ej. un atajo de acción). */
  accionLabel?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Label + control + ayuda/error con espaciado y tipografía uniformes. El label usa `htmlFor`
 * con el `id` del control, así hacer clic en él enfoca el campo. El error aparece con ícono y
 * texto (nunca solo el borde rojo) y se anuncia a lectores de pantalla.
 */
export function CampoFormulario({ id, label, requerido, ayuda, error, accionLabel, className, children }: CampoFormularioProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex min-h-5 items-center justify-between gap-2">
        <Label htmlFor={id} className="text-[13px] font-medium leading-none text-foreground">
          {label}
          {requerido && (
            <span className="ml-0.5 text-primary" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {accionLabel}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-xs leading-snug text-destructive animate-in fade-in-0 slide-in-from-top-1 duration-200">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        ayuda && <p className="text-xs leading-snug text-muted-foreground">{ayuda}</p>
      )}
    </div>
  );
}

interface OpcionTarjeta<T extends string> {
  valor: T;
  titulo: string;
  detalle?: string;
}

interface SelectorTarjetasProps<T extends string> {
  id: string;
  etiqueta: string;
  opciones: OpcionTarjeta<T>[];
  valor: T | '';
  onChange: (valor: T) => void;
  disabled?: boolean;
}

/**
 * Pocas opciones que necesitan explicación (p. ej. planes con sus horas): tarjetas lado a lado
 * con título y detalle, en vez de un desplegable que esconde esa información.
 */
export function SelectorTarjetas<T extends string>({ id, etiqueta, opciones, valor, onChange, disabled }: SelectorTarjetasProps<T>) {
  return (
    <div id={id} role="radiogroup" aria-label={etiqueta} className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={activa}
            disabled={disabled}
            onClick={() => onChange(o.valor)}
            className={cn(
              'flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              activa ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-muted/30',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                activa ? 'border-primary' : 'border-muted-foreground/40',
              )}
            >
              <span className={cn('h-2 w-2 rounded-full bg-primary transition-transform', activa ? 'scale-100' : 'scale-0')} />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">{o.titulo}</span>
              {o.detalle && <span className="text-xs text-muted-foreground">{o.detalle}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface ChipOpcionProps {
  activo: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}

/** Atajo de un clic (hora, duración, "Mañana"…): pastilla que se resalta en azul al elegirse. */
export function ChipOpcion({ activo, onClick, children, disabled }: ChipOpcionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={activo}
      className={cn(
        'h-8 rounded-full border px-3 text-xs font-medium tabular-nums outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        activo ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

interface SelectorSegmentadoProps<T extends string> {
  id: string;
  opciones: readonly T[];
  valor: T;
  onChange: (valor: T) => void;
  etiqueta: string;
}

/**
 * Opciones cortas (2–4) como botones visibles en vez de un desplegable: se ven todas de una
 * vez y se eligen con un clic. Accesible como radiogroup (flechas para moverse).
 */
export function SelectorSegmentado<T extends string>({ id, opciones, valor, onChange, etiqueta }: SelectorSegmentadoProps<T>) {
  const mover = (delta: number) => {
    const i = opciones.indexOf(valor);
    const siguiente = opciones[(i + delta + opciones.length) % opciones.length];
    onChange(siguiente);
    document.getElementById(`${id}-${siguiente}`)?.focus();
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={etiqueta}
      className="grid min-h-10 gap-1 rounded-md border border-input bg-muted/40 p-1"
      style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
    >
      {opciones.map((opcion) => {
        const activa = opcion === valor;
        return (
          <button
            key={opcion}
            id={`${id}-${opcion}`}
            type="button"
            role="radio"
            aria-checked={activa}
            tabIndex={activa ? 0 : -1}
            onClick={() => onChange(opcion)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
            }}
            className={cn(
              'min-h-8 min-w-0 rounded-[5px] px-2 py-1 text-[13px] font-medium leading-tight outline-hidden transition-[background-color,color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-primary/40',
              activa ? 'bg-card text-foreground shadow-xs ring-1 ring-border' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
            )}
          >
            {opcion}
          </button>
        );
      })}
    </div>
  );
}
