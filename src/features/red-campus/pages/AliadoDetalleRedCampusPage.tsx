import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Handshake, MessagesSquare, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/shared/EmptyState';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { AliadoDialog } from '../components/AliadoDialog';
import { ContactoDialog } from '../components/ContactoDialog';
import { HistorialLista } from '../components/HistorialLista';
import { InteraccionDialog } from '../components/InteraccionDialog';
import { MotivoDialog } from '../components/MotivoDialog';
import { OportunidadDialog } from '../components/OportunidadDialog';
import { eliminarAliado } from '../data/aliadosStore';
import { eliminarContacto } from '../data/contactosStore';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ESTADO_ALIADO, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import { eliminarInteraccion } from '../data/interaccionesStore';
import type { ContactoRedCampus, InteraccionRedCampus } from '../data/redCampusData';
import { diasEntre, seguimientosProgramados, ultimaInteraccionPorAliado } from '../data/seguimientoRedCampus';
import { useAliados, useContactos, useHistorialAliado, useInteracciones, useOportunidades } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

export default function AliadoDetalleRedCampusPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const { datos: aliados, cargando } = useAliados();
  const { datos: contactosTodos } = useContactos();
  const { datos: oportunidadesTodas } = useOportunidades();
  const { datos: interaccionesTodas } = useInteracciones();
  const { datos: historial } = useHistorialAliado(id);

  const aliado = aliados.find((a) => a.id === id);
  const contactos = useMemo(() => contactosTodos.filter((c) => c.aliadoId === id), [contactosTodos, id]);
  const oportunidades = useMemo(() => oportunidadesTodas.filter((o) => o.aliadoId === id), [oportunidadesTodas, id]);
  const interacciones = useMemo(() => interaccionesTodas.filter((i) => i.aliadoId === id), [interaccionesTodas, id]);

  const hoy = useMemo(() => new Date(), []);
  const ultima = aliado ? ultimaInteraccionPorAliado(interacciones).get(aliado.id) : undefined;
  const proximo = seguimientosProgramados(interacciones, hoy)[0];

  const [editando, setEditando] = useState(false);
  const [contactoAbierto, setContactoAbierto] = useState(false);
  const [contactoEnEdicion, setContactoEnEdicion] = useState<ContactoRedCampus | null>(null);
  const [oportunidadAbierta, setOportunidadAbierta] = useState(false);
  const [interaccionAbierta, setInteraccionAbierta] = useState(false);
  const [interaccionEnEdicion, setInteraccionEnEdicion] = useState<InteraccionRedCampus | null>(null);
  const [eliminandoAliado, setEliminandoAliado] = useState(false);
  const [contactoAEliminar, setContactoAEliminar] = useState<ContactoRedCampus | null>(null);
  const [interaccionAEliminar, setInteraccionAEliminar] = useState<InteraccionRedCampus | null>(null);

  if (cargando) return <p className="py-10 text-center text-sm text-muted-foreground">Cargando…</p>;
  if (!aliado) {
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <EmptyState icon={<Building2 />} title="No se encontró el aliado" description="Puede que no exista o que no tengas acceso a él." />
        <Button variant="outline" onClick={() => navigate('/red-campus/aliados')}><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" /> Volver a Aliados</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit gap-1.5 px-2 text-muted-foreground" onClick={() => navigate('/red-campus/aliados')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Aliados
      </Button>

      <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">{aliado.nombre}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{aliado.tipoOrganizacion}</span>
              <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ESTADO_ALIADO[aliado.estadoGestion])}>{aliado.estadoGestion}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {permisos.escribe.interacciones && (
              <Button size="sm" className="h-9 gap-1.5" onClick={() => { setInteraccionEnEdicion(null); setInteraccionAbierta(true); }}>
                <MessagesSquare className="h-4 w-4" aria-hidden="true" /> Registrar interacción
              </Button>
            )}
            {permisos.escribe.oportunidades && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => setOportunidadAbierta(true)}>
                <Handshake className="h-4 w-4" aria-hidden="true" /> Nueva oportunidad
              </Button>
            )}
            {permisos.escribe.aliados && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => setEditando(true)}>
                <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
              </Button>
            )}
            {permisos.puedeEliminar && (
              <Button size="sm" variant="ghost" className="h-9 gap-1.5 text-muted-foreground hover:text-destructive" onClick={() => setEliminandoAliado(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar
              </Button>
            )}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="Responsable">{nombreDe(aliado.responsable)}</Dato>
          <Dato etiqueta="Equipo">{aliado.equipo.length > 0 ? aliado.equipo.map(nombreDe).join(', ') : 'Sin equipo'}</Dato>
          <Dato etiqueta="Sector">{aliado.sector ?? '—'}</Dato>
          <Dato etiqueta="Territorio">{[aliado.ciudad, aliado.region, aliado.pais].filter(Boolean).join(', ') || '—'}</Dato>
          <Dato etiqueta="Tipo de alianza">{aliado.tipoAlianza ?? 'Sin definir'}</Dato>
          <Dato etiqueta="Último contacto">{ultima ? `${ultima} (hace ${diasEntre(ultima, hoy)} días)` : 'Sin contacto'}</Dato>
          <Dato etiqueta="Próximo seguimiento">
            {proximo ? <span className={cn(proximo.dias < 0 && 'font-semibold text-destructive')}>{proximo.fecha}{proximo.dias < 0 ? ` (vencido hace ${-proximo.dias} d)` : ''}</span> : '—'}
          </Dato>
          <Dato etiqueta="Sitio web">{aliado.sitioWeb ?? '—'}</Dato>
        </dl>
        {aliado.intereses && <p className="mt-4 text-sm text-foreground"><strong>Intereses:</strong> {aliado.intereses}</p>}
        {aliado.notas && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{aliado.notas}</p>}
      </section>

      <Tabs defaultValue="interacciones">
        <TabsList>
          <TabsTrigger value="interacciones">Interacciones ({interacciones.length})</TabsTrigger>
          <TabsTrigger value="oportunidades">Oportunidades ({oportunidades.length})</TabsTrigger>
          <TabsTrigger value="contactos">Contactos ({contactos.length})</TabsTrigger>
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="interacciones" className="mt-4">
          {interacciones.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay interacciones registradas.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {interacciones.map((i) => {
                const op = oportunidades.find((o) => o.id === i.oportunidadId);
                return (
                  <li key={i.id} className="rounded-lg border border-border bg-card p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-foreground">{i.tipo} · {i.fecha}{i.formal ? ' · contacto formal' : ''}</span>
                      <span className="flex items-center gap-1">
                        {permisos.escribe.interacciones && (permisos.puedeEliminar || i.autor === permisos.email) && (
                          <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Editar interacción" onClick={() => { setInteraccionEnEdicion(i); setInteraccionAbierta(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                        )}
                        {permisos.puedeEliminar && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label="Eliminar interacción" onClick={() => setInteraccionAEliminar(i)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        )}
                      </span>
                    </div>
                    {op && <p className="mt-0.5 text-xs text-muted-foreground">Oportunidad: {op.nombre}</p>}
                    {i.participantes && <p className="mt-1 text-muted-foreground">Participantes: {i.participantes}</p>}
                    {i.resumen && <p className="mt-1 whitespace-pre-line text-foreground">{i.resumen}</p>}
                    {i.proximaInteraccion && <p className="mt-1 text-xs text-muted-foreground">Próximo seguimiento: {i.proximaInteraccion}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">Registrada por {nombreDe(i.autor)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="oportunidades" className="mt-4">
          {oportunidades.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Este aliado aún no tiene oportunidades.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {oportunidades.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{o.nombre}</p>
                    <p className="text-xs text-muted-foreground">Responsable: {nombreDe(o.responsable)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ETAPA_RED_CAMPUS[o.etapa].badge)}>{o.etapa}</span>
                    {o.estadoCierre !== 'Activa' && <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_CIERRE_RED_CAMPUS[o.estadoCierre])}>{o.estadoCierre}</span>}
                  </div>
                </li>
              ))}
              <li className="pt-1 text-xs text-muted-foreground"><Link to="/red-campus/oportunidades" className="text-primary hover:underline">Ver el tablero de oportunidades</Link> para mover de etapa.</li>
            </ul>
          )}
        </TabsContent>

        <TabsContent value="contactos" className="mt-4">
          <div className="mb-3 flex justify-end">
            {permisos.escribe.contactos && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => { setContactoEnEdicion(null); setContactoAbierto(true); }}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo contacto
              </Button>
            )}
          </div>
          {contactos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay contactos registrados.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {contactos.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm">
                  <div className="flex min-w-0 items-start gap-2">
                    <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{c.nombre}{c.principal ? ' · principal' : ''}{c.esDecisor ? ' · decide' : ''}</p>
                      <p className="text-xs text-muted-foreground">{[c.cargo, c.correo, c.telefono].filter(Boolean).join(' · ') || 'Sin más datos'}</p>
                    </div>
                  </div>
                  {permisos.escribe.contactos && (
                    <span className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Editar a ${c.nombre}`} onClick={() => { setContactoEnEdicion(c); setContactoAbierto(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                      {permisos.puedeEliminar && <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label={`Eliminar a ${c.nombre}`} onClick={() => setContactoAEliminar(c)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="historial" className="mt-4">
          <HistorialLista eventos={historial} nombreDe={nombreDe} />
        </TabsContent>
      </Tabs>

      <AliadoDialog open={editando} onOpenChange={setEditando} aliado={aliado} />
      <ContactoDialog open={contactoAbierto} onOpenChange={setContactoAbierto} aliado={aliado} contacto={contactoEnEdicion} />
      <OportunidadDialog open={oportunidadAbierta} onOpenChange={setOportunidadAbierta} aliados={[aliado]} aliadoInicialId={aliado.id} />
      <InteraccionDialog open={interaccionAbierta} onOpenChange={setInteraccionAbierta} aliado={aliado} oportunidades={oportunidades} interaccion={interaccionEnEdicion} />

      <MotivoDialog
        open={eliminandoAliado}
        onOpenChange={setEliminandoAliado}
        titulo="Eliminar el aliado"
        descripcion={`«${aliado.nombre}» solo se puede eliminar si ya no tiene oportunidades, contactos ni interacciones. Queda el registro de quién y por qué.`}
        textoConfirmar="Eliminar aliado"
        onConfirmar={async (motivo) => {
          await eliminarAliado(aliado, motivo, permisos.email);
          toast.success('Aliado eliminado');
          navigate('/red-campus/aliados');
        }}
      />
      <MotivoDialog
        open={!!contactoAEliminar}
        onOpenChange={(a) => { if (!a) setContactoAEliminar(null); }}
        titulo="Eliminar el contacto"
        descripcion={contactoAEliminar ? `${contactoAEliminar.nombre} deja de estar registrado en ${aliado.nombre}.` : undefined}
        textoConfirmar="Eliminar contacto"
        onConfirmar={async (motivo) => {
          if (!contactoAEliminar) return;
          await eliminarContacto(contactoAEliminar, motivo, permisos.email);
          toast.success('Contacto eliminado');
        }}
      />
      <MotivoDialog
        open={!!interaccionAEliminar}
        onOpenChange={(a) => { if (!a) setInteraccionAEliminar(null); }}
        titulo="Eliminar la interacción"
        descripcion={interaccionAEliminar ? `${interaccionAEliminar.tipo} del ${interaccionAEliminar.fecha}.` : undefined}
        textoConfirmar="Eliminar interacción"
        onConfirmar={async (motivo) => {
          if (!interaccionAEliminar) return;
          await eliminarInteraccion(interaccionAEliminar, motivo, permisos.email);
          toast.success('Interacción eliminada');
        }}
      />
    </div>
  );
}
