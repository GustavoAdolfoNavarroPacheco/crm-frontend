import { useMemo, useRef, useState } from 'react';
import { Plus, Paperclip, Mail, Phone, Upload, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/button';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { toast } from '@/lib/toast';
import { ColumnConfig } from '@/types';
import { TEXT_LIMITS, EMAIL_MAX_LENGTH, CELULAR_MAX_LENGTH, isValidEmail, isValidCelular } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import { Candidato } from '../data/candidatosData';
import { useCandidatosTechLeapConEstado, eliminarCandidatoTechLeap, crearCandidatoTechLeap, normalizeDocumento } from '../data/candidatosStore';
import { usePostulacionesTechLeapConEstado } from '../data/postulacionesStore';
import { ESTADO_POSTULACION_STYLES, resumirProcesosCandidato, type ProcesosCandidato } from '../data/postulacionesData';
import { CandidatoDialog } from '../components/CandidatoDialog';
import { ResumenCandidatos } from '../components/ResumenesTechLeap';
import { resumirCandidatos } from '../data/resumenesTechLeap';
import { TechLeapPagina } from '../components/pagina/TechLeapPagina';
import { BotonIconoTechLeap, BuscadorTechLeap, CampoFiltroTechLeap, FiltrosDesplegableTechLeap } from '../components/pagina/ControlesTechLeap';
import { CandidatoImportPreviewDialog, CandidatoImportRow } from '../components/CandidatoImportPreviewDialog';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { usePreferenciasTabla } from '../hooks/usePreferenciasTabla';
import { EtiquetaEstado } from '../components/pagina/EtiquetaEstado';
import { TablaTechLeap } from '../components/pagina/TablaTechLeap';
import { MenuVistaTabla } from '../components/pagina/MenuVistaTabla';

type CandidatoImportField = 'nombreCompleto' | 'documento' | 'email' | 'telefono' | 'experiencia' | 'habilidadesTecnicas' | 'disponibilidad';

// Quita tildes, signos y mayúsculas para poder comparar encabezados de Excel sin importar cómo
// estén escritos — misma función que EmpresasPage.tsx (no se comparte porque ninguna otra parte
// del código la necesita fuera de estas dos pantallas de import).
const normalizeHeader = (h: string) =>
  h
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const CANDIDATO_FIELD_ALIASES: Record<CandidatoImportField, string[]> = {
  nombreCompleto: ['nombre completo', 'nombre', 'candidato'],
  documento: ['documento', 'cedula', 'identificacion', 'numero documento', 'no documento', 'no de documento'],
  email: ['correo', 'email', 'correo electronico', 'e mail'],
  telefono: ['telefono', 'celular', 'numero telefono', 'whatsapp', 'numero celular'],
  experiencia: ['experiencia'],
  habilidadesTecnicas: ['habilidades tecnicas', 'habilidades', 'conocimientos tecnicos', 'conocimientos', 'skills'],
  disponibilidad: ['disponibilidad'],
};

const matchCandidatoField = (header: string): CandidatoImportField | undefined => {
  const normalized = normalizeHeader(header);
  return (Object.entries(CANDIDATO_FIELD_ALIASES) as [CandidatoImportField, string[]][])
    .find(([, aliases]) => aliases.includes(normalized))?.[0];
};

/** Fila de la tabla: el candidato más su número de procesos activos, para que esa columna se
 * pueda ordenar y filtrar como cualquier otra. */
type FilaCandidato = Candidato & { postulacionesActivas: number };

/** Celda "Postulaciones activas", en una línea: cuántas tiene en curso y la etapa más avanzada
 * ("2 activas · En entrevista"). Las vacantes van en el texto emergente para no recargar la tabla. */
function CeldaProcesos({ procesos }: { procesos: ProcesosCandidato | undefined }) {
  const activas = procesos?.activas ?? [];

  if (activas.length === 0) {
    return procesos?.vinculada ? (
      <span title={`Vinculado a ${procesos.vinculada.vacanteTitulo}`}>
        <EtiquetaEstado estilo={ESTADO_POSTULACION_STYLES.Vinculado.badge}>Vinculado</EtiquetaEstado>
      </span>
    ) : (
      <span className="text-xs text-muted-foreground" title="Sin procesos activos">—</span>
    );
  }

  const detalle = activas.map((p) => `${p.vacanteTitulo} (${p.estado})`).join('\n');
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap" title={detalle}>
      <EtiquetaEstado estilo={ESTADO_POSTULACION_STYLES[activas[0].estado].badge}>{activas[0].estado}</EtiquetaEstado>
      {activas.length > 1 && <span className="text-xs tabular-nums text-muted-foreground">+{activas.length - 1}</span>}
    </span>
  );
}

export default function CandidatosTechLeapPage() {
  const permisos = usePermisosEscrituraTechLeap();
  const preferencias = usePreferenciasTabla('candidatos', ['experiencia', 'createdAt']);
  const { datos: candidatos, cargando: cargandoCandidatos } = useCandidatosTechLeapConEstado();
  const { datos: postulaciones, cargando: cargandoPostulaciones } = usePostulacionesTechLeapConEstado();
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);

  const [busqueda, setBusqueda] = useState('');

  const [crearOpen, setCrearOpen] = useState(false);
  const [candidatoEditar, setCandidatoEditar] = useState<Candidato | null>(null);

  // Importación desde Excel (§12.1 de la verificación de requerimientos) — mismo flujo de 2
  // fases que Empresas: primero se arma una vista previa (sin escribir nada), y solo al
  // confirmar se crean los candidatos marcados "ok".
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<CandidatoImportRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importErrorsOpen, setImportErrorsOpen] = useState(false);

  // Fase 1: lee y analiza el Excel, arma la vista previa. No escribe nada todavía.
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        toast.error('El archivo Excel no contiene hojas.');
        return;
      }

      const sheet = workbook.Sheets[sheetName];
      const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (rows.length === 0) {
        toast.info('La hoja de cálculo está vacía.');
        return;
      }

      // Documentos ya existentes (BBDD o repetidos dentro del propio archivo) para no crear
      // candidatos duplicados — mismo criterio que usa el formulario manual (el documento
      // normalizado ES el id del documento en Firestore, ver candidatosStore.ts).
      const seenDocumentos = new Map<string, { source: 'db' | 'file'; label: string }>();
      candidatos.forEach((c) => {
        const key = normalizeDocumento(c.documento);
        if (key && !seenDocumentos.has(key)) {
          seenDocumentos.set(key, { source: 'db', label: c.nombreCompleto || c.documento });
        }
      });

      const preview: CandidatoImportRow[] = rows.map((row, i) => {
        const rowNum = i + 2;
        const mapped: Record<string, unknown> = {};
        for (const header of Object.keys(row)) {
          const field = matchCandidatoField(header);
          if (field) mapped[field] = row[header];
        }

        // Mismos límites que CandidatoDialog.tsx (formulario manual) — sin esto, importar por
        // Excel era una vía para colar nombres/textos que el formulario nunca habría permitido.
        const nombreCompleto = String(mapped.nombreCompleto || '').trim().slice(0, TEXT_LIMITS.nombreCorto);
        const documentoRaw = String(mapped.documento ?? '').trim().slice(0, TEXT_LIMITS.identificador);
        const email = String(mapped.email ?? '').trim().slice(0, EMAIL_MAX_LENGTH);
        const telefono = String(mapped.telefono ?? '').trim().slice(0, CELULAR_MAX_LENGTH);
        const experiencia = String(mapped.experiencia ?? '').trim().slice(0, TEXT_LIMITS.comentarioLargo);
        const habilidadesTecnicas = String(mapped.habilidadesTecnicas ?? '').trim().slice(0, TEXT_LIMITS.comentarioLargo);
        const disponibilidad = String(mapped.disponibilidad ?? '').trim().slice(0, TEXT_LIMITS.cargo);
        const base = { rowNum, nombreCompleto, documento: documentoRaw, email, telefono, experiencia, habilidadesTecnicas, disponibilidad };

        if (!nombreCompleto || !documentoRaw) {
          return { ...base, status: 'invalid' as const, reason: 'Falta el nombre completo o el documento (ambos son obligatorios)' };
        }
        if (email && !isValidEmail(email)) {
          return { ...base, status: 'invalid' as const, reason: 'El correo no tiene un formato válido' };
        }
        if (telefono && !isValidCelular(telefono)) {
          return { ...base, status: 'invalid' as const, reason: 'El teléfono no es válido (7 a 20 caracteres)' };
        }

        const dedupeKey = normalizeDocumento(documentoRaw);
        if (seenDocumentos.has(dedupeKey)) {
          const match = seenDocumentos.get(dedupeKey)!;
          const reason = match.source === 'db'
            ? `Ya existe en el banco de talento: documento ${documentoRaw}, coincide con "${match.label}"`
            : `Repetido dentro del archivo: documento ${documentoRaw}, igual a la fila ${match.label}`;
          return { ...base, status: 'duplicate' as const, reason };
        }
        seenDocumentos.set(dedupeKey, { source: 'file', label: String(rowNum) });

        return { ...base, status: 'ok' as const };
      });

      setPreviewFileName(file.name);
      setPreviewRows(preview);
      setPreviewOpen(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al leer el archivo', { description: message });
    } finally {
      setParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Fase 2: el usuario confirmó en la vista previa; recién aquí se crean los registros.
  const handleConfirmImport = async () => {
    setConfirmingImport(true);
    const errors: string[] = [];
    let imported = 0;

    try {
      for (const row of previewRows) {
        if (row.status !== 'ok') continue;
        try {
          await crearCandidatoTechLeap({
            nombreCompleto: row.nombreCompleto,
            documento: row.documento,
            email: row.email || undefined,
            telefono: row.telefono || undefined,
            experiencia: row.experiencia,
            habilidadesTecnicas: row.habilidadesTecnicas,
            disponibilidad: row.disponibilidad,
          }, responsable);
          imported++;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Error desconocido';
          errors.push(`Fila ${row.rowNum}: Error inesperado — ${message}`);
        }
      }

      if (imported > 0) {
        toast.success('Importación completada', { description: `${imported} candidato${imported !== 1 ? 's' : ''} importado${imported !== 1 ? 's' : ''} exitosamente.` });
      }
      if (errors.length > 0) {
        setImportErrors(errors);
        toast.warning(`${errors.length} fila${errors.length !== 1 ? 's' : ''} con advertencias`, {
          description: errors[0] + (errors.length > 1 ? ` (y ${errors.length - 1} más)` : ''),
          action: { label: 'Ver todos', onClick: () => setImportErrorsOpen(true) },
        });
      }
    } finally {
      setConfirmingImport(false);
      setPreviewOpen(false);
      setPreviewRows([]);
    }
  };

  const handleCancelImport = () => {
    setPreviewOpen(false);
    setPreviewRows([]);
  };

  const procesosPorCandidato = useMemo(() => resumirProcesosCandidato(postulaciones), [postulaciones]);

  const candidatosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (q === '') return candidatos;
    return candidatos.filter(
      (c) => c.nombreCompleto.toLowerCase().includes(q) || c.documento.includes(q) || c.habilidadesTecnicas.toLowerCase().includes(q),
    );
  }, [candidatos, busqueda]);

  const filas = useMemo<FilaCandidato[]>(
    () => candidatosFiltrados.map((c) => ({ ...c, postulacionesActivas: procesosPorCandidato.get(c.id)?.activas.length ?? 0 })),
    [candidatosFiltrados, procesosPorCandidato],
  );

  // La tabla trabaja con FilaCandidato; al editar o eliminar se entrega el candidato original, sin
  // el campo calculado, para que nunca termine guardado en Firestore.
  const candidatoDe = (fila: FilaCandidato): Candidato => {
    const { postulacionesActivas: _postulacionesActivas, ...candidato } = fila;
    return candidato;
  };

  const handleEliminarCandidato = async (c: Candidato) => {
    try {
      await eliminarCandidatoTechLeap(c.id, c.hojaVidaUrl, c.soportes);
      toast.success('Candidato eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el candidato', { description: message });
    }
  };

  // Mismas columnas/filas que tenía la tabla nativa de este apartado, con el estilo de
  // ExcelTable (el mismo componente/diseño que usan Empresas y Clientes).
  const columnas: ColumnConfig<FilaCandidato>[] = [
    {
      key: 'nombreCompleto',
      header: 'Candidato',
      headerLabel: 'Candidato',
      render: (value: string, row) => (
        <div>
          <p className="font-semibold text-foreground flex items-center gap-1.5">
            {value}
            {row.hojaVidaUrl && <Paperclip className="h-3 w-3 text-muted-foreground shrink-0" />}
          </p>
          <p className="text-xs text-muted-foreground">Doc. {row.documento}</p>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Contacto',
      headerLabel: 'Contacto',
      render: (_value, row) => (
        <div className="flex flex-col gap-0.5 text-muted-foreground">
          {row.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3 shrink-0" />{row.email}</span>}
          {row.telefono && <span className="flex items-center gap-1"><Phone className="h-3 w-3 shrink-0" />{row.telefono}</span>}
          {!row.email && !row.telefono && '—'}
        </div>
      ),
    },
    {
      key: 'habilidadesTecnicas',
      header: 'Habilidades técnicas',
      headerLabel: 'Habilidades técnicas',
      render: (value: string) => value || '—',
    },
    {
      key: 'disponibilidad',
      header: 'Disponibilidad',
      headerLabel: 'Disponibilidad',
      render: (value: string) => value || '—',
    },
    {
      key: 'experiencia',
      header: 'Experiencia',
      headerLabel: 'Experiencia',
      render: (value: string) => <span className="line-clamp-2 max-w-[260px]">{value || '—'}</span>,
    },
    {
      key: 'createdAt',
      header: 'Registrado',
      headerLabel: 'Registrado',
      className: 'whitespace-nowrap',
      render: (value: string | Date) => (value ? new Date(value).toLocaleDateString('es-CO') : '—'),
    },
    {
      key: 'postulacionesActivas',
      header: 'Postulaciones activas',
      headerLabel: 'Postulaciones activas',
      type: 'number',
      render: (_value, row) => <CeldaProcesos procesos={procesosPorCandidato.get(row.id)} />,
    },
  ];

  const resumen = useMemo(
    () => resumirCandidatos(candidatos, procesosPorCandidato, new Set(postulaciones.map((p) => p.candidatoId))),
    [candidatos, procesosPorCandidato, postulaciones],
  );

  return (
    <TechLeapPagina
      cargando={cargandoCandidatos || cargandoPostulaciones}
      resumen={<ResumenCandidatos resumen={resumen} />}
      filtros={(
        <FiltrosDesplegableTechLeap activos={busqueda.trim() ? 1 : 0} onLimpiar={() => setBusqueda('')}>
          <CampoFiltroTechLeap etiqueta="Buscar">
            <BuscadorTechLeap valor={busqueda} onChange={setBusqueda} placeholder="Nombre, documento o habilidades…" ancho="completo" />
          </CampoFiltroTechLeap>
        </FiltrosDesplegableTechLeap>
      )}
      acciones={(
        <>
          <MenuVistaTabla columnas={columnas} preferencias={preferencias} />
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleFileSelected}
          />
          <BotonIconoTechLeap
            icono={Upload}
            etiqueta="Importar Excel"
            ayuda={permisos.candidatos ? (parsingFile ? 'Leyendo el archivo…' : 'Importar candidatos desde Excel') : textoSoloLectura('candidatos', permisos.funcion)}
            cargando={parsingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
            onClick={() => fileInputRef.current?.click()}
            disabled={parsingFile || !permisos.candidatos}
          />
          <Button type="button" className="h-10 text-sm" onClick={() => setCrearOpen(true)} disabled={!permisos.candidatos} title={permisos.candidatos ? undefined : textoSoloLectura('candidatos', permisos.funcion)}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Candidato
          </Button>
        </>
      )}
      extras={(
        <>
          <CandidatoDialog open={crearOpen} onOpenChange={setCrearOpen} />
          <CandidatoDialog open={!!candidatoEditar} onOpenChange={(open) => { if (!open) setCandidatoEditar(null); }} candidato={candidatoEditar} />

          <CandidatoImportPreviewDialog
            open={previewOpen}
            fileName={previewFileName}
            rows={previewRows}
            importing={confirmingImport}
            onCancel={handleCancelImport}
            onConfirm={handleConfirmImport}
          />
          <ImportErrorsDialog
            open={importErrorsOpen}
            onOpenChange={setImportErrorsOpen}
            errors={importErrors}
            fileNameHint={previewFileName}
          />
        </>
      )}
    >
      <TablaTechLeap
        data={filas}
        columnas={columnas}
        preferencias={preferencias}
        onRowClick={(c) => setCandidatoEditar(candidatoDe(c))}
        onEdit={(c) => setCandidatoEditar(candidatoDe(c))}
        onDelete={puedeEliminar ? (c) => handleEliminarCandidato(candidatoDe(c)) : undefined}
        deleteConfirmTitle="Eliminar candidato"
        deleteConfirmDescription={(c) => `¿Estás seguro de eliminar a "${c.nombreCompleto}" del banco de talento? Se eliminarán también todas sus postulaciones y su hoja de vida. Esta acción no se puede deshacer.`}
      />
    </TechLeapPagina>
  );
}
