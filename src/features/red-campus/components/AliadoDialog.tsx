import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarAliado, crearAliado } from '../data/aliadosStore';
import { ESTADOS_ALIADO, TIPOS_ALIANZA, TIPOS_ORGANIZACION, type AliadoRedCampus, type EstadoAliado } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

interface AliadoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Con aliado se edita; sin él se crea. */
  aliado?: AliadoRedCampus | null;
  /** Al crear, se avisa con el id nuevo (para abrir su ficha). */
  onCreado?: (id: string) => void;
}

const SIN_VALOR = 'none';

export function AliadoDialog({ open, onOpenChange, aliado, onCreado }: AliadoDialogProps) {
  const { email, puedeReasignar } = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const editando = !!aliado;

  const [nombre, setNombre] = useState('');
  const [tipoOrganizacion, setTipoOrganizacion] = useState<string>(TIPOS_ORGANIZACION[0]);
  const [sector, setSector] = useState('');
  const [pais, setPais] = useState('');
  const [region, setRegion] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [sitioWeb, setSitioWeb] = useState('');
  const [tipoAlianza, setTipoAlianza] = useState<string>(SIN_VALOR);
  const [intereses, setIntereses] = useState('');
  const [estadoGestion, setEstadoGestion] = useState<EstadoAliado>('Potencial');
  const [responsable, setResponsable] = useState('');
  const [equipo, setEquipo] = useState<string[]>([]);
  const [notas, setNotas] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNombre(aliado?.nombre ?? '');
    setTipoOrganizacion(aliado?.tipoOrganizacion ?? TIPOS_ORGANIZACION[0]);
    setSector(aliado?.sector ?? '');
    setPais(aliado?.pais ?? '');
    setRegion(aliado?.region ?? '');
    setCiudad(aliado?.ciudad ?? '');
    setSitioWeb(aliado?.sitioWeb ?? '');
    setTipoAlianza(aliado?.tipoAlianza ?? SIN_VALOR);
    setIntereses(aliado?.intereses ?? '');
    setEstadoGestion(aliado?.estadoGestion ?? 'Potencial');
    setResponsable(aliado?.responsable ?? email);
    setEquipo(aliado?.equipo ?? []);
    setNotas(aliado?.notas ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, aliado, email]);

  // Quien ya es responsable o integra el equipo aparece en las listas aunque ya no tenga el rol del área.
  const opciones = useMemo(() => {
    const lista = [...personas];
    for (const correo of [responsable, ...equipo, aliado?.responsable ?? '']) {
      if (correo && !lista.some((p) => p.email === correo)) lista.push({ email: correo, nombre: correo });
    }
    return lista;
  }, [personas, responsable, equipo, aliado]);

  const reasigna = editando && !!aliado && (
    responsable !== aliado.responsable
    || [...equipo].sort().join(',') !== [...aliado.equipo].sort().join(',')
  );
  const errores = {
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    responsable: intentado && !responsable && 'Elige quién es el responsable de la relación.',
    motivo: intentado && reasigna && !motivoValido(motivo) && `Escribe el motivo de la reasignación (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).`,
  };

  const alternarEquipo = (correo: string, marcado: boolean) =>
    setEquipo((actual) => (marcado ? [...new Set([...actual, correo])] : actual.filter((c) => c !== correo)));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !responsable || (reasigna && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    const datos = {
      nombre: nombre.trim(),
      tipoOrganizacion,
      sector: sector.trim() || undefined,
      pais: pais.trim() || undefined,
      region: region.trim() || undefined,
      ciudad: ciudad.trim() || undefined,
      sitioWeb: sitioWeb.trim() || undefined,
      tipoAlianza: tipoAlianza === SIN_VALOR ? undefined : tipoAlianza,
      intereses: intereses.trim() || undefined,
      estadoGestion,
      responsable,
      equipo: equipo.filter((c) => c !== responsable),
      notas: notas.trim() || undefined,
    };
    setEnviando(true);
    try {
      if (aliado) {
        await actualizarAliado(aliado, datos, email, reasigna ? motivo : undefined);
        toast.success('Aliado actualizado');
      } else {
        const id = await crearAliado(datos, email);
        toast.success('Aliado creado', { description: `«${datos.nombre}» ya tiene su ficha.` });
        onCreado?.(id);
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el aliado:', err);
      toast.error('No se pudo guardar el aliado', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Building2}
      titulo={editando ? 'Editar aliado' : 'Nuevo aliado'}
      descripcion={editando ? aliado?.nombre : 'Registra la organización con la que se quiere construir una alianza.'}
      tamano="lg"
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Crear aliado'}
      enviando={enviando}
    >
      <SeccionFormulario titulo="Organización">
        <FilaFormulario>
          <CampoFormulario id="al-nombre" label="Nombre" requerido error={errores.nombre || undefined}>
            <Input id="al-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.nombre} className={CONTROL} />
          </CampoFormulario>
          <CampoFormulario id="al-tipo" label="Tipo de organización">
            <Select value={tipoOrganizacion} onValueChange={setTipoOrganizacion}>
              <SelectTrigger id="al-tipo" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS_ORGANIZACION.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="al-sector" label="Sector económico">
            <Input id="al-sector" value={sector} onChange={(e) => setSector(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
          </CampoFormulario>
          <CampoFormulario id="al-web" label="Sitio web">
            <Input id="al-web" value={sitioWeb} onChange={(e) => setSitioWeb(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario columnas={3}>
          <CampoFormulario id="al-pais" label="País">
            <Input id="al-pais" value={pais} onChange={(e) => setPais(e.target.value)} maxLength={TEXT_LIMITS.identificador} className={CONTROL} />
          </CampoFormulario>
          <CampoFormulario id="al-region" label="Región o departamento">
            <Input id="al-region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
          </CampoFormulario>
          <CampoFormulario id="al-ciudad" label="Ciudad">
            <Input id="al-ciudad" value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Alianza">
        <FilaFormulario>
          <CampoFormulario id="al-alianza" label="Tipo de alianza">
            <Select value={tipoAlianza} onValueChange={setTipoAlianza}>
              <SelectTrigger id="al-alianza" className={CONTROL_SELECT}><SelectValue placeholder="Sin definir" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_VALOR}>Sin definir</SelectItem>
                {TIPOS_ALIANZA.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="al-estado" label="Estado de gestión">
            <Select value={estadoGestion} onValueChange={(v) => setEstadoGestion(v as EstadoAliado)}>
              <SelectTrigger id="al-estado" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>{ESTADOS_ALIADO.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="al-intereses" label="Intereses identificados">
          <Textarea id="al-intereses" value={intereses} onChange={(e) => setIntereses(e.target.value)} rows={2} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Responsables" descripcion="El responsable y el equipo son quienes ven este aliado, sus contactos e interacciones (el Gestor de proyectos solo ve lo suyo).">
        <CampoFormulario id="al-responsable" label="Responsable interno de la relación" requerido error={errores.responsable || undefined}
          ayuda={editando && !puedeReasignar ? 'Solo el Líder puede reasignar.' : undefined}>
          <Select value={responsable || SIN_VALOR} onValueChange={(v) => setResponsable(v === SIN_VALOR ? '' : v)}>
            <SelectTrigger id="al-responsable" className={CONTROL_SELECT} aria-invalid={!!errores.responsable}><SelectValue placeholder="Elige una persona" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Sin asignar</SelectItem>
              {opciones.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-medium text-foreground">Equipo</legend>
          {opciones.filter((p) => p.email !== responsable).length === 0 ? (
            <p className="text-xs text-muted-foreground">No hay más personas con el rol Red Campus.</p>
          ) : (
            opciones.filter((p) => p.email !== responsable).map((p) => (
              <label key={p.email} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <Checkbox checked={equipo.includes(p.email)} onCheckedChange={(m) => alternarEquipo(p.email, m === true)} />
                {p.nombre}
              </label>
            ))
          )}
        </fieldset>
        {reasigna && (
          <CampoFormulario id="al-motivo" label="Motivo de la reasignación" requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
            <Textarea id="al-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL_AREA} />
          </CampoFormulario>
        )}
      </SeccionFormulario>

      <SeccionFormulario titulo="Notas">
        <CampoFormulario id="al-notas" label="Notas internas">
          <Textarea id="al-notas" value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
