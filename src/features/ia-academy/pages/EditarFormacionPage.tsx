import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useFormaciones, updateFormacion } from '../data/formacionesStore';
import { FormacionForm } from '../components/formaciones/FormacionForm';

export default function EditarFormacionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const formaciones = useFormaciones();
  const formacion = useMemo(() => formaciones.find((f) => f.id === id), [formaciones, id]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancel = () => {
    if (id) {
      navigate(`/formaciones/${id}`);
    } else {
      navigate('/formaciones');
    }
  };

  const handleSubmit = async (
    formData: any,
    newFile?: File | null,
    removeOldFile?: boolean,
  ) => {
    if (!formacion) return;

    try {
      setIsSubmitting(true);
      await updateFormacion(
        formacion.id,
        {
          ...formData,
        },
        {
          newFile,
          removeOldFile,
          oldPropuestaUrl: formacion.propuestaUrl,
        },
      );

      toast.success('Formación actualizada', {
        description: `"${formData.nombre}" fue actualizada exitosamente.`,
      });
      navigate(`/formaciones/${formacion.id}`);
    } catch (err: any) {
      console.error('Error al actualizar formación:', err);
      toast.error('Error al actualizar formación', {
        description: err?.message || 'Ocurrió un error inesperado al guardar los cambios.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!formacion) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No se encontró la formación solicitada o está cargando...</p>
        <button
          type="button"
          onClick={() => navigate('/formaciones')}
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          aria-label="Volver a Formaciones"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="w-full max-w-2xl">
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Volver al detalle de la formación"
          title="Volver al detalle de la formación"
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      <FormacionForm
        mode="edit"
        initialData={formacion}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />
    </div>
  );
}
