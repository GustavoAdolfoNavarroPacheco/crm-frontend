import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from '@/lib/toast';
import { EstudianteForm, EstudianteFormData } from '../components/estudiantes/EstudianteForm';
import { updateEstudiante, useEstudiantes } from '../data/estudiantesStore';

export default function EditarEstudiantePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const estudiantes = useEstudiantes();
  const estudiante = useMemo(() => estudiantes.find((e) => e.id === id), [estudiantes, id]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancel = () => navigate('/ia-academy/estudiantes');

  const handleSubmit = async (data: EstudianteFormData) => {
    if (!estudiante) return;

    setIsSubmitting(true);
    try {
      await updateEstudiante(estudiante.id, data);

      toast.success('Estudiante actualizado', {
        description: `${data.nombre} fue actualizado exitosamente.`,
      });
      navigate('/ia-academy/estudiantes');
    } catch {
      toast.error('Error al actualizar', { description: 'No se pudo guardar los cambios.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!estudiante) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No se encontró el estudiante solicitado o está cargando...</p>
        <button
          type="button"
          onClick={handleCancel}
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          aria-label="Volver a Estudiantes"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <EstudianteForm
      mode="edit"
      initialData={estudiante}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onCancel={handleCancel}
    />
  );
}
