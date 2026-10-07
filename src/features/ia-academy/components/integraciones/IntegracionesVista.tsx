import { ArrowLeft } from 'lucide-react';
import { TarjetaMicrosoft, type TarjetaMicrosoftProps } from './TarjetaMicrosoft';
import { CapacidadesIntegracion, PasosConexion } from './PanelInformativoIntegraciones';

interface IntegracionesVistaProps extends TarjetaMicrosoftProps {
  onVolver: () => void;
}

/** Composición visual de la pantalla de Integraciones (sin lógica: la aporta IntegracionesPage). */
export function IntegracionesVista({ onVolver, ...tarjeta }: IntegracionesVistaProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex items-start gap-4">
        <button
          type="button"
          onClick={onVolver}
          aria-label="Volver al calendario"
          title="Volver al calendario"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-foreground transition-colors hover:bg-accent sombra-suave"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground">Integraciones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Conecta el CRM con Microsoft 365 para agendar las sesiones en Outlook y crear reuniones de Teams.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <TarjetaMicrosoft {...tarjeta} />
          {!tarjeta.estado.conectado && <PasosConexion />}
        </div>
        <CapacidadesIntegracion />
      </div>
    </div>
  );
}
