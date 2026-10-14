import { MessageCircle, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormularioCelularOrbit } from './FormularioCelularOrbit';

interface RegistroCelularOrbitProps {
  /** Nombre del agente (el original o el que eligió la persona), para decirle con quién no puede hablar todavía. */
  nombreAgente: string;
  /** `tarjeta`: centrada, cuando no hay conversación. `compacta`: ocupa el lugar del cuadro de mensaje, con la conversación encima. */
  variante?: 'tarjeta' | 'compacta';
}

/**
 * Lo que ve quien todavía no registró su número de WhatsApp, EN LUGAR de poder escribir: el aviso de que debe registrarse y el formulario
 * para hacerlo ahí mismo. Sin número registrado, Orbit no responde (lo exige también el servidor, no solo esta pantalla).
 */
export function RegistroCelularOrbit({ nombreAgente, variante = 'tarjeta' }: RegistroCelularOrbitProps) {
  const compacta = variante === 'compacta';
  return (
    <section
      aria-label="Registra tu número de WhatsApp"
      className={cn(
        'mx-auto w-full rounded-2xl border border-primary/30 bg-card shadow-lg shadow-primary/10 animate-in fade-in-0 slide-in-from-bottom-2 duration-500 motion-reduce:animate-none',
        compacta ? 'max-w-3xl p-4' : 'max-w-md p-6',
      )}
    >
      <div className={cn('flex gap-3.5', compacta ? 'flex-col sm:flex-row sm:items-start' : 'flex-col items-center text-center')}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-foreground">Registra tu número de WhatsApp</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Para hablar con {nombreAgente} debes registrar tu número: es el que te identifica para escribirle también por WhatsApp.
              Hasta que lo registres no podrás enviar mensajes.
            </p>
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Es personal: solo tú puedes registrarlo o cambiarlo. Nadie más puede editar tu número.</span>
            </p>
          </div>
          <div className={cn('text-left', compacta ? '' : 'mt-1')}>
            <FormularioCelularOrbit textoBoton="Registrar número" autoFocus={!compacta} />
          </div>
        </div>
      </div>
    </section>
  );
}
