import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { addFormacion } from '../data/formacionesStore';
import { FormacionForm, type FormacionFormData } from '../components/formaciones/FormacionForm';

export default function NuevaFormacionPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancel = () => navigate('/ia-academy/formaciones');

  const handleSubmit = async (
    formData: FormacionFormData,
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
      navigate('/ia-academy/formaciones');
    } catch (err: unknown) {
      console.error('Error al registrar formación:', err);
      toast.error('Error al registrar la formación', {
        description: (err instanceof Error && err.message) || 'Ocurrió un error inesperado al guardar.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <FormacionForm
        mode="create"
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />
    </div>
  );
}

