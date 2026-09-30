import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Download, Plus, Search, SlidersHorizontal, User, Mail, Phone, Building2, GraduationCap } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { Estudiante, ESTADO_ESTUDIANTE_STYLES } from '../data/estudiantesData';
import { useEstudiantes, deleteEstudiante } from '../data/estudiantesStore';
import { useFormaciones } from '../data/formacionesStore';
import { useTrainerScope, filterEstudiantesByScope } from '../data/trainerScope';
import { CertificatePreviewDialog } from '../components/certificados/CertificatePreviewDialog';
import { SeleccionarEstudianteCertificadoDialog } from '../components/certificados/SeleccionarEstudianteCertificadoDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

export default function EstudiantesPage() {
  const navigate = useNavigate();
  const estudiantes = useEstudiantes();
  const formaciones = useFormaciones();
  const scope = useTrainerScope();

  // Estados de filtros y búsqueda
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<string>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [formacionFilter, setFormacionFilter] = useState<string>('all');

  // Modales de certificado: primero se elige el estudiante (sin fila de origen, se dispara
  // desde la barra de herramientas), luego se abre la previsualización con ese estudiante.
  const [seleccionarCertOpen, setSeleccionarCertOpen] = useState(false);
  const [certPreviewOpen, setCertPreviewOpen] = useState(false);
  const [certEstudiante, setCertEstudiante] = useState<Estudiante | null>(null);

  const certFormacion = useMemo(() => {
    if (!certEstudiante) return null;
    return (
      formaciones.find((f) =>
        certEstudiante.formacionId ? f.id === certEstudiante.formacionId : f.nombre === certEstudiante.formacionNombre,
      ) || null
    );
  }, [formaciones, certEstudiante]);

  // Lista visible según el alcance de trainer
  const estudiantesVisibles = useMemo(() => {
    return filterEstudiantesByScope(estudiantes, formaciones, scope);
  }, [estudiantes, formaciones, scope]);

  // Lista filtrada
  const filteredEstudiantes = useMemo(() => {
    return estudiantesVisibles.filter((est) => {
      const matchesSearch =
        searchTerm.trim() === '' ||
        est.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        est.cedula.includes(searchTerm) ||
        est.correo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        est.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        est.subCompania.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesEstado = estadoFilter === 'all' || est.estado === estadoFilter;
      const matchesPlan = planFilter === 'all' || est.plan === planFilter;
      const matchesFormacion =
        formacionFilter === 'all' ||
        (est.formacionNombre && est.formacionNombre.toLowerCase().includes(formacionFilter.toLowerCase()));

      return matchesSearch && matchesEstado && matchesPlan && matchesFormacion;
    });
  }, [estudiantesVisibles, searchTerm, estadoFilter, planFilter, formacionFilter]);

  const resetFilters = () => {
    setSearchTerm('');
    setEstadoFilter('all');
    setPlanFilter('all');
    setFormacionFilter('all');
    toast.info('Filtros reiniciados');
  };

  const handleExportCSV = () => {
    if (filteredEstudiantes.length === 0) {
      toast.error('Sin datos', { description: 'No hay estudiantes para exportar con los filtros actuales.' });
      return;
    }

    const headers = [
      'Estado',
      'Usuario',
      'Cédula',
      'Teléfono',
      'Correo',
      'Empresa',
      'Sub Compañía',
      'Inscrito Desde',
      'Fecha Finalización',
      'Plan',
      'Formaciones',
    ];

    const rows = filteredEstudiantes.map((e) => [
      `"${e.estado}"`,
      `"${e.nombre}"`,
      `"${e.cedula}"`,
      `"${e.telefono}"`,
      `"${e.correo}"`,
      `"${e.empresa}"`,
      `"${e.subCompania}"`,
      `"${e.inscritoDesde}"`,
      `"${e.fechaFinalizacion ?? '—'}"`,
      `"${e.plan}"`,
      `"${e.formacionesCount}"`,
    ]);

    const csvContent = '﻿' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `estudiantes_ia_academy_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Listado exportado', {
      description: `Se han exportado ${filteredEstudiantes.length} registros exitosamente.`,
    });
  };

  const handleDelete = async (estudiante: Estudiante) => {
    try {
      await deleteEstudiante(estudiante.id);
      toast.success('Estudiante eliminado', { description: `${estudiante.nombre} fue removido del listado.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo eliminar', { description: message });
    }
  };

  const handleSeleccionarEstudianteCertificado = (estudiante: Estudiante) => {
    setCertEstudiante(estudiante);
    setCertPreviewOpen(true);
  };

  const columns: ColumnConfig<Estudiante>[] = [
    {
      key: 'estado',
      header: 'Estado',
      render: (value: Estudiante['estado']) => {
        const style = ESTADO_ESTUDIANTE_STYLES[value] ?? { badge: 'border-border bg-muted text-muted-foreground' };
        return (
          <span
            className={cn(
              'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
              style.badge,
            )}
          >
            {value}
          </span>
        );
      },
    },
    {
      key: 'nombre',
      header: (
        <span className="flex items-center gap-2">
          <User className="h-3.5 w-3.5 opacity-70" />
          Usuario
        </span>
      ),
      headerLabel: 'Usuario',
    },
    {
      key: 'cedula',
      header: 'Cédula',
    },
    {
      key: 'telefono',
      header: (
        <span className="flex items-center gap-2">
          <Phone className="h-3.5 w-3.5 opacity-70" />
          Teléfono
        </span>
      ),
      headerLabel: 'Teléfono',
    },
    {
      key: 'correo',
      header: (
        <span className="flex items-center gap-2">
          <Mail className="h-3.5 w-3.5 opacity-70" />
          Correo
        </span>
      ),
      headerLabel: 'Correo',
    },
    {
      key: 'empresa',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Empresa
        </span>
      ),
      headerLabel: 'Empresa',
    },
    {
      key: 'subCompania',
      header: 'Sub Compañía',
    },
    {
      key: 'inscritoDesde',
      header: 'Inscrito Desde',
    },
    {
      key: 'fechaFinalizacion',
      header: 'Fecha Finalización',
      render: (value) => value ?? '—',
    },
    {
      key: 'plan',
      header: 'Plan',
    },
    {
      key: 'formacionesCount',
      header: (
        <span className="flex items-center gap-2">
          <GraduationCap className="h-3.5 w-3.5 opacity-70" />
          Formaciones
        </span>
      ),
      headerLabel: 'Formaciones',
      type: 'number',
      // El <span> por defecto de ExcelTable es "block": vertical-align: middle del <td> no
      // tiene efecto sobre contenido de bloque, así que el número quedaba pegado arriba en
      // filas más altas que una línea. flex + items-center sí lo centra verticalmente.
      render: (value) => (
        <div className="flex h-full items-center justify-center gap-1 text-muted-foreground">
          {value}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col h-full gap-3.5 min-w-fit">
      {/* Toolbar unificada en una sola fila, mismo patrón que Empresas: buscador/filtros a la
          izquierda, acciones a la derecha. El título "Estudiantes" ya no se repite aquí: lo
          muestra la barra superior (TopNavbar). */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar estudiante"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-card"
              />
            </div>

            <Select value={estadoFilter} onValueChange={setEstadoFilter}>
              <SelectTrigger className="w-[140px] bg-card">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Estado: Todos</SelectItem>
                <SelectItem value="En formación">En formación</SelectItem>
                <SelectItem value="Inscrito">Inscrito</SelectItem>
                <SelectItem value="Formado">Formado</SelectItem>
                <SelectItem value="Sin iniciar">Sin iniciar</SelectItem>
                <SelectItem value="Retirado">Retirado</SelectItem>
              </SelectContent>
            </Select>

            <Select value={planFilter} onValueChange={setPlanFilter}>
              <SelectTrigger className="w-[140px] bg-card">
                <SelectValue placeholder="Plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Plan: Todos</SelectItem>
                <SelectItem value="Odyssey">Odyssey</SelectItem>
                <SelectItem value="Booster">Booster</SelectItem>
              </SelectContent>
            </Select>

            <Select value={formacionFilter} onValueChange={setFormacionFilter}>
              <SelectTrigger className="w-[180px] bg-card truncate">
                <SelectValue placeholder="Formacion" />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                <SelectItem value="all">Formación: Todas</SelectItem>
                {formaciones.map((f) => (
                  <SelectItem key={f.id} value={f.nombre}>
                    {f.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={resetFilters}
              title="Restablecer filtros"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-input bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSeleccionarCertOpen(true)}
              className="bg-card gap-1.5 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
            >
              <Award className="h-4 w-4" />
              Generar Certificado
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleExportCSV}
              className="bg-card gap-1.5 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>

            <Button type="button" onClick={() => navigate('/ia-academy/estudiantes/nuevo')} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Nuevo Estudiante
            </Button>
          </div>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={filteredEstudiantes}
          columns={columns}
          onEdit={(estudiante) => navigate(`/ia-academy/estudiantes/${estudiante.id}/editar`)}
          onDelete={handleDelete}
          deleteConfirmTitle="Eliminar estudiante"
          deleteConfirmDescription={(estudiante) =>
            `¿Está seguro de eliminar a "${estudiante.nombre}"? Esta acción no se puede deshacer.`
          }
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
          iconOnlyActions
        />
      </div>

      {/* Diálogos de certificado */}
      <SeleccionarEstudianteCertificadoDialog
        open={seleccionarCertOpen}
        onOpenChange={setSeleccionarCertOpen}
        estudiantes={filteredEstudiantes}
        onSelect={handleSeleccionarEstudianteCertificado}
      />
      <CertificatePreviewDialog
        open={certPreviewOpen}
        onOpenChange={setCertPreviewOpen}
        estudiante={certEstudiante}
        formacion={certFormacion}
      />
    </div>
  );
}
