import { useState, useEffect, useMemo, useRef } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { SelectorEmpresa } from '@/components/shared/formulario/SelectorEmpresa';
import { useData } from '@/contexts/DataContext';
import { Cliente, ROL_CLIENTE_OPTIONS } from '@/types';
import { UserRound } from 'lucide-react';
import { isDuplicateValue, cn } from '@/lib/utils';
import {
  TEXT_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  CEDULA_MAX_LENGTH,
  isValidEmail,
  isValidCelular,
  isValidCedula,
} from '@/lib/validation';
import { toast } from '@/lib/toast';
import { CampoDocumentoCliente } from './CampoDocumentoCliente';
import { DOCUMENTOS_CLIENTE, errorDeArchivoCliente, rutaDocumentoCliente, type CampoDocumentoCliente as CampoDoc } from '../data/archivosCliente';

interface ClienteDialogProps {
  open: boolean;
  onClose: () => void;
  cliente: Cliente | null;
  /** Si se omite (uso desde el listado global de Clientes), el diálogo pide elegir la empresa. */
  empresaId?: string;
}

export function ClienteDialog({ open, onClose, cliente, empresaId }: ClienteDialogProps) {
  const { clientes, empresas, addCliente, updateCliente, uploadFile, deleteFile } = useData();
  const [selectedEmpresaId, setSelectedEmpresaId] = useState('');
  const effectiveEmpresaId = empresaId || selectedEmpresaId;
  const [formData, setFormData] = useState({
    nombre: '',
    cargo: '',
    celular: '',
    correo: '',
    rol: '',
    observaciones: '',
    cedula: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Documentos (G-10): el archivo elegido se sube al guardar. `quitados` marca los guardados que la persona retiró.
  const [archivos, setArchivos] = useState<Partial<Record<CampoDoc, File>>>({});
  const [erroresArchivo, setErroresArchivo] = useState<Partial<Record<CampoDoc, string>>>({});
  const [quitados, setQuitados] = useState<Partial<Record<CampoDoc, boolean>>>({});
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);
  // Valores de celular/cédula/correo tal como venían guardados al abrir el diálogo — algunos
  // clientes ya existentes tienen esos campos en formatos que las nuevas validaciones no
  // aceptarían si se tecleasen hoy (se guardaron antes de que este formulario los exigiera).
  // Solo se valida el formato cuando el usuario CAMBIA el valor, nunca contra el que ya traía
  // el registro — evita bloquear "Guardar" por un dato antiguo que la persona ni siquiera está
  // tocando (mismo problema real ya encontrado y corregido en VacanteDialog.tsx de Tech Leap).
  const cargadoRef = useRef({ celular: '', cedula: '', correo: '' });

  const clientesDeEmpresa = useMemo(() => clientes.filter(c => c.empresaId === effectiveEmpresaId), [clientes, effectiveEmpresaId]);
  // Mientras se guarda, el cliente nuevo ya figura en `clientes` (Firestore lo muestra en local antes de confirmarlo) y se
  // marcaría a sí mismo como duplicado: los duplicados solo se validan fuera del envío.
  const cedulaRepetida = useMemo(
    () => isDuplicateValue(clientesDeEmpresa, c => c.cedula || '', formData.cedula, cliente?.id),
    [clientesDeEmpresa, formData.cedula, cliente?.id]
  );
  const cedulaDuplicada = !isSubmitting && cedulaRepetida;
  const celularInvalido = formData.celular.trim().length > 0 && formData.celular !== cargadoRef.current.celular && !isValidCelular(formData.celular);
  const cedulaInvalida = formData.cedula.trim().length > 0 && formData.cedula !== cargadoRef.current.cedula && !isValidCedula(formData.cedula);
  const correoInvalido = formData.correo.trim().length > 0 && formData.correo !== cargadoRef.current.correo && !isValidEmail(formData.correo);

  useEffect(() => {
    if (open) {
      setIntentado(false);
      setArchivos({});
      setErroresArchivo({});
      setQuitados({});
    }
    if (cliente) {
      setFormData({
        nombre: cliente.nombre || cliente.contacto || '',
        cargo: cliente.cargo || '',
        celular: cliente.celular || '',
        correo: cliente.correo || '',
        rol: cliente.rol || '',
        observaciones: cliente.observaciones || '',
        cedula: cliente.cedula || '',
      });
      setSelectedEmpresaId(cliente.empresaId);
      cargadoRef.current = { celular: cliente.celular || '', cedula: cliente.cedula || '', correo: cliente.correo || '' };
    } else {
      setFormData({
        nombre: '',
        cargo: '',
        celular: '',
        correo: '',
        rol: '',
        observaciones: '',
        cedula: '',
      });
      setSelectedEmpresaId(empresaId || '');
      cargadoRef.current = { celular: '', cedula: '', correo: '' };
    }
  }, [cliente, open, empresaId]);

  const errores = {
    empresa: intentado && !effectiveEmpresaId && 'Selecciona la empresa a la que pertenece el cliente.',
    nombre: intentado && !formData.nombre.trim() && 'Este campo es obligatorio.',
    celular: celularInvalido && 'Solo números, espacios, "+" o "-" (7 a 20 caracteres).',
    correo: correoInvalido && 'Correo inválido — revise el formato (ej: nombre@dominio.com).',
    cedula: cedulaDuplicada
      ? 'Ya existe un cliente con esta cédula registrado en esta empresa.'
      : cedulaInvalida && 'Solo números (5 a 15 dígitos).',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Un segundo envío (Enter mientras se guarda) crearía el cliente dos veces.
    if (isSubmitting) return;
    setIntentado(true);
    if (!formData.nombre.trim()) return;
    if (!effectiveEmpresaId) return;
    if (cedulaDuplicada || celularInvalido || cedulaInvalida || correoInvalido) return;

    setIsSubmitting(true);
    try {
      // Primero se suben los documentos elegidos: si alguno falla, no se guarda el cliente a medias.
      const documentos: Partial<Record<CampoDoc, string>> = {};
      const reemplazados: string[] = [];
      for (const doc of DOCUMENTOS_CLIENTE) {
        const guardado = cliente?.[doc.campo];
        const nuevo = archivos[doc.campo];
        if (nuevo) {
          documentos[doc.campo] = await uploadFile(nuevo, rutaDocumentoCliente(effectiveEmpresaId, doc.carpeta, nuevo.name));
          if (guardado) reemplazados.push(guardado);
        } else if (quitados[doc.campo] && guardado) {
          documentos[doc.campo] = ''; // Vacío = sin documento (clienteEsFormal lo cuenta como faltante).
          reemplazados.push(guardado);
        }
      }
      const payload = {
        ...formData,
        ...documentos,
        contacto: formData.nombre,
      };

      if (cliente) {
        await updateCliente(cliente.id, payload);
      } else {
        await addCliente({ ...payload, empresaId: effectiveEmpresaId });
      }
      // Ya guardado el cliente, se borran los archivos que quedaron sin uso (un fallo aquí no deshace el guardado).
      await Promise.all(reemplazados.map((url) => deleteFile(url).catch((err) => console.warn('No se pudo borrar un documento anterior del cliente:', err))));
      onClose();
    } catch (error) {
      console.error('Error saving cliente:', error);
      toast.error('Error al guardar el cliente', { description: 'Por favor intente de nuevo.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nombreEmpresa = empresas.find(e => e.id === effectiveEmpresaId)?.nombre;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      icon={UserRound}
      titulo={cliente ? 'Editar cliente' : 'Nuevo cliente'}
      descripcion={
        cliente
          ? [formData.nombre || cliente.nombre, nombreEmpresa].filter(Boolean).join(' · ')
          : empresaId && nombreEmpresa
            ? `Registra un contacto de ${nombreEmpresa}.`
            : 'Registra un contacto de una empresa del directorio.'
      }
      tamano="md"
      onSubmit={handleSubmit}
      textoEnviar={cliente ? 'Guardar cambios' : 'Crear cliente'}
      textoEnviando={cliente ? 'Guardando…' : 'Creando…'}
      enviando={isSubmitting}
      deshabilitado={cedulaDuplicada || celularInvalido || cedulaInvalida || correoInvalido}
    >
      {!empresaId && (
        <SeccionFormulario titulo="Empresa">
          <CampoFormulario
            id="cli-empresa"
            label="Empresa"
            requerido
            ayuda={cliente ? 'La empresa de un cliente ya registrado no se puede cambiar.' : undefined}
            error={errores.empresa}
          >
            <SelectorEmpresa
              id="cli-empresa"
              valor={effectiveEmpresaId}
              onChange={setSelectedEmpresaId}
              invalido={!!errores.empresa}
              disabled={!!cliente}
            />
          </CampoFormulario>
        </SeccionFormulario>
      )}

      <SeccionFormulario titulo="Contacto">
        <FilaFormulario>
          <CampoFormulario id="cli-nombre" label="Nombre" requerido error={errores.nombre}>
            <Input
              id="cli-nombre"
              value={formData.nombre}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
              placeholder="Nombre de contacto"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.nombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="cli-cargo" label="Cargo">
            <Input
              id="cli-cargo"
              value={formData.cargo}
              onChange={(e) => setFormData(prev => ({ ...prev, cargo: e.target.value }))}
              placeholder="Ej: Director de Tecnología"
              maxLength={TEXT_LIMITS.cargo}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="cli-celular" label="Celular" error={errores.celular}>
            <Input
              id="cli-celular"
              type="tel"
              inputMode="tel"
              value={formData.celular}
              onChange={(e) => setFormData(prev => ({ ...prev, celular: e.target.value }))}
              placeholder="Ej: +57 300 1234567"
              maxLength={CELULAR_MAX_LENGTH}
              aria-invalid={!!errores.celular}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="cli-correo" label="Correo" error={errores.correo}>
            <Input
              id="cli-correo"
              type="email"
              value={formData.correo}
              onChange={(e) => setFormData(prev => ({ ...prev, correo: e.target.value }))}
              placeholder="ejemplo@empresa.com"
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.correo}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Detalles">
        <FilaFormulario>
          <CampoFormulario id="cli-rol" label="Rol">
            <Select value={formData.rol} onValueChange={(val) => setFormData(prev => ({ ...prev, rol: val }))}>
              <SelectTrigger id="cli-rol" className={CONTROL_SELECT}>
                <SelectValue placeholder="Seleccionar rol" />
              </SelectTrigger>
              <SelectContent>
                {ROL_CLIENTE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="cli-cedula" label="Cédula" error={errores.cedula}>
            <Input
              id="cli-cedula"
              inputMode="numeric"
              value={formData.cedula}
              onChange={(e) => setFormData(prev => ({ ...prev, cedula: e.target.value }))}
              maxLength={CEDULA_MAX_LENGTH}
              aria-invalid={!!errores.cedula}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="cli-observaciones" label="Observaciones">
          <Input
            id="cli-observaciones"
            value={formData.observaciones}
            onChange={(e) => setFormData(prev => ({ ...prev, observaciones: e.target.value }))}
            placeholder="Notas adicionales o comentarios"
            maxLength={TEXT_LIMITS.comentarioCorto}
            className={CONTROL}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Documentos">
        <p className="text-xs text-muted-foreground">PDF o imagen, hasta 10 MB. Con el RUT y la Cámara de Comercio adjuntos, este cliente puede respaldar una vinculación en «Listo para vinculación».</p>
        <FilaFormulario>
          {DOCUMENTOS_CLIENTE.map((doc) => (
            <CampoDocumentoCliente
              key={doc.campo}
              etiqueta={doc.etiqueta}
              urlGuardada={quitados[doc.campo] ? undefined : cliente?.[doc.campo]}
              archivo={archivos[doc.campo] ?? null}
              error={erroresArchivo[doc.campo]}
              deshabilitado={isSubmitting}
              onElegir={(archivo) => {
                const motivo = errorDeArchivoCliente(archivo);
                setErroresArchivo((prev) => ({ ...prev, [doc.campo]: motivo ?? undefined }));
                if (!motivo) setArchivos((prev) => ({ ...prev, [doc.campo]: archivo }));
              }}
              onQuitar={() => {
                setArchivos((prev) => ({ ...prev, [doc.campo]: undefined }));
                setErroresArchivo((prev) => ({ ...prev, [doc.campo]: undefined }));
                setQuitados((prev) => ({ ...prev, [doc.campo]: true }));
              }}
            />
          ))}
        </FilaFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
