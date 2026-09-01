import { useState, useMemo } from 'react';
import {
  GraduationCap,
  ChevronRight,
  Download,
  Plus,
  Search,
  SlidersHorizontal,
  User,
  MoreVertical,
  ChevronLeft,
  X,
  Award,
  Phone,
  Mail,
  Building2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Estudiante, ESTADO_ESTUDIANTE_STYLES } from '../data/estudiantesData';
import { useEstudiantes, useEstudiantesMetrics } from '../data/estudiantesStore';
import { useFormaciones } from '../data/formacionesStore';
import { useTrainerScope, filterEstudiantesByScope } from '../data/trainerScope';
import { CrearEstudianteDialog } from '../components/estudiantes/CrearEstudianteDialog';
import { DetalleEstudianteDialog } from '../components/estudiantes/DetalleEstudianteDialog';
import { CertificatePreviewDialog } from '../components/certificados/CertificatePreviewDialog';

const ITEMS_PER_PAGE = 15;

export default function EstudiantesPage() {
  const estudiantes = useEstudiantes();
  const metrics = useEstudiantesMetrics();
  const formaciones = useFormaciones();
  const scope = useTrainerScope();

  // Estados de filtros y búsqueda
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<string>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [formacionFilter, setFormacionFilter] = useState<string>('all');

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);

  // Modales
  const [crearOpen, setCrearOpen] = useState(false);
  const [detalleOpen, setDetalleOpen] = useState(false);
  const [certPreviewOpen, setCertPreviewOpen] = useState(false);
  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState<Estudiante | null>(null);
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

  // Paginación calculada
  const totalPages = Math.max(1, Math.ceil(filteredEstudiantes.length / ITEMS_PER_PAGE));
  const paginatedEstudiantes = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredEstudiantes.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredEstudiantes, currentPage]);

  const resetFilters = () => {
    setSearchTerm('');
    setEstadoFilter('all');
    setPlanFilter('all');
    setFormacionFilter('all');
    setCurrentPage(1);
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

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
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

  const handleOpenDetalle = (estudiante: Estudiante) => {
    setEstudianteSeleccionado(estudiante);
    setDetalleOpen(true);
  };

  return (
    <div className="flex h-full flex-col gap-3.5 overflow-hidden">
      {/* Encabezado Superior con Métricas y Acciones */}
      <header className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          {/* Breadcrumb / Título */}
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <GraduationCap className="h-5 w-5" />
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Estudiantes</h1>
          </div>

          {/* Tarjetas de Métricas Estadísticas */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Total */}
            <div className="flex flex-col items-center justify-center rounded-lg border border-border/80 bg-card/80 px-3.5 py-1 min-w-[70px] shadow-sm">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Total</span>
              <span className="text-sm font-bold text-foreground">{metrics.total}</span>
            </div>

            {/* Formados */}
            <div className="flex flex-col items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 min-w-[75px] shadow-sm">
              <span className="text-[10px] font-semibold text-emerald-400/90 uppercase tracking-wider">Formados</span>
              <span className="text-sm font-bold text-emerald-400">{metrics.formados}</span>
            </div>

            {/* En formación */}
            <div className="flex flex-col items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 min-w-[85px] shadow-sm">
              <span className="text-[10px] font-semibold text-sky-400/90 uppercase tracking-wider">En formación</span>
              <span className="text-sm font-bold text-sky-400">{metrics.enFormacion}</span>
            </div>

            {/* Sin iniciar */}
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/40 px-3.5 py-1 min-w-[75px] shadow-sm">
              <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">Sin iniciar</span>
              <span className="text-sm font-bold text-slate-200">{metrics.sinIniciar}</span>
            </div>
          </div>
        </div>

        {/* Botones de Acción (Exportar y Crear) - Sin notificaciones como fue requerido */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            title="Exportar a CSV"
            aria-label="Exportar a CSV"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setCrearOpen(true)}
            title="Nuevo Estudiante"
            aria-label="Nuevo Estudiante"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 rounded-lg border border-border bg-card/60 p-2 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          {/* Input Buscador */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar estudiante"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-8 pl-8 pr-7 text-xs bg-background/50 border-border/80"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filtro Estado */}
          <Select
            value={estadoFilter}
            onValueChange={(val) => {
              setEstadoFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-[140px] text-xs bg-background/50 border-border/80">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">Estado: Todos</SelectItem>
              <SelectItem value="En formación" className="text-xs">En formación</SelectItem>
              <SelectItem value="Inscrito" className="text-xs">Inscrito</SelectItem>
              <SelectItem value="Formado" className="text-xs">Formado</SelectItem>
              <SelectItem value="Sin iniciar" className="text-xs">Sin iniciar</SelectItem>
              <SelectItem value="Retirado" className="text-xs">Retirado</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro Plan */}
          <Select
            value={planFilter}
            onValueChange={(val) => {
              setPlanFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-[120px] text-xs bg-background/50 border-border/80">
              <SelectValue placeholder="Plan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">Plan: Todos</SelectItem>
              <SelectItem value="Odyssey" className="text-xs">Odyssey</SelectItem>
              <SelectItem value="Booster" className="text-xs">Booster</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro Formación */}
          <Select
            value={formacionFilter}
            onValueChange={(val) => {
              setFormacionFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-[180px] text-xs bg-background/50 border-border/80 truncate">
              <SelectValue placeholder="Formacion" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="all" className="text-xs">Formación: Todas</SelectItem>
              {formaciones.map((f) => (
                <SelectItem key={f.id} value={f.nombre} className="text-xs">
                  {f.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Botón de Restablecer Filtros */}
        <button
          type="button"
          onClick={resetFilters}
          title="Restablecer filtros"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Vista de tarjetas en móvil — la tabla de 12 columnas es usable con scroll horizontal,
          pero incómoda a 375px; esta es la alternativa sin scroll lateral. */}
      <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-border bg-card shadow-sm md:hidden">
        {paginatedEstudiantes.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            No se encontraron estudiantes que coincidan con los filtros aplicados.
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {paginatedEstudiantes.map((est) => {
              const style = ESTADO_ESTUDIANTE_STYLES[est.estado] ?? {
                badge: 'border-border bg-muted text-muted-foreground',
              };

              return (
                <div key={est.id} className="flex flex-col gap-2 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-foreground min-w-0">
                      <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate">{est.nombre}</span>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          aria-label={`Acciones para ${est.nombre}`}
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="text-xs">
                        <DropdownMenuItem onClick={() => handleOpenDetalle(est)}>
                          Ver detalle / Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setCertEstudiante(est);
                            setCertPreviewOpen(true);
                          }}
                        >
                          <Award className="h-3.5 w-3.5 text-primary mr-1.5" />
                          Emitir Certificado (PDF)
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            navigator.clipboard.writeText(est.correo);
                            toast.success('Correo copiado', { description: est.correo });
                          }}
                        >
                          Copiar correo
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
                        style.badge,
                      )}
                    >
                      {est.estado}
                    </span>
                    <span className="text-[11px] font-medium text-foreground">{est.plan}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{est.cedula}</span>
                  </div>

                  <div className="flex flex-col gap-1 text-muted-foreground">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Mail className="h-3 w-3 shrink-0" />
                      <span className="truncate">{est.correo}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3 shrink-0" />
                      <span className="font-mono">{est.telefono}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Building2 className="h-3 w-3 shrink-0" />
                      <span className="truncate">{est.empresa}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                    <span>Inscrito: {est.inscritoDesde}</span>
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="h-3 w-3" />
                      {est.formacionesCount} formación(es)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabla de Estudiantes con scroll acotado — solo desde tablet en adelante */}
      <div className="hidden md:block flex-1 min-h-0 overflow-auto rounded-lg border border-border bg-card shadow-sm">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-muted/90 backdrop-blur">
            <TableRow className="border-b border-border/80">
              <TableHead className="w-[120px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Estado
              </TableHead>
              <TableHead className="min-w-[200px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Usuario
              </TableHead>
              <TableHead className="w-[110px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Cedula
              </TableHead>
              <TableHead className="w-[110px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Telefono
              </TableHead>
              <TableHead className="min-w-[210px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Correo
              </TableHead>
              <TableHead className="w-[120px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Empresa
              </TableHead>
              <TableHead className="min-w-[150px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Sub compania
              </TableHead>
              <TableHead className="w-[110px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Inscrito desde
              </TableHead>
              <TableHead className="w-[125px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Fecha finalizacion
              </TableHead>
              <TableHead className="w-[90px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Plan
              </TableHead>
              <TableHead className="w-[95px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide text-center">
                Formaciones
              </TableHead>
              <TableHead className="w-[70px] text-[11px] font-semibold text-muted-foreground uppercase tracking-wide text-center">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {paginatedEstudiantes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={12} className="py-12 text-center text-xs text-muted-foreground">
                  No se encontraron estudiantes que coincidan con los filtros aplicados.
                </TableCell>
              </TableRow>
            ) : (
              paginatedEstudiantes.map((est) => {
                const style = ESTADO_ESTUDIANTE_STYLES[est.estado] ?? {
                  badge: 'border-border bg-muted text-muted-foreground',
                };

                return (
                  <TableRow
                    key={est.id}
                    className="border-b border-border/40 hover:bg-accent/40 transition-colors text-xs"
                  >
                    {/* Estado */}
                    <TableCell className="py-2.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
                          style.badge
                        )}
                      >
                        {est.estado}
                      </span>
                    </TableCell>

                    {/* Usuario */}
                    <TableCell className="py-2.5">
                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                        <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate" title={est.nombre}>
                          {est.nombre}
                        </span>
                      </div>
                    </TableCell>

                    {/* Cédula */}
                    <TableCell className="py-2.5 text-muted-foreground font-mono text-[11px]">
                      {est.cedula}
                    </TableCell>

                    {/* Teléfono */}
                    <TableCell className="py-2.5 text-muted-foreground font-mono text-[11px]">
                      {est.telefono}
                    </TableCell>

                    {/* Correo */}
                    <TableCell className="py-2.5 text-muted-foreground">
                      <span className="truncate max-w-[200px] block" title={est.correo}>
                        {est.correo}
                      </span>
                    </TableCell>

                    {/* Empresa */}
                    <TableCell className="py-2.5 text-foreground font-medium">
                      {est.empresa}
                    </TableCell>

                    {/* Sub compañía */}
                    <TableCell className="py-2.5 text-muted-foreground">
                      <span className="truncate max-w-[140px] block" title={est.subCompania}>
                        {est.subCompania}
                      </span>
                    </TableCell>

                    {/* Inscrito desde */}
                    <TableCell className="py-2.5 text-muted-foreground whitespace-nowrap">
                      {est.inscritoDesde}
                    </TableCell>

                    {/* Fecha finalización */}
                    <TableCell className="py-2.5 text-muted-foreground whitespace-nowrap">
                      {est.fechaFinalizacion ?? '—'}
                    </TableCell>

                    {/* Plan */}
                    <TableCell className="py-2.5 text-foreground font-medium">
                      {est.plan}
                    </TableCell>

                    {/* Formaciones */}
                    <TableCell className="py-2.5 text-center">
                      <span className="inline-flex items-center justify-center gap-1 text-muted-foreground text-xs">
                        <User className="h-3 w-3" />
                        {est.formacionesCount}
                      </span>
                    </TableCell>

                    {/* Acciones */}
                    <TableCell className="py-2.5 text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            aria-label={`Acciones para ${est.nombre}`}
                          >
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="text-xs">
                          <DropdownMenuItem onClick={() => handleOpenDetalle(est)}>
                            Ver detalle / Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setCertEstudiante(est);
                              setCertPreviewOpen(true);
                            }}
                          >
                            <Award className="h-3.5 w-3.5 text-primary mr-1.5" />
                            Emitir Certificado (PDF)
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              navigator.clipboard.writeText(est.correo);
                              toast.success('Correo copiado', { description: est.correo });
                            }}
                          >
                            Copiar correo
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Paginación Inferior Estilizada */}
      {totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-center gap-1.5 py-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-xs text-muted-foreground transition-colors hover:bg-accent disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Página anterior"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-md text-xs font-semibold transition-colors',
                currentPage === page
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              {page}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-xs text-muted-foreground transition-colors hover:bg-accent disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Página siguiente"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Diálogos */}
      <CrearEstudianteDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <DetalleEstudianteDialog
        estudiante={estudianteSeleccionado}
        open={detalleOpen}
        onOpenChange={setDetalleOpen}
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
