import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Sparkles,
  UserRound,
  IdCard,
  Phone,
  Mail,
  Briefcase,
  Users,
  Building2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormaciones } from '../data/formacionesStore';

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

type FormErrors = Partial<Record<'nombre' | 'documento' | 'telefono' | 'email', string>>;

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
      <div
        className={cn(
          'flex h-11 items-center gap-2 rounded-lg border bg-[#0f1420] px-3 transition-colors',
          error ? 'border-red-500/60' : 'border-slate-700/70 focus-within:border-blue-500/70',
        )}
      >
        <Icon className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={required ? `${placeholder} *` : placeholder}
          className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
      </div>
      {error && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-red-400">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-slate-100">{children}</p>;
}

export default function RegistroAsistentePage() {
  const { id } = useParams<{ id: string }>();
  const formaciones = useFormaciones();
  const formacion = useMemo(() => formaciones.find((f) => f.id === id), [formaciones, id]);

  const [form, setForm] = useState<RegistroForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});

  const setField = (key: keyof RegistroForm) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const cuposDisponibles = formacion ? Math.max(0, formacion.personasCapacidad - formacion.personasActuales) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: FormErrors = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'El nombre completo es obligatorio.';
    if (!form.documento.trim()) nextErrors.documento = 'El documento de identidad es obligatorio.';
    if (!form.telefono.trim()) nextErrors.telefono = 'El teléfono es obligatorio.';
    if (!form.email.trim()) nextErrors.email = 'El email es obligatorio.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Ingresa un email válido.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    toast.info('Próximamente', { description: 'El registro de asistentes estará disponible pronto.' });
  };

  if (!formacion) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#05070b] px-4 text-center">
        <p className="text-sm text-slate-400">Este enlace de registro no es válido o la formación ya no está disponible.</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-[#05070b] px-4 py-12">
      <Sparkles className="absolute right-5 top-5 h-4 w-4 text-slate-700" aria-hidden="true" />

      <div className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-2xl items-center justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-2xl border border-blue-500/30 bg-[#0b0f19] p-6 shadow-[0_0_60px_-15px_rgba(37,99,235,0.45)] md:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400">
                <UserRound className="h-4.5 w-4.5" />
              </span>
              <div>
                <h1 className="text-base font-bold text-slate-50">Registro del asistente</h1>
                <p className="mt-0.5 text-xs text-slate-400">Ingresa la información requerida para registrarse en la formación.</p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <Users className="h-3 w-3" />
                  {cuposDisponibles} cupos
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-blue-400/50 text-blue-400">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="leading-none">
                <p className="text-sm font-bold text-blue-400">
                  campuslands<span className="text-blue-300">IA</span>
                </p>
                <p className="text-[9px] font-semibold tracking-[0.2em] text-blue-500/80">ACADEMY</p>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-800 pt-5">
            <SectionHeading>
              Información personal <span className="font-normal text-slate-500">(Obligatorio)</span>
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

          <div className="mt-5 border-t border-slate-800 pt-5">
            <SectionHeading>
              Información Profesional <span className="font-normal text-slate-500">(Opcional)</span>
            </SectionHeading>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldInput icon={Briefcase} placeholder="Cargo" value={form.cargo} onChange={setField('cargo')} />

              <Select value={form.rol} onValueChange={(v) => setField('rol')(v)}>
                <SelectTrigger className="h-11 gap-2 rounded-lg border border-slate-700/70 bg-[#0f1420] px-3 text-sm text-slate-100 [&>svg]:text-slate-500 hover:border-slate-600 focus:ring-0 focus:ring-offset-0 focus:border-blue-500/70 data-[placeholder]:text-slate-500">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
                    <SelectValue placeholder="Rol" />
                  </div>
                </SelectTrigger>
                <SelectContent className="border-slate-700/70 bg-[#0f1420] text-slate-100">
                  {ROLES_ASISTENTE.map((r) => (
                    <SelectItem
                      key={r}
                      value={r}
                      className="text-slate-100 focus:bg-blue-500/15 focus:text-slate-50 data-[state=checked]:text-blue-300"
                    >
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

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
            <button
              type="button"
              onClick={() => toast.info('Próximamente', { description: 'El registro masivo estará disponible pronto.' })}
              className="rounded-lg border border-blue-500/50 px-4 py-2 text-sm font-semibold text-blue-400 transition-colors hover:bg-blue-500/10"
            >
              Registro masivo
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600"
            >
              Registrar asistente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
