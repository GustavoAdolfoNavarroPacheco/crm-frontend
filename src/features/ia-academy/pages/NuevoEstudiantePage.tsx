import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { EstudianteForm, EstudianteFormData } from '../components/estudiantes/EstudianteForm';
import { addEstudiante } from '../data/estudiantesStore';

export default function NuevoEstudiantePage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancel = () => navigate('/ia-academy/estudiantes');

  const handleSubmit = async (data: EstudianteFormData) => {
    setIsSubmitting(true);
    try {
      await addEstudiante({
        ...data,
        estado: 'En formación',
      });

      toast.success('Estudiante registrado', {
        description: `${data.nombre} ha sido añadido exitosamente.`,
      });
      navigate('/ia-academy/estudiantes');
    } catch {
      toast.error('Error al registrar', { description: 'No se pudo guardar el estudiante.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <EstudianteForm mode="create" isSubmitting={isSubmitting} onSubmit={handleSubmit} onCancel={handleCancel} />
  );
}
