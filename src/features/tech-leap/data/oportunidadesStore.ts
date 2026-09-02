import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { registrarEventoHistorial } from './historialStore';
import {
  OportunidadTechLeap,
  EtapaOportunidadTechLeap,
  generarChecklistInicialTechLeap,
} from './oportunidadesData';

const COLLECTION = 'tech_leap_oportunidades';

function csvSafe(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (str.startsWith('=') || str.startsWith('+') || str.startsWith('-') || str.startsWith('@')) {
    str = "'" + str;
  }
  return str;
}

export function useOportunidadesTechLeap(): OportunidadTechLeap[] {
  const [oportunidades, setOportunidades] = useState<OportunidadTechLeap[]>([]);

  useEffect(() => {
    return subscribeToCollection<OportunidadTechLeap>(COLLECTION, setOportunidades, 'createdAt');
  }, []);

  return oportunidades;
}

export async function crearOportunidadTechLeap(
  data: Omit<OportunidadTechLeap, 'id' | 'checklist' | 'bitacora' | 'createdAt'>,
  responsable: string,
): Promise<string> {
  const fechaCierreReal = data.etapa === 'Ganada' || data.etapa === 'Perdida' ? new Date().toISOString() : data.fechaCierreReal;

  const nueva: Omit<OportunidadTechLeap, 'id'> = {
    ...data,
    fechaCierreReal,
    checklist: generarChecklistInicialTechLeap(),
    bitacora: [
      {
        id: `nota_${Date.now()}`,
        fecha: new Date().toISOString(),
        usuario: 'Sistema',
        comentario: 'Oportunidad creada en el pipeline de Tech Leap.',
      },
    ],
    createdAt: new Date().toISOString(),
  };

  // addItem() devuelve el DocumentReference completo (addDoc de Firestore), no el id como
  // string — hay que extraerlo. (El mismo patrón en crmOportunidadesStore.ts de IA Academy
  // tiene este mismo bug de tipos; no se toca aquí por estar fuera de alcance de este cambio.)
  const ref = await addItem(COLLECTION, nueva);
  await registrarEventoHistorial({
    entidadTipo: 'Oportunidad', entidadId: ref.id, accion: 'Creación', responsable, valorNuevo: data.nombre,
  });
  return ref.id;
}

export async function actualizarOportunidadTechLeap(id: string, updates: Partial<OportunidadTechLeap>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function cambiarEtapaOportunidadTechLeap(
  oportunidad: OportunidadTechLeap,
  nuevaEtapa: EtapaOportunidadTechLeap,
  responsable: string,
  motivoPerdida?: string,
): Promise<void> {
  const updates: Partial<OportunidadTechLeap> = { etapa: nuevaEtapa, updatedAt: new Date().toISOString() };

  if (nuevaEtapa === 'Ganada') {
    updates.fechaCierreReal = new Date().toISOString();
  } else if (nuevaEtapa === 'Perdida') {
    updates.fechaCierreReal = new Date().toISOString();
    if (motivoPerdida) updates.motivoPerdida = motivoPerdida;
  }

  await updateItem(COLLECTION, oportunidad.id, updates);
  await registrarEventoHistorial({
    entidadTipo: 'Oportunidad',
    entidadId: oportunidad.id,
    accion: 'Cambio de etapa',
    campo: 'etapa',
    valorAnterior: oportunidad.etapa,
    valorNuevo: nuevaEtapa,
    responsable,
    motivo: motivoPerdida,
  });
}

export async function toggleChecklistItemTechLeap(oportunidad: OportunidadTechLeap, itemId: string): Promise<void> {
  const updatedChecklist = oportunidad.checklist.map((item) => {
    if (item.id === itemId) {
      const nowCompletada = !item.completada;
      return { ...item, completada: nowCompletada, fechaCompletada: nowCompletada ? new Date().toISOString() : undefined };
    }
    return item;
  });

  await updateItem(COLLECTION, oportunidad.id, { checklist: updatedChecklist, updatedAt: new Date().toISOString() });
}

export async function agregarNotaBitacoraTechLeap(
  oportunidad: OportunidadTechLeap,
  comentario: string,
  usuario = 'Comercial',
): Promise<void> {
  const nuevaNota = { id: `nota_${Date.now()}`, fecha: new Date().toISOString(), usuario, comentario };
  const updatedBitacora = [nuevaNota, ...(oportunidad.bitacora || [])];
  await updateItem(COLLECTION, oportunidad.id, { bitacora: updatedBitacora, updatedAt: new Date().toISOString() });
}

export async function eliminarOportunidadTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}

export function exportarOportunidadesTechLeapCSV(oportunidades: OportunidadTechLeap[]) {
  const headers = [
    'Oportunidad', 'Empresa', 'Contacto', 'Correo', 'Teléfono', 'Modalidad',
    'Valor (COP)', 'Etapa', 'Perfiles estimados', 'Fecha Cierre Estimada', 'Motivo Pérdida',
  ];

  const rows = oportunidades.map((op) => [
    csvSafe(op.nombre),
    csvSafe(op.empresaNombre),
    csvSafe(op.contactoNombre),
    csvSafe(op.contactoEmail),
    csvSafe(op.contactoTelefono || ''),
    csvSafe(op.modalidad),
    csvSafe(op.valorEstimado),
    csvSafe(op.etapa),
    csvSafe(op.cantidadPerfilesEstimada ?? ''),
    csvSafe(op.fechaEstimadaCierre),
    csvSafe(op.motivoPerdida || ''),
  ]);

  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `oportunidades_tech_leap_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
