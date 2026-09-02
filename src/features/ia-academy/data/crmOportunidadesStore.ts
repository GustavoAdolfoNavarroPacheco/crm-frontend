import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import {
  OportunidadCrm,
  ContactoCrm,
  EtapaOportunidad,
  generarChecklistInicial,
} from './crmOportunidadesData';
import { addFormacion } from './formacionesStore';

const COLLECTION_OPORTUNIDADES = 'ia_academy_oportunidades';
const COLLECTION_CONTACTOS = 'ia_academy_contactos';

function csvSafe(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (str.startsWith('=') || str.startsWith('+') || str.startsWith('-') || str.startsWith('@')) {
    str = "'" + str;
  }
  return str;
}

export function useOportunidadesCrm(): OportunidadCrm[] {
  const [oportunidades, setOportunidades] = useState<OportunidadCrm[]>([]);

  useEffect(() => {
    return subscribeToCollection<OportunidadCrm>(COLLECTION_OPORTUNIDADES, setOportunidades, 'createdAt');
  }, []);

  return oportunidades;
}

export function useContactosCrm(): ContactoCrm[] {
  const [contactos, setContactos] = useState<ContactoCrm[]>([]);

  useEffect(() => {
    return subscribeToCollection<ContactoCrm>(COLLECTION_CONTACTOS, setContactos, 'createdAt');
  }, []);

  return contactos;
}

export async function crearOportunidad(
  data: Omit<OportunidadCrm, 'id' | 'checklist' | 'bitacora' | 'createdAt'>,
): Promise<string> {
  // Misma regla que cambiarEtapaOportunidad: si se crea directamente en Ganada/Perdida,
  // la probabilidad y la fecha de cierre real deben quedar consistentes con la etapa.
  const probabilidad =
    data.etapa === 'Ganada' ? 'Ganada' : data.etapa === 'Perdida' ? 'Perdida' : data.probabilidad;
  const fechaCierreReal =
    data.etapa === 'Ganada' || data.etapa === 'Perdida' ? new Date().toISOString() : data.fechaCierreReal;

  const nueva: Omit<OportunidadCrm, 'id'> = {
    ...data,
    probabilidad,
    fechaCierreReal,
    checklist: generarChecklistInicial(),
    bitacora: [
      {
        id: `nota_${Date.now()}`,
        fecha: new Date().toISOString(),
        usuario: 'Sistema CRM',
        comentario: 'Oportunidad creada en el pipeline.',
      },
    ],
    createdAt: new Date().toISOString(),
  };

  // addItem() devuelve el DocumentReference completo (addDoc de Firestore), no el id como
  // string — hay que extraerlo explícitamente.
  const ref = await addItem(COLLECTION_OPORTUNIDADES, nueva);
  return ref.id;
}

export async function actualizarOportunidad(id: string, updates: Partial<OportunidadCrm>): Promise<void> {
  await updateItem(COLLECTION_OPORTUNIDADES, id, {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function cambiarEtapaOportunidad(
  id: string,
  nuevaEtapa: EtapaOportunidad,
  motivoPerdida?: string,
): Promise<void> {
  const updates: Partial<OportunidadCrm> = {
    etapa: nuevaEtapa,
    updatedAt: new Date().toISOString(),
  };

  if (nuevaEtapa === 'Ganada') {
    updates.probabilidad = 'Ganada';
    updates.fechaCierreReal = new Date().toISOString();
  } else if (nuevaEtapa === 'Perdida') {
    updates.probabilidad = 'Perdida';
    updates.fechaCierreReal = new Date().toISOString();
    if (motivoPerdida) updates.motivoPerdida = motivoPerdida;
  }

  await updateItem(COLLECTION_OPORTUNIDADES, id, updates);
}

export async function toggleChecklistItem(
  oportunidad: OportunidadCrm,
  itemId: string,
): Promise<void> {
  const updatedChecklist = oportunidad.checklist.map((item) => {
    if (item.id === itemId) {
      const nowCompletada = !item.completada;
      return {
        ...item,
        completada: nowCompletada,
        fechaCompletada: nowCompletada ? new Date().toISOString() : undefined,
      };
    }
    return item;
  });

  await updateItem(COLLECTION_OPORTUNIDADES, oportunidad.id, {
    checklist: updatedChecklist,
    updatedAt: new Date().toISOString(),
  });
}

export async function agregarNotaBitacora(
  oportunidad: OportunidadCrm,
  comentario: string,
  usuario = 'Comercial',
): Promise<void> {
  const nuevaNota = {
    id: `nota_${Date.now()}`,
    fecha: new Date().toISOString(),
    usuario,
    comentario,
  };

  const updatedBitacora = [nuevaNota, ...(oportunidad.bitacora || [])];

  await updateItem(COLLECTION_OPORTUNIDADES, oportunidad.id, {
    bitacora: updatedBitacora,
    updatedAt: new Date().toISOString(),
  });
}

export async function eliminarOportunidad(id: string): Promise<void> {
  await deleteItem(COLLECTION_OPORTUNIDADES, id);
}

/**
 * Convierte una oportunidad ganada en una formación activa en el catálogo
 */
export async function convertirOportunidadEnFormacion(
  oportunidad: OportunidadCrm,
  trainerAsignado = 'Jorge Cristancho',
): Promise<string> {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  const formacionId = await addFormacion({
    nombre: oportunidad.nombre,
    trainer: trainerAsignado,
    empresa: oportunidad.empresa,
    estado: 'Planificada',
    tipoOrganizacion: 'Empresa',
    horasTotales: oportunidad.horasEstimadas || 20,
    dinero: oportunidad.valorEstimado,
    plan: oportunidad.plan || 'Personalizado',
    fechaInicio: `${dd}/${mm}/${yyyy}`,
  });

  await updateItem(COLLECTION_OPORTUNIDADES, oportunidad.id, {
    convertidaAFormacion: true,
    formacionIdCreada: formacionId,
    etapa: 'Ganada',
    probabilidad: 'Ganada',
    fechaCierreReal: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return formacionId;
}

// Contactos CRM
export async function crearContacto(data: Omit<ContactoCrm, 'id' | 'createdAt'>): Promise<string> {
  const nuevo = {
    ...data,
    createdAt: new Date().toISOString(),
  };
  // Mismo problema que crearOportunidad(): addItem() devuelve el DocumentReference, no el id.
  const ref = await addItem(COLLECTION_CONTACTOS, nuevo);
  return ref.id;
}

export async function actualizarContacto(id: string, updates: Partial<ContactoCrm>): Promise<void> {
  await updateItem(COLLECTION_CONTACTOS, id, updates);
}

export async function eliminarContacto(id: string): Promise<void> {
  await deleteItem(COLLECTION_CONTACTOS, id);
}

// Exportación CSV
export function exportarOportunidadesCSV(oportunidades: OportunidadCrm[]) {
  const headers = [
    'Oportunidad',
    'Empresa',
    'Contacto',
    'Correo',
    'Teléfono',
    'Valor (COP)',
    'Etapa',
    'Probabilidad',
    'Plan',
    'Horas',
    'Participantes',
    'Fecha Cierre Estimada',
    'Motivo Pérdida',
  ];

  const rows = oportunidades.map((op) => [
    csvSafe(op.nombre),
    csvSafe(op.empresa),
    csvSafe(op.contactoNombre),
    csvSafe(op.contactoEmail),
    csvSafe(op.contactoTelefono || ''),
    csvSafe(op.valorEstimado),
    csvSafe(op.etapa),
    csvSafe(op.probabilidad),
    csvSafe(op.plan),
    csvSafe(op.horasEstimadas),
    csvSafe(op.personasCount),
    csvSafe(op.fechaEstimadaCierre),
    csvSafe(op.motivoPerdida || ''),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `oportunidades_crm_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
