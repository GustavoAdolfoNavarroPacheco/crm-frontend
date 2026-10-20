import { useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { PerfilOrbit } from '../data/orbitData';
import { NOMBRE_AGENTE_ORBIT } from '../data/orbitData';
import { PanelOrbit } from './PanelOrbit';
import { WhatsAppLoginSettings } from './WhatsAppLoginSettings';

/** Aviso para que el apartado de WhatsApp Login se muestre y abra su registro (lo escuchan los ajustes). */
export const EVENTO_ABRIR_WHATSAPP_LOGIN = 'orbit:abrir-whatsapp-login';

interface ContenedorOrbitProps {
  perfil: PerfilOrbit;
  /** La conversación. Recibe la función que abre los ajustes (botón de la cabecera en pantallas pequeñas) y la que lleva al apartado de WhatsApp Login. */
  children: (abrirAjustes: () => void, abrirWhatsAppLogin: () => void) => ReactNode;
}

/**
 * Distribución de la pantalla de Orbit: la conversación a la izquierda y, al lado, los ajustes de la persona (número, apodo, tono y nombre del
 * agente), para que la pantalla no quede vacía. En pantallas pequeñas los ajustes van en un panel lateral que se abre desde la cabecera.
 * Ocupa exactamente el alto de la ventana: la página no tiene scroll propio (ver MainLayout).
 */
export function ContenedorOrbit({ perfil, children }: ContenedorOrbitProps) {
  const [abierto, setAbierto] = useState(false);

  // En pantallas grandes los ajustes ya están a la vista: solo se lleva a la persona al apartado. En las pequeñas se abre primero el panel.
  const abrirWhatsAppLogin = () => {
    const avisar = () => window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_WHATSAPP_LOGIN));
    const grande = typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches;
    if (grande) {
      avisar();
      return;
    }
    setAbierto(true);
    window.setTimeout(avisar, 400);
  };
  return (
    <div className="flex h-[calc(100vh-5.5rem)] min-h-0 gap-4 md:h-[calc(100vh-6.5rem)]">
      <div className="h-full min-w-0 flex-1">{children(() => setAbierto(true), abrirWhatsAppLogin)}</div>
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
