import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Download, Plus, User, Mail, Phone, Building2, GraduationCap } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { ColumnConfig } from '@/types';
import { Estudiante, ESTADO_ESTUDIANTE_STYLES } from '../data/estudiantesData';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { useEstudiantesConEstado, deleteEstudiante } from '../data/estudiantesStore';
import { useFormacionesConEstado } from '../data/formacionesStore';
import { useTrainerScope, filterEstudiantesByScope } from '../data/trainerScope';
import { CertificatePreviewDialog } from '../components/certificados/CertificatePreviewDialog';
import { SeleccionarEstudianteCertificadoDialog } from '../components/certificados/SeleccionarEstudianteCertificadoDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';

const ESTADOS_FILTRO = ['En formación', 'Inscrito', 'Formado', 'Sin iniciar', 'Retirado'];
const PLANES_FILTRO = ['Odyssey', 'Booster'];

export default function EstudiantesPage() {
  const navigate = useNavigate();
  const { datos: estudiantes, cargando: cargandoEstudiantes } = useEstudiantesConEstado();
  const { datos: formaciones, cargando: cargandoFormaciones } = useFormacionesConEstado();
  const scope = useTrainerScope();
  const cargando = cargandoEstudiantes || cargandoFormaciones;
  const vista = usePreferenciasTabla('ia-academy:tabla:estudiantes');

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
        return <EtiquetaEstado estilo={style.badge}>{value}</EtiquetaEstado>;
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
          <FiltrosDesplegable
            activos={(searchTerm.trim() ? 1 : 0) + (estadoFilter !== 'all' ? 1 : 0) + (planFilter !== 'all' ? 1 : 0) + (formacionFilter !== 'all' ? 1 : 0)}
            onLimpiar={resetFilters}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={searchTerm} onChange={setSearchTerm} placeholder="Nombre, cédula, correo o empresa…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado">
              <SelectorFiltro
                valor={estadoFilter}
                onChange={setEstadoFilter}
                valorTodos="all"
                todos="Todos los estados"
                etiqueta="Filtrar por estado"
                opciones={ESTADOS_FILTRO.map((e) => ({ value: e, label: e }))}
                ancho="w-full"
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Plan">
              <SelectorFiltro
                valor={planFilter}
                onChange={setPlanFilter}
                valorTodos="all"
                todos="Todos los planes"
                etiqueta="Filtrar por plan"
                opciones={PLANES_FILTRO.map((p) => ({ value: p, label: p }))}
                ancho="w-full"
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Formación">
              <SelectorFiltro
                valor={formacionFilter}
                onChange={setFormacionFilter}
                valorTodos="all"
                todos="Todas las formaciones"
                etiqueta="Filtrar por formación"
                opciones={formaciones.map((f) => ({ value: f.nombre, label: f.nombre }))}
                ancho="w-full"
              />
            </CampoFiltro>
          </FiltrosDesplegable>

          <div className="flex flex-wrap items-center gap-2">
            <MenuVistaTabla columnas={columns} preferencias={vista} />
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
        {cargando ? (
          <EsqueletoTabla filas={10} columnas={6} />
        ) : (
          <div className="h-full animate-in fade-in-0 duration-500">
            <ExcelTable
              data={filteredEstudiantes}
              columns={columns}
              vista={vista}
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
        )}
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
