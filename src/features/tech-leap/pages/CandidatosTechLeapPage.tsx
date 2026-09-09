import { useMemo, useState } from 'react';
import { Plus, Search, Paperclip, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { toast } from 'sonner';
import { ColumnConfig } from '@/types';
import { TEXT_LIMITS } from '@/lib/validation';
import { Candidato } from '../data/candidatosData';
import { useCandidatosTechLeap, eliminarCandidatoTechLeap } from '../data/candidatosStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { CandidatoDialog } from '../components/CandidatoDialog';

export default function CandidatosTechLeapPage() {
  const candidatos = useCandidatosTechLeap();
  const postulaciones = usePostulacionesTechLeap();

  const [busqueda, setBusqueda] = useState('');

  const [crearOpen, setCrearOpen] = useState(false);
  const [candidatoEditar, setCandidatoEditar] = useState<Candidato | null>(null);

  const postulacionesActivasPorCandidato = useMemo(() => {
    const map = new Map<string, number>();
    postulaciones.forEach((p) => {
      if (p.estado === 'Vinculado' || p.estado === 'No seleccionado' || p.estado === 'Retirado') return;
      map.set(p.candidatoId, (map.get(p.candidatoId) || 0) + 1);
    });
    return map;
  }, [postulaciones]);

  const candidatosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (q === '') return candidatos;
    return candidatos.filter(
      (c) => c.nombreCompleto.toLowerCase().includes(q) || c.documento.includes(q) || c.habilidadesTecnicas.toLowerCase().includes(q),
    );
  }, [candidatos, busqueda]);

  const handleEliminarCandidato = async (c: Candidato) => {
    try {
      await eliminarCandidatoTechLeap(c.id, c.hojaVidaUrl);
      toast.success('Candidato eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el candidato', { description: message });
    }
  };

  // Mismas columnas/filas que tenía la tabla nativa de este apartado, con el estilo de
  // ExcelTable (el mismo componente/diseño que usan Empresas y Clientes).
  const columns: ColumnConfig<Candidato>[] = [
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
          <p className="text-[11px] text-muted-foreground">Doc. {row.documento}</p>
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
      key: 'postulacionesActivas',
      header: 'Postulaciones activas',
      headerLabel: 'Postulaciones activas',
      render: (_value, row) => {
        const activas = postulacionesActivasPorCandidato.get(row.id) || 0;
        return (
          <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
            {activas}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col h-full gap-4">
      {/* El título "Candidatos" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          Buscador y acción quedan en una sola fila, mismo patrón que Empresas: buscador a la
          izquierda (blanco, alto por defecto h-10), botón a la derecha. Se quitó el recuadro
          (bg-card/60) que envolvía la fila. */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="relative w-full sm:w-[380px] md:w-[420px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, documento o habilidades"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            maxLength={TEXT_LIMITS.busqueda}
            className="pl-9 bg-card"
          />
        </div>

        <Button type="button" onClick={() => setCrearOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nuevo Candidato
        </Button>
      </div>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={candidatosFiltrados}
          columns={columns}
          onRowClick={(c) => setCandidatoEditar(c)}
          onEdit={(c) => setCandidatoEditar(c)}
          onDelete={handleEliminarCandidato}
          deleteConfirmTitle="Eliminar candidato"
          deleteConfirmDescription={(c) => `¿Estás seguro de eliminar a "${c.nombreCompleto}" del banco de talento? Se eliminarán también todas sus postulaciones y su hoja de vida. Esta acción no se puede deshacer.`}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
        />
      </div>

      <CandidatoDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <CandidatoDialog open={!!candidatoEditar} onOpenChange={(open) => { if (!open) setCandidatoEditar(null); }} candidato={candidatoEditar} />
    </div>
  );
}
