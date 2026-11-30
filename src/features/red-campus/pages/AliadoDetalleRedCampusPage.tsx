import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CircleEllipsis, FileText, FolderKanban, Handshake, ListChecks, Mail, MessageCircle, MessagesSquare, Pencil, Phone, Plus, Trash2, UserRound, Users, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/shared/EmptyState';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { AliadoDialog } from '../components/AliadoDialog';
import { CompromisoDialog } from '../components/CompromisoDialog';
import { CompromisosLista } from '../components/CompromisosLista';
import { DocumentoDialog } from '../components/DocumentoDialog';
import { DocumentosLista } from '../components/DocumentosLista';
import { ProyectoDialog } from '../components/ProyectoDialog';
import { ProyectosLista } from '../components/ProyectosLista';
import { ContactoDialog } from '../components/ContactoDialog';
import { HistorialLista } from '../components/HistorialLista';
import { InteraccionDialog } from '../components/InteraccionDialog';
import { MotivoDialog } from '../components/MotivoDialog';
import { OportunidadDialog } from '../components/OportunidadDialog';
import { fechaCorta } from '../components/comunes/formatoRedCampus';
import { MenuAcciones, type AccionMenu } from '../components/comunes/MenuAcciones';
import { LogoAliado } from '../components/comunes/LogoAliado';
import { Persona } from '../components/comunes/Persona';
import { GrupoFilas } from '../components/comunes/RedCampusPagina';
import { eliminarAliado } from '../data/aliadosStore';
import { eliminarContacto } from '../data/contactosStore';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ESTADO_ALIADO, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import { eliminarInteraccion } from '../data/interaccionesStore';
import type { ContactoRedCampus, InteraccionRedCampus, TipoInteraccion } from '../data/redCampusData';
import { diasEntre, seguimientosProgramados, ultimaInteraccionPorAliado } from '../data/seguimientoRedCampus';
import { useAliados, useCompromisos, useContactos, useDocumentos, useHistorialAliado, useInteracciones, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

const ICONO_INTERACCION: Record<TipoInteraccion, LucideIcon> = { Reunión: Users, Llamada: Phone, Correo: Mail, Mensaje: MessageCircle, Otro: CircleEllipsis };

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="min-w-0 truncate text-sm text-foreground">{children}</dd>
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
  const { datos: compromisosTodos } = useCompromisos();
  const { datos: proyectosTodos } = useProyectos();
  const { datos: documentosTodos } = useDocumentos();
  const { datos: historial } = useHistorialAliado(id);

  const aliado = aliados.find((a) => a.id === id);
  const contactos = useMemo(() => contactosTodos.filter((c) => c.aliadoId === id), [contactosTodos, id]);
  const oportunidades = useMemo(() => oportunidadesTodas.filter((o) => o.aliadoId === id), [oportunidadesTodas, id]);
  const interacciones = useMemo(() => interaccionesTodas.filter((i) => i.aliadoId === id), [interaccionesTodas, id]);
  const compromisos = useMemo(() => compromisosTodos.filter((c) => c.aliadoId === id), [compromisosTodos, id]);
  const proyectos = useMemo(() => proyectosTodos.filter((p) => p.aliadoId === id), [proyectosTodos, id]);
  const documentos = useMemo(() => documentosTodos.filter((d) => d.aliadoId === id), [documentosTodos, id]);

  const hoy = useMemo(() => new Date(), []);
  const ultima = aliado ? ultimaInteraccionPorAliado(interacciones).get(aliado.id) : undefined;
  const proximo = seguimientosProgramados(interacciones, hoy)[0];

  const [editando, setEditando] = useState(false);
  const [contactoAbierto, setContactoAbierto] = useState(false);
  const [contactoEnEdicion, setContactoEnEdicion] = useState<ContactoRedCampus | null>(null);
  const [oportunidadAbierta, setOportunidadAbierta] = useState(false);
  const [interaccionAbierta, setInteraccionAbierta] = useState(false);
  const [compromisoAbierto, setCompromisoAbierto] = useState(false);
  const [proyectoAbierto, setProyectoAbierto] = useState(false);
  const [documentoAbierto, setDocumentoAbierto] = useState(false);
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

  // Una sola acción principal a la vista; crear lo demás y editar o eliminar al aliado va en «⋯».
  const acciones: AccionMenu[] = [];
  if (permisos.escribe.compromisos) acciones.push({ id: 'compromiso', etiqueta: 'Nuevo compromiso', icon: ListChecks, onSelect: () => setCompromisoAbierto(true) });
  if (permisos.escribe.oportunidades) acciones.push({ id: 'oportunidad', etiqueta: 'Nueva oportunidad', icon: Handshake, onSelect: () => setOportunidadAbierta(true) });
  if (permisos.escribe.proyectos) acciones.push({ id: 'proyecto', etiqueta: 'Nuevo proyecto o convenio', icon: FolderKanban, onSelect: () => setProyectoAbierto(true) });
  if (permisos.documentos.puedeCrear) acciones.push({ id: 'documento', etiqueta: 'Nuevo documento', icon: FileText, onSelect: () => setDocumentoAbierto(true) });
  if (permisos.escribe.aliados) acciones.push({ id: 'editar', etiqueta: 'Editar aliado', icon: Pencil, onSelect: () => setEditando(true) });
  if (permisos.puedeEliminar) acciones.push({ id: 'eliminar', etiqueta: 'Eliminar aliado', icon: Trash2, destructiva: true, onSelect: () => setEliminandoAliado(true) });

  const lugar = [aliado.ciudad, aliado.region, aliado.pais].filter(Boolean).join(', ');
  const equipo = aliado.equipo.map(nombreDe).join(', ');

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit gap-1.5 px-2 text-muted-foreground" onClick={() => navigate('/red-campus/aliados')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Aliados
      </Button>

      <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <LogoAliado nombre={aliado.nombre} className="h-14 w-14 rounded-xl text-base" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-semibold text-foreground">{aliado.nombre}</h2>
                <EtiquetaEstado estilo={ESTILO_ESTADO_ALIADO[aliado.estadoGestion]}>{aliado.estadoGestion}</EtiquetaEstado>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{[aliado.tipoOrganizacion, lugar].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {permisos.escribe.interacciones && (
              <Button size="sm" className="h-9 gap-1.5" onClick={() => { setInteraccionEnEdicion(null); setInteraccionAbierta(true); }}>
                <MessagesSquare className="h-4 w-4" aria-hidden="true" /> Registrar interacción
              </Button>
            )}
            <MenuAcciones etiqueta="Más acciones del aliado" acciones={acciones} className="h-9 w-9" />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="Responsable"><Persona nombre={nombreDe(aliado.responsable)} /></Dato>
          <Dato etiqueta="Último contacto">{ultima ? (diasEntre(ultima, hoy) === 0 ? 'Hoy' : `Hace ${dias(diasEntre(ultima, hoy))}`) : 'Sin contacto'}</Dato>
          <Dato etiqueta="Próximo seguimiento">
            {proximo ? <span className={cn(proximo.dias < 0 && 'font-semibold text-destructive')}>{proximo.dias < 0 ? `Venció hace ${dias(-proximo.dias)}` : fechaCorta(proximo.fecha)}</span> : '—'}
          </Dato>
          {equipo && <Dato etiqueta="Equipo">{equipo}</Dato>}
          {aliado.sector && <Dato etiqueta="Sector">{aliado.sector}</Dato>}
          {aliado.tipoAlianza && <Dato etiqueta="Tipo de alianza">{aliado.tipoAlianza}</Dato>}
          {aliado.sitioWeb && (
            <Dato etiqueta="Sitio web">
              <a href={/^https?:\/\//i.test(aliado.sitioWeb) ? aliado.sitioWeb : `https://${aliado.sitioWeb}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{aliado.sitioWeb.replace(/^https?:\/\//i, '')}</a>
            </Dato>
          )}
        </dl>
        {aliado.intereses && <p className="mt-4 text-sm text-foreground"><span className="text-muted-foreground">Intereses · </span>{aliado.intereses}</p>}
        {aliado.notas && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{aliado.notas}</p>}
      </section>

      <Tabs defaultValue="interacciones">
        <TabsList>
          <TabsTrigger value="interacciones">Interacciones</TabsTrigger>
          <TabsTrigger value="oportunidades">Oportunidades</TabsTrigger>
          <TabsTrigger value="compromisos">Compromisos</TabsTrigger>
          <TabsTrigger value="proyectos">Proyectos y convenios</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="contactos">Contactos</TabsTrigger>
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="interacciones" className="mt-4">
          {interacciones.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay interacciones registradas.</p>
          ) : (
            <GrupoFilas>
              {interacciones.map((i) => {
                const op = oportunidades.find((o) => o.id === i.oportunidadId);
                const Icono = ICONO_INTERACCION[i.tipo] ?? CircleEllipsis;
                const menu: AccionMenu[] = [];
                if (permisos.escribe.interacciones && (permisos.puedeEliminar || i.autor === permisos.email)) menu.push({ id: 'editar', etiqueta: 'Editar interacción', icon: Pencil, onSelect: () => { setInteraccionEnEdicion(i); setInteraccionAbierta(true); } });
                if (permisos.puedeEliminar) menu.push({ id: 'eliminar', etiqueta: 'Eliminar interacción', icon: Trash2, destructiva: true, onSelect: () => setInteraccionAEliminar(i) });
                const detalle = [op && op.nombre, i.participantes, i.formal && 'Contacto formal', i.proximaInteraccion && `Seguimiento ${fechaCorta(i.proximaInteraccion)}`].filter(Boolean).join(' · ');
                return (
                  <li key={i.id} className="flex items-start gap-3 px-4 py-3.5">
                    <span aria-hidden="true" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icono className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{i.tipo}<span className="font-normal text-muted-foreground" title={i.fecha}> · {fechaCorta(i.fecha)}</span></p>
                      {i.resumen && <p className="mt-1 whitespace-pre-line text-sm text-foreground">{i.resumen}</p>}
                      {detalle && <p className="mt-1 text-xs text-muted-foreground">{detalle}</p>}
                    </div>
                    <MenuAcciones etiqueta="Más acciones de la interacción" acciones={menu} className="-mr-2 -mt-1" />
                  </li>
                );
              })}
            </GrupoFilas>
          )}
        </TabsContent>

        <TabsContent value="oportunidades" className="mt-4">
          {oportunidades.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Este aliado aún no tiene oportunidades.</p>
          ) : (
            <GrupoFilas>
              {oportunidades.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{o.nombre}</p>
                    <div className="mt-1.5"><Persona nombre={nombreDe(o.responsable)} className="text-xs text-muted-foreground" /></div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {o.estadoCierre !== 'Activa' && <EtiquetaEstado estilo={ESTILO_CIERRE_RED_CAMPUS[o.estadoCierre]}>{o.estadoCierre}</EtiquetaEstado>}
                    <EtiquetaEstado estilo={ESTILO_ETAPA_RED_CAMPUS[o.etapa].badge}>{o.etapa}</EtiquetaEstado>
                  </div>
                </li>
              ))}
            </GrupoFilas>
          )}
        </TabsContent>

        <TabsContent value="compromisos" className="mt-4">
          <CompromisosLista compromisos={compromisos} aliados={[aliado]} oportunidades={oportunidades} vacio="Este aliado aún no tiene compromisos." />
        </TabsContent>

        <TabsContent value="proyectos" className="mt-4">
          <ProyectosLista proyectos={proyectos} aliados={[aliado]} oportunidades={oportunidades} vacio="Este aliado aún no tiene proyectos ni convenios." />
        </TabsContent>

        <TabsContent value="documentos" className="mt-4">
          <DocumentosLista documentos={documentos} aliados={[aliado]} proyectos={proyectos} vacio="Este aliado aún no tiene documentos." />
        </TabsContent>

        <TabsContent value="contactos" className="mt-4">
          {permisos.escribe.contactos && (
            <div className="mb-3 flex justify-end">
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => { setContactoEnEdicion(null); setContactoAbierto(true); }}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo contacto
              </Button>
            </div>
          )}
          {contactos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay contactos registrados.</p>
          ) : (
            <GrupoFilas>
              {contactos.map((c) => {
                const menu: AccionMenu[] = [];
                if (permisos.escribe.contactos) menu.push({ id: 'editar', etiqueta: `Editar a ${c.nombre}`, icon: Pencil, onSelect: () => { setContactoEnEdicion(c); setContactoAbierto(true); } });
                if (permisos.escribe.contactos && permisos.puedeEliminar) menu.push({ id: 'eliminar', etiqueta: `Eliminar a ${c.nombre}`, icon: Trash2, destructiva: true, onSelect: () => setContactoAEliminar(c) });
                const detalle = [c.cargo, c.correo, c.telefono].filter(Boolean).join(' · ');
                return (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3.5">
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><UserRound className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                        {c.nombre}
                        {c.principal && <EtiquetaEstado estilo="border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300" punto={false}>Principal</EtiquetaEstado>}
                        {c.esDecisor && <EtiquetaEstado estilo="border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" punto={false}>Decide</EtiquetaEstado>}
                      </p>
                      {detalle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{detalle}</p>}
                    </div>
                    <MenuAcciones etiqueta={`Más acciones de ${c.nombre}`} acciones={menu} className="-mr-2" />
                  </li>
                );
              })}
            </GrupoFilas>
          )}
        </TabsContent>

        <TabsContent value="historial" className="mt-4">
          <HistorialLista eventos={historial} nombreDe={nombreDe} />
        </TabsContent>
      </Tabs>

      <AliadoDialog open={editando} onOpenChange={setEditando} aliado={aliado} />
      <ContactoDialog open={contactoAbierto} onOpenChange={setContactoAbierto} aliado={aliado} contacto={contactoEnEdicion} />
      <OportunidadDialog open={oportunidadAbierta} onOpenChange={setOportunidadAbierta} aliados={[aliado]} aliadoInicialId={aliado.id} />
      <ProyectoDialog open={proyectoAbierto} onOpenChange={setProyectoAbierto} aliados={[aliado]} aliadoInicialId={aliado.id} oportunidades={oportunidades} />
      <DocumentoDialog open={documentoAbierto} onOpenChange={setDocumentoAbierto} aliados={[aliado]} proyectos={proyectos} aliadoInicialId={aliado.id} />
      <CompromisoDialog open={compromisoAbierto} onOpenChange={setCompromisoAbierto} aliados={[aliado]} aliadoInicialId={aliado.id} oportunidades={oportunidades} />
      <InteraccionDialog open={interaccionAbierta} onOpenChange={setInteraccionAbierta} aliado={aliado} oportunidades={oportunidades} interaccion={interaccionEnEdicion} />

      <MotivoDialog
        open={eliminandoAliado}
        onOpenChange={setEliminandoAliado}
        titulo="Eliminar el aliado"
        descripcion={`«${aliado.nombre}» solo se puede eliminar si ya no tiene oportunidades, contactos, interacciones, compromisos, proyectos ni documentos. Queda el registro de quién y por qué.`}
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
