import { useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { PerfilOrbit } from '../data/orbitData';
import { NOMBRE_AGENTE_ORBIT } from '../data/orbitData';
import { PanelOrbit } from './PanelOrbit';
import { WhatsAppLoginSettings } from './WhatsAppLoginSettings';

interface ContenedorOrbitProps {
  perfil: PerfilOrbit;
  /** La conversación. Recibe la función que abre los ajustes (para el botón de la cabecera en pantallas pequeñas). */
  children: (abrirAjustes: () => void) => ReactNode;
}

/**
 * Distribución de la pantalla de Orbit: la conversación a la izquierda y, al lado, los ajustes de la persona (número, apodo, tono y nombre del
 * agente), para que la pantalla no quede vacía. En pantallas pequeñas los ajustes van en un panel lateral que se abre desde la cabecera.
 * Ocupa exactamente el alto de la ventana: la página no tiene scroll propio (ver MainLayout).
 */
export function ContenedorOrbit({ perfil, children }: ContenedorOrbitProps) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="flex h-[calc(100vh-5.5rem)] min-h-0 gap-4 md:h-[calc(100vh-6.5rem)]">
      <div className="h-full min-w-0 flex-1">{children(() => setAbierto(true))}</div>
      <aside className="hidden h-full w-[21rem] shrink-0 overflow-y-auto overscroll-contain lg:block xl:w-[23rem]">
        <PanelOrbit perfil={perfil} />
        <WhatsAppLoginSettings />
      </aside>
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md lg:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>Ajustes de {perfil.preferencias.nombreAgente || NOMBRE_AGENTE_ORBIT}</SheetTitle>
            <SheetDescription>Tu número de WhatsApp, cómo quieres que te llame, el tono y el nombre del agente.</SheetDescription>
          </SheetHeader>
          <div className="pt-6">
            <PanelOrbit perfil={perfil} />
            <WhatsAppLoginSettings />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
