import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  UserRound,
  IdCard,
  Phone,
  Mail,
  Briefcase,
  Users,
  Building2,
  AlertCircle,
  Upload,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { subscribeToDoc } from '@/services/firebaseService';
import { errorRegistroPublico, normalizeCedula, registrarEstudiantePublico } from '../data/estudiantesStore';
import type { Formacion } from '../data/formacionesData';
import { RegistroMasivoPreviewDialog, RegistroPreviewRow } from '../components/estudiantes/RegistroMasivoPreviewDialog';

const ROLES_ASISTENTE = ['Desarrollador', 'Diseñador', 'Gerente / Líder', 'Recursos Humanos', 'Estudiante', 'Otro'];

interface RegistroForm {
  nombre: string;
  documento: string;
  telefono: string;
  email: string;
  cargo: string;
  rol: string;
  subCompania: string;
}

const EMPTY_FORM: RegistroForm = {
  nombre: '',
  documento: '',
  telefono: '',
  email: '',
  cargo: '',
  rol: '',
  subCompania: '',
};

type FormErrors = Partial<Record<'nombre' | 'documento' | 'telefono' | 'email' | 'general', string>>;

// Alias de encabezado tolerados en el Excel de registro masivo — solo nombre y documento se
// exigen (la cédula es el filtro de duplicación); el resto es opcional, igual que en el form.
const REGISTRO_EXCEL_COLUMN_MAP: Record<string, 'nombre' | 'cedula' | 'telefono' | 'correo' | 'subCompania'> = {
  'Nombre completo': 'nombre',
  Nombre: 'nombre',
  'Documento de identidad': 'cedula',
  Documento: 'cedula',
  Cédula: 'cedula',
  Cedula: 'cedula',
  Teléfono: 'telefono',
  Telefono: 'telefono',
  Celular: 'telefono',
  Email: 'correo',
  Correo: 'correo',
  'Sub-compañía': 'subCompania',
  'Sub compañía': 'subCompania',
  Subcompania: 'subCompania',
  'Sub-compania': 'subCompania',
};

function FieldInput({
  icon: Icon,
  placeholder,
  required,
  value,
  onChange,
  error,
  type = 'text',
}: {
  icon: typeof UserRound;
  placeholder: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
}) {
  return (
    <div>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={required ? `${placeholder} *` : placeholder}
          aria-label={placeholder}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          className={cn('h-11 pl-9', error && 'border-destructive focus-visible:ring-destructive')}
        />
      </div>
      {error && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-destructive">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-foreground">{children}</p>;
}

export default function RegistroAsistentePage() {
  const { id } = useParams<{ id: string }>();
  const [formacion, setFormacion] = useState<Formacion | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsubscribe = subscribeToDoc<Formacion>('ia_academy_formaciones', id, (data) => {
      setFormacion(data);
      setLoading(false);
    });
    return unsubscribe;
  }, [id]);

  const [form, setForm] = useState<RegistroForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  const [parsingFile, setParsingFile] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<RegistroPreviewRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importErrorsOpen, setImportErrorsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const setField = (key: keyof RegistroForm) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const cuposDisponibles = formacion ? Math.max(0, formacion.personasCapacidad - formacion.personasActuales) : 0;

  const registrarUno = async (data: { nombre: string; cedula: string; telefono: string; correo: string; subCompania: string }) => {
    if (!formacion) throw new Error('Formación no disponible.');
    // Inscripción y cupo en un solo lote: nunca queda un estudiante inscrito sin cupo ocupado, ni al revés.
    await registrarEstudiantePublico(formacion.id, {
      nombre: data.nombre,
      cedula: data.cedula,
      telefono: data.telefono || 'N/A',
      correo: data.correo,
      empresa: formacion.empresa || 'Independiente',
      subCompania: data.subCompania || 'No aplica',
      estado: 'Inscrito',
      plan: formacion.plan,
      formacionNombre: formacion.nombre,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formacion) return;

    const nextErrors: FormErrors = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'El nombre completo es obligatorio.';
    if (!form.documento.trim()) nextErrors.documento = 'El documento de identidad es obligatorio.';
    if (!form.telefono.trim()) nextErrors.telefono = 'El teléfono es obligatorio.';
    if (!form.email.trim()) nextErrors.email = 'El email es obligatorio.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Ingresa un email válido.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (cuposDisponibles <= 0) {
      setErrors({ general: 'No hay cupos disponibles para esta formación.' });
      return;
    }

    setSubmitting(true);
    try {
      await registrarUno({
        nombre: form.nombre.trim(),
        cedula: form.documento.trim(),
        telefono: form.telefono.trim(),
        correo: form.email.trim(),
        subCompania: form.subCompania.trim(),
      });
      setRegistered(true);
    } catch (err) {
      console.error('Error al registrar al estudiante:', err);
      // Solo un documento repetido o inválido es un problema del campo «Documento»; lo demás es del envío en general.
      const { campo, mensaje } = await errorRegistroPublico(err, formacion.id);
      setErrors(campo === 'documento' ? { documento: mensaje } : { general: mensaje });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegistrarOtro = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setRegistered(false);
  };

  // Fase 1: lee y analiza el Excel, arma la vista previa. No escribe nada todavía.
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !formacion) return;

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

      const seenCedulas = new Set<string>();
      let cuposRestantes = cuposDisponibles;

      const preview: RegistroPreviewRow[] = rows.map((row, i) => {
        const rowNum = i + 2;
        const mapped: Record<string, unknown> = {};
        for (const [excelCol, field] of Object.entries(REGISTRO_EXCEL_COLUMN_MAP)) {
          const header = Object.keys(row).find((h) => h.trim() === excelCol);
          if (header) mapped[field] = row[header];
        }

        const nombre = String(mapped.nombre || '').trim();
        const cedula = normalizeCedula(String(mapped.cedula || ''));
        const telefono = String(mapped.telefono || '').trim();
        const correo = String(mapped.correo || '').trim();
        const subCompania = String(mapped.subCompania || '').trim();
        const base = { rowNum, nombre, cedula, telefono, correo, subCompania };

        if (!nombre || !cedula) {
          return { ...base, status: 'invalid' as const, reason: !cedula ? 'Falta el documento/cédula' : 'Falta el nombre' };
        }

        if (seenCedulas.has(cedula)) {
          return { ...base, status: 'duplicate' as const, reason: `Cédula ${cedula} repetida en el archivo` };
        }
        seenCedulas.add(cedula);

        if (cuposRestantes <= 0) {
          return { ...base, status: 'sin-cupo' as const, reason: 'No hay cupos suficientes' };
        }
        cuposRestantes -= 1;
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

  // Fase 2: el usuario confirmó en la vista previa; recién aquí se registran los estudiantes.
  // La cédula ya existente en base de datos (duplicado real, no solo dentro del archivo) se
  // descubre aquí — no antes — porque esta página pública no puede leer la colección de
  // estudiantes para comparar de antemano (ver firestore.rules).
  const handleConfirmImport = async () => {
    if (!formacion) return;
    setConfirmingImport(true);
    const errors: string[] = [];
    let imported = 0;

    try {
      for (const row of previewRows) {
        if (row.status !== 'ok') continue;
        try {
          await registrarUno(row);
          imported++;
        } catch (err) {
          console.error(`Error al registrar la fila ${row.rowNum}:`, err);
          const { mensaje } = await errorRegistroPublico(err, formacion.id);
          errors.push(`Fila ${row.rowNum}: ${mensaje} (${row.nombre || row.cedula})`);
        }
      }

      if (imported > 0) {
        toast.success('Registro masivo completado', {
          description: `${imported} estudiante${imported !== 1 ? 's' : ''} registrados exitosamente.`,
        });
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

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 text-center">
        <p className="text-sm text-muted-foreground">Cargando…</p>
      </div>
    );
  }

  if (!formacion) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 text-center">
        <p className="text-sm text-muted-foreground">Este enlace de registro no es válido o la formación ya no está disponible.</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-linear-to-br from-surface-accent via-background to-muted px-4 py-12">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
      </div>

      <div className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-2xl items-center justify-center">
        <Card className="w-full border-border/60 shadow-lg bg-card/95 backdrop-blur-xs">
          <CardContent className="p-6 md:p-8">
            {registered ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <h1 className="text-lg font-bold text-foreground">¡Registro exitoso!</h1>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Quedaste registrado en "{formacion.nombre}". Pronto recibirás más información.
                </p>
                <Button type="button" variant="outline" className="mt-2" onClick={handleRegistrarOtro}>
                  Registrar a otro asistente
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                      <UserRound className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h1 className="text-base font-bold text-foreground">Registro del asistente</h1>
                      <p className="mt-0.5 text-xs text-muted-foreground">Ingresa la información requerida para registrarse en la formación.</p>
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <Users className="h-3 w-3" />
                        {cuposDisponibles} cupos
                      </span>
                    </div>
                  </div>

                  <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca h-10 w-auto shrink-0 sm:h-12" />
                </div>

                <div className="mt-6 border-t border-border pt-5">
                  <SectionHeading>
                    Información personal <span className="font-normal text-muted-foreground">(Obligatorio)</span>
                  </SectionHeading>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldInput
                      icon={UserRound}
                      placeholder="Nombre completo"
                      required
                      value={form.nombre}
                      onChange={setField('nombre')}
                      error={errors.nombre}
                    />
                    <FieldInput
                      icon={IdCard}
                      placeholder="Documento de identidad"
                      required
                      value={form.documento}
                      onChange={setField('documento')}
                      error={errors.documento}
                    />
                    <FieldInput
                      icon={Phone}
                      placeholder="Teléfono"
                      required
                      value={form.telefono}
                      onChange={setField('telefono')}
                      error={errors.telefono}
                    />
                    <FieldInput
                      icon={Mail}
                      placeholder="Email"
                      required
                      type="email"
                      value={form.email}
                      onChange={setField('email')}
                      error={errors.email}
                    />
                  </div>
                </div>

                <div className="mt-5 border-t border-border pt-5">
                  <SectionHeading>
                    Información Profesional <span className="font-normal text-muted-foreground">(Opcional)</span>
                  </SectionHeading>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldInput icon={Briefcase} placeholder="Cargo" value={form.cargo} onChange={setField('cargo')} />

                    <Select value={form.rol} onValueChange={(v) => setField('rol')(v)}>
                      <SelectTrigger className="h-11 gap-2 [&>svg]:text-muted-foreground">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <SelectValue placeholder="Rol" />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES_ASISTENTE.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <div className="sm:col-span-1">
                      <FieldInput
                        icon={Building2}
                        placeholder="Sub-compañía"
                        value={form.subCompania}
                        onChange={setField('subCompania')}
                      />
                    </div>
                  </div>
                </div>

                {errors.general && (
                  <p className="mt-4 flex items-center gap-1.5 text-xs text-destructive">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.general}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={handleFileSelected}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1.5"
                    disabled={parsingFile || cuposDisponibles <= 0}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {parsingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    Registro masivo
                  </Button>
                  <Button type="submit" disabled={submitting || cuposDisponibles <= 0} className="bg-emerald-700 hover:bg-emerald-800 text-white">
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Registrar asistente
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <RegistroMasivoPreviewDialog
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
    </div>
  );
}
