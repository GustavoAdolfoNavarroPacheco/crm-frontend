// Líderes de área: quién puede agregar personas al «Usuarios» de su área. Los nombran DEV, CEO o Coordinador de Operaciones, y cada área
// tiene como máximo MAX_LIDERES_POR_AREA. El tope va aquí y no en las reglas de Firestore porque las reglas no pueden contar documentos;
// las reglas, en cambio, impiden que el navegador escriba estas marcas por su cuenta (ver `allowed_users` en firestore.rules), así que
// esta es la única puerta y el conteo y la escritura ocurren en una misma transacción.

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { getFirestore } = require('firebase-admin/firestore');
const { MAX_LIDERES_POR_AREA, ROLES_QUE_ASIGNAN_LIDERES, areaUsuariosPorId } = require('./areas');

const normalizarCorreo = (valor) => String(valor || '').trim().toLowerCase();
const rolesDe = (datos) => (datos && Array.isArray(datos.roles) ? datos.roles : []);

/** Marca o desmarca a `email` como líder de `areaId`. Devuelve los líderes del área tras el cambio. Lanza HttpsError si no procede. */
async function asignarLiderArea(db, { quien, email, areaId, esLider }) {
  const area = areaUsuariosPorId(areaId);
  if (!area) throw new HttpsError('invalid-argument', 'El área no es válida.');
  const objetivo = normalizarCorreo(email);
  if (!objetivo) throw new HttpsError('invalid-argument', 'Falta el correo de la persona.');
  if (typeof esLider !== 'boolean') throw new HttpsError('invalid-argument', 'Indica si la persona queda como líder o deja de serlo.');

  return db.runTransaction(async (tx) => {
    const yo = await tx.get(db.collection('allowed_users').doc(quien));
    const rolesQuien = rolesDe(yo.exists ? yo.data() : null);
    if (!rolesQuien.some((r) => ROLES_QUE_ASIGNAN_LIDERES.includes(r))) {
      throw new HttpsError('permission-denied', 'Solo DEV, CEO o Coordinador de Operaciones pueden nombrar líderes de área.');
    }

    const refObjetivo = db.collection('allowed_users').doc(objetivo);
    const fila = await tx.get(refObjetivo);
    if (!fila.exists) throw new HttpsError('not-found', 'Esa persona no tiene acceso al CRM.');
    const datos = fila.data();
    const rolesObjetivo = rolesDe(datos);
    // Un Coordinador de Operaciones «puro» no toca a nadie con rol CEO (mismo criterio que canEditUser en permissions.ts).
    const coordinadorPuro = rolesQuien.includes('coordinador-operaciones') && !rolesQuien.includes('ceo') && !rolesQuien.includes('dev');
    if (coordinadorPuro && rolesObjetivo.includes('ceo')) throw new HttpsError('permission-denied', 'No puedes editar a un usuario con rol CEO.');
    // Para NOMBRAR hace falta el rol del área; para QUITAR no: si a alguien le cambiaron el rol, su marca vieja se puede (y se debe) limpiar.
    if (esLider && !rolesObjetivo.includes(area.rol)) throw new HttpsError('failed-precondition', `Para liderar ${area.nombre} la persona debe tener el rol de esa área.`);

    // Los líderes de hoy: con la marca Y con el rol del área (una marca que quedó de un rol que ya no tiene no es un liderazgo).
    const marcados = await tx.get(db.collection('allowed_users').where(area.marca, '==', true));
    const lideres = marcados.docs.filter((d) => rolesDe(d.data()).includes(area.rol)).map((d) => d.id);
    const yaEs = datos[area.marca] === true;

    if (esLider && !yaEs) {
      if (lideres.length >= MAX_LIDERES_POR_AREA) {
        throw new HttpsError('failed-precondition', `${area.nombre} ya tiene ${MAX_LIDERES_POR_AREA} líderes. Quita a uno antes de nombrar a otro.`);
      }
      tx.update(refObjetivo, { [area.marca]: true });
      return { lideres: [...lideres, objetivo], max: MAX_LIDERES_POR_AREA };
    }
    if (!esLider && yaEs) {
      tx.update(refObjetivo, { [area.marca]: false });
      return { lideres: lideres.filter((id) => id !== objetivo), max: MAX_LIDERES_POR_AREA };
    }
    return { lideres, max: MAX_LIDERES_POR_AREA };
  });
}

const usuariosAsignarLiderArea = onCall({ cors: true }, async (request) => {
  const correo = request.auth && request.auth.token && request.auth.token.email;
  if (!correo) throw new HttpsError('unauthenticated', 'Inicia sesión para continuar.');
  const datos = request.data || {};
  return asignarLiderArea(getFirestore(), { quien: normalizarCorreo(correo), email: datos.email, areaId: datos.area, esLider: datos.esLider });
});

module.exports = { usuariosAsignarLiderArea, asignarLiderArea };
