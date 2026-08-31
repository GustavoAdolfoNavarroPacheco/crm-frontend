import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { addFormacion } from '../data/formacionesStore';
import { FormacionForm } from '../components/formaciones/FormacionForm';

export default function NuevaFormacionPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancel = () => navigate('/formaciones');

  const handleSubmit = async (
    formData: any,
    file?: File | null,
  ) => {
    try {
      setIsSubmitting(true);
      await addFormacion(
        {
          ...formData,
          fechaInicio: null,
          fechaFin: null,
          horasRealizadas: 0,
          sesionesRealizadas: 0,
          personasActuales: 0,
        },
        file,
      );

      toast.success('Formación registrada', {
        description: `"${formData.nombre}" quedó registrada exitosamente.`,
      });
      navigate('/formaciones');
    } catch (err: any) {
      console.error('Error al registrar formación:', err);
      toast.error('Error al registrar la formación', {
        description: err?.message || 'Ocurrió un error inesperado al guardar.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="w-full max-w-2xl">
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Volver a Formaciones"
          title="Volver a Formaciones"
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      <FormacionForm
        mode="create"
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />
    </div>
  );
}

