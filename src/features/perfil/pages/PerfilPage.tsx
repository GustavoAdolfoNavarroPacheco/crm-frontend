import { useRef, useState } from 'react';
import { Camera, Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { ThemeAppearancePicker } from '@/components/layout/ThemeAppearancePicker';
import { actualizarMiPerfil, subirFotoPerfil } from '../data/perfilStore';

const TAMANO_MAXIMO_FOTO = 5 * 1024 * 1024; // 5MB

function iniciales(texto: string): string {
  return texto.trim().charAt(0).toUpperCase() || 'U';
}

/** Perfil personal — disponible para CUALQUIER usuario autenticado (no depende de rol/módulo,
 * ver App.tsx: sin RequireModuleAccess, mismo criterio que Documentación). Solo el propio
 * nombre y foto son editables aquí: el resto de campos de referencia (rol, correo) vienen del
 * login OAuth y de allowed_users, y no se pueden tocar desde este apartado. */
export default function PerfilPage() {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();

  const email = currentUser?.email || '';
  const miRegistro = allowedUsers.find((u) => u.id === email.toLowerCase());
  const nombreActual = miRegistro?.nombre || currentUser?.displayName || email;
  const avatarUrl = miRegistro?.fotoUrl || currentUser?.photoURL || null;

  const [editando, setEditando] = useState(false);
  const [nombreDraft, setNombreDraft] = useState(nombreActual);
  const [guardando, setGuardando] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAbrirEdicion = () => {
    setNombreDraft(nombreActual);
    setEditando(true);
  };

  const handleGuardar = async () => {
    if (!email) return;
    if (!nombreDraft.trim()) {
      toast.error('El nombre no puede quedar vacío.');
      return;
    }
    try {
      setGuardando(true);
      await actualizarMiPerfil(email, { nombre: nombreDraft.trim() });
      toast.success('Perfil actualizado');
      setEditando(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo guardar el cambio', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleSeleccionarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !email) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Selecciona un archivo de imagen.');
      return;
    }
    if (file.size > TAMANO_MAXIMO_FOTO) {
      toast.error('La imagen no puede superar 5MB.');
      return;
    }

    try {
      setSubiendoFoto(true);
      const url = await subirFotoPerfil(file, email);
      await actualizarMiPerfil(email, { fotoUrl: url });
      toast.success('Foto de perfil actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo subir la foto', { description: message });
    } finally {
      setSubiendoFoto(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {/* Banner: degradado sutil en el azul de marca, no el arcoíris decorativo del mockup
            original — consistente con el resto del sistema de diseño (azul de uso exclusivo
            para acentos, nunca saturando fondos). */}
        <div className="h-20 bg-gradient-to-r from-primary/25 via-primary/10 to-transparent" />

        <div className="px-4 pb-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            {/* items-center (no items-end): el avatar (96px) es bastante más alto que el bloque
                de nombre+correo (~44px) — alineados por abajo, ese bloque quedaba pegado al
                borde del banner (reportado dos veces). -mt-8 (antes -mt-12) reduce cuánto se
                mete el avatar dentro del banner, dejando el bloque de texto centrado claramente
                por debajo del borde en vez de casi tocándolo. */}
            <div className="-mt-4 flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-primary/10 text-2xl font-bold uppercase text-primary shadow-md">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={nombreActual} className="h-full w-full object-cover" />
                  ) : (
                    iniciales(nombreActual)
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={subiendoFoto}
                  aria-label="Cambiar foto de perfil"
                  title="Cambiar foto de perfil"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
                >
                  {subiendoFoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleSeleccionarFoto}
                />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">{nombreActual}</h1>
                <p className="text-sm text-muted-foreground">{email}</p>
              </div>
            </div>

            {!editando && (
              <Button type="button" variant="outline" size="sm" onClick={handleAbrirEdicion} className="gap-1.5 self-start sm:self-auto">
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </Button>
            )}
          </div>

          {/* Nombre y Correo son dos inputs separados e independientes: Nombre se habilita
              solo en modo edición (es el único campo real, ver decisión del alcance); Correo
              siempre está deshabilitado — viene del login OAuth (Google/Microsoft) y no se
              puede cambiar desde este apartado. */}
          <div className="mt-6 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nombre-perfil" className="text-xs font-semibold text-foreground">
                Nombre completo
              </Label>
              <Input
                id="nombre-perfil"
                value={editando ? nombreDraft : nombreActual}
                onChange={(e) => setNombreDraft(e.target.value)}
                placeholder="Tu nombre completo"
                disabled={!editando}
                autoFocus={editando}
                className="h-10 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="correo-perfil" className="text-xs font-semibold text-foreground">
                Correo Electrónico
              </Label>
              <Input id="correo-perfil" value={email} disabled className="h-10 text-sm" />
            </div>
          </div>

          {editando && (
            <div className="mt-4 flex max-w-2xl justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditando(false)} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="button" size="sm" onClick={handleGuardar} disabled={guardando} className="gap-1.5">
                {guardando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* w-1/2 (no un ancho fijo en rem): la tarjeta de arriba (banner + Nombre/Correo) ocupa
          el 100% del mismo contenedor padre — la mitad relativa de ESE ancho real siempre
          coincide con el 50% pedido, sea cual sea el ancho de pantalla, en vez de un valor fijo
          que en pantallas anchas termina viéndose mucho más angosto que la mitad real. */}
      <div className="w-1/2 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <p className="mb-1 text-lg font-bold text-foreground">Apariencia</p>
        <p className="mb-4 text-xs text-muted-foreground">Elige cómo se ve el CRM en este dispositivo.</p>
        <ThemeAppearancePicker />
      </div>
    </div>
  );
}
