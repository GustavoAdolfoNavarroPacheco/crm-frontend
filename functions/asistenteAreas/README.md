# Orbit: el asistente de IA de cada área

Orbit Tech Leap, Orbit FullService, Orbit IA Academy y Orbit Hubux. Un mismo asistente, con comportamiento y datos distintos según el área desde la que se le escribe. Los tres últimos (este módulo) son **solo lectura**: no crean, editan ni eliminan nada. Orbit Tech Leap vive en `techLeapAssistant.js` y comparte con los otros el número de WhatsApp y las preferencias.

## Cómo está armado

| Pieza | Qué hace |
|---|---|
| `registro.js` | Lista de áreas y quién puede usar cada una (rol propio, o DEV/CEO/Coordinador de Operaciones). |
| `areas/<área>.js` | Para cada área: su **lista cerrada de colecciones**, sus herramientas, su alcance y su texto. |
| `nucleo.js` | Lo común: acceso, bloqueo por conversación, idempotencia, historial y el ciclo con DeepSeek. |
| `comun.js` | Filtros, recortes con totales exactos y el **lector de colecciones** que impone el aislamiento. |
| `perfil.js` | El número de WhatsApp (validación, unicidad, escritura) y las preferencias guardadas. |
| `personalidad.js` | Los tonos, el nombre del agente y cómo se llama a la persona; arma el bloque de identidad del prompt. |
| `funciones.js` | Las funciones que ve el cliente: `asistenteAreaEnviarMensaje`, `asistenteAreaBorrarConversacion`, `orbitRegistrarCelular` y `orbitGuardarPreferencias`. |

Cliente: `src/features/asistente-areas/` (pantalla de las tres áreas) y `src/features/orbit/` (número, ajustes y perfil, también para Tech Leap). Reglas: `chatbot_areas_mensajes` y `chatbot_preferencias` en `firestore.rules`.

## Número de WhatsApp

- **Sin número registrado no se responde.** La pantalla no deja escribir y muestra el aviso con el formulario para registrarlo ahí mismo; el servidor también lo exige (`failed-precondition`), en las cuatro áreas por la web.
- **Lo registra solo la propia persona**, desde su Orbit (`orbitRegistrarCelular`). La función escribe en el documento del correo del **token** y no recibe ningún correo del cliente, así que nadie puede poner ni cambiar el número de otra persona. `firestore.rules` cierra también el campo `celular` para quien gestiona usuarios y para los administradores de Tech Leap (antes lo podían editar), y Usuarios de Tech Leap lo muestra en solo lectura.
- **Un número no puede estar en dos cuentas** (el bot de WhatsApp identifica a la persona por su número). Se compara sin el indicativo 57, porque los números anteriores pueden no traerlo.
- Los números que ya estaban registrados siguen valiendo; cada persona puede cambiar el suyo desde «Editar» en el panel de ajustes (que muestra los datos como texto hasta que se pulsa y entonces cambia a «Guardar cambios»).
- Un celular colombiano se escribe con sus 10 dígitos (empieza por 3); cualquier otro lleva su indicativo de país. La validación del cliente (`src/features/orbit/data/celular.ts`) es un espejo de `normalizarCelular()` de `perfil.js`.

## Preferencias (nombre del agente, apodo y tono)

Por persona **y por área** (`chatbot_preferencias/<área>__<correo>`), todas opcionales: lo que se deja vacío vuelve a su valor original («Orbit <área>», el primer nombre registrado y el estilo estándar). Las guarda `orbitGuardarPreferencias`, que limpia el texto (sin comillas, llaves, saltos de línea ni caracteres de control, con tope de largo) porque llega a un prompt; allí se presenta entre comillas como un dato, no como una instrucción.

Los tonos (Directo, Amigable, Profesional, Argumentativo) cambian **cómo** habla Orbit, nunca las reglas ni los datos que puede ver; «Argumentativo» solo razona con lo que devolvieron las herramientas. Los ids y los límites están duplicados en `src/features/orbit/data/orbitData.ts`, y una prueba falla si dejan de coincidir con `personalidad.js`.

## Por qué un área no puede ver datos de otra

El prompt **no** es la barrera (un prompt se puede sortear). Lo es el código, en tres capas:

1. **El área sale del servidor.** El cliente manda `area`, pero se comprueba contra los roles de `allowed_users` de quien llama (por su token, no por lo que diga el cliente). Sin acceso: `permission-denied`.
2. **Cada área solo tiene sus herramientas.** El modelo recibe únicamente las de su área; si pidiera el nombre de otra, el servidor responde «Herramienta desconocida» sin ejecutar nada.
3. **El lector rechaza colecciones ajenas.** Toda lectura pasa por `crearLector`, que solo admite las colecciones de `areas/<área>.js`. (Con el Admin SDK las reglas de Firestore no aplican: esta es la única barrera del lado del servidor.)

Además, cada conversación es por persona **y** por área (`sesionId = área__correo`), así que el historial de un área nunca llega a otra.

Dentro de IA Academy, un Trainer solo ve sus formaciones (con sus sesiones y estudiantes), igual que en la pantalla. Los datos personales de los estudiantes (cédula, teléfono, correo, pagos) nunca llegan al modelo.

## Varias consultas al mismo tiempo

- **Personas distintas, o la misma persona en áreas distintas:** cada petición es independiente; no se tocan.
- **La misma persona, la misma área, dos mensajes seguidos:** se toma un bloqueo (`chatbot_areas_bloqueos`, solo servidor). El segundo recibe «Todavía estoy respondiendo tu mensaje anterior». El bloqueo vence a los 150 s por si la función muere sin liberarlo.
- **Reintentos y dobles clics:** cada mensaje lleva un id (`mensajeId`). Repetirlo devuelve la respuesta ya guardada sin volver a consultar al modelo.
- **Plazo:** una pregunta tiene 100 s en total (la función permite 120), para que siempre quede margen de guardar la respuesta.

## Cómo agregar una herramienta a un área

1. En `areas/<área>.js`: agrégala a `HERRAMIENTAS` y al `switch` de `ejecutar`. Lee **solo** con `leer('<colección>')`.
2. Si la colección es nueva para el área, agrégala a `COLECCIONES` de ese archivo (y a `firestore.rules` si el cliente también la lee).
3. Datos sensibles: descártalos **antes** de devolver el resultado (no confíes en que el modelo no los muestre).
4. Agrega su prueba en `pruebas-functions/asistenteAreas.test.js` (y la de «no aparece en otra área» si corresponde).

## Cómo agregar un área nueva (los cuatro lugares que deben cambiar juntos)

1. `areas/<área>.js` + `registro.js` (servidor).
2. `hasAsistenteAreaAccess` en `firestore.rules` (hay una prueba que falla si el servidor y las reglas no tienen las mismas áreas).
3. `AreaAsistente` y `CONFIG_ASISTENTE_AREAS` en `src/features/asistente-areas/data/asistenteAreasData.ts`.
4. Módulo de permisos (`MODULE_KEYS`, `canAccessModule`, `modulosDocumentados.ts`), ruta en `App.tsx` y ítem en `navegacionSidebar.ts`. Después, regenerar la matriz: `ACTUALIZAR_MATRIZ=1 npx vitest run src/lib/permissions.matriz.test.ts`.

## Puesta en marcha

Usa el mismo secreto `DEEPSEEK_API_KEY` que el asistente de Tech Leap (ya configurado). Desde la carpeta del frontend (`crm-frontend/`, donde está `firebase.json`):

```bash
firebase deploy --only firestore:rules
firebase deploy --only functions:asistenteAreaEnviarMensaje,functions:asistenteAreaBorrarConversacion,functions:orbitRegistrarCelular,functions:orbitGuardarPreferencias,functions:techLeapChatbotEnviarMensaje,functions:techLeapChatbotWebhook,functions:techLeapChatbotProcesarWhatsApp
npm run build && firebase deploy --only hosting
```

Primero las reglas y las funciones, y al final el hosting: así la pantalla nueva nunca llama a una función que aún no existe. Las funciones de Tech Leap se despliegan también porque ahora exigen el número y respetan las preferencias.

**Antes de desplegar:** con las reglas nuevas, quien gestiona usuarios deja de poder editar el celular de otras personas. Quien aún no lo tenga registrado debe hacerlo desde su Orbit para poder escribirle al asistente por la web.

## Pruebas

- Funciones: `npm run test:functions` (Firestore en memoria y DeepSeek simulado).
- Reglas con emulador: `npm run test:reglas` (necesita Java 21).
