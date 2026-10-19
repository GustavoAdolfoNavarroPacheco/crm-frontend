# ChatBot de Tech Leap — guía de puesta en marcha

Este apartado ya está construido (widget web + webhook de WhatsApp + el "cerebro" que consulta
Firestore). Lo único que falta para que funcione en producción son credenciales externas que
solo tú puedes crear (Meta y DeepSeek) y dos comandos de despliegue.

## 1. Cómo funciona (resumen)

- **Widget web** (`/tech-leap/chatbot` en el CRM): llama a la Cloud Function `techLeapChatbotEnviarMensaje`.
- **WhatsApp**: Meta le pega al webhook `techLeapChatbotWebhook` cada vez que alguien le escribe al número del bot.
- Ambos caminos terminan en el mismo lugar (`functions/techLeapAssistant.js`): arma el historial reciente de esa persona, se lo manda a DeepSeek junto con un set de "herramientas" (funciones que consultan Firestore: buscar oportunidades, vacantes, candidatos, vinculaciones, tareas, empresas, postulaciones y un resumen general), y DeepSeek solo puede responder con lo que esas herramientas le devuelven — nunca con lo que "sepa" de memoria.
- Los valores comerciales (valor estimado de una Oportunidad, valor acordado de una Vinculación) se ocultan ANTES de llegar al modelo si quien pregunta no tiene función Comercial/Líderes (u otras según el caso) — mismo criterio que ya existe en el resto del CRM (`puedeVerValoresComercialesTechLeap`/`puedeVerValoresVinculacionTechLeap`), pero aplicado en el servidor, no solo en la pantalla.
- Los campos de documento, correo, teléfono, observaciones y resultados de evaluación de un candidato no van en los resultados que recibe el modelo, ni siquiera a quien tiene permiso (G-04). Buscar por ellos sí funciona: la búsqueda se hace en el servidor. La ficha completa la ve la persona en el CRM y, en WhatsApp, al elegir un candidato de la lista. Pendiente (G-04, sin resolver): datos de contacto escritos en campos de texto libre (experiencia, habilidades, disponibilidad, títulos de tareas), los conteos por disponibilidad, el historial guardado antes del cambio y la pregunta de la propia persona.
- Quién puede usarlo:
  - Web: cualquiera con rol `tech-leap` o acceso total (DEV/CEO/Coordinador de Operaciones), igual que el resto del área.
  - WhatsApp: solo los números registrados en **Tech Leap > Usuarios**, columna "Celular (WhatsApp)" — cualquier otro número recibe un mensaje de "no autorizado" y no se procesa.

## 2. Crear la App de Meta (una sola vez)

1. Entra a **[developers.facebook.com](https://developers.facebook.com/)** con la cuenta de Facebook/Meta de Campuslands (o la que se vaya a usar para esto) y crea una cuenta de desarrollador si no la tienes.
2. **Mis Apps > Crear App**. Tipo de app: **"Otro"** y luego **"Empresa"**. Ponle un nombre, por ejemplo "CRM Tech Leap".
3. En el panel de la App, busca el producto **WhatsApp** y dale **Configurar**.
4. Meta te da automáticamente:
   - Un **número de prueba** de WhatsApp (sirve para probar sin gastar plata, pero solo le puede escribir a números que agregues a una lista de prueba). Para producción real necesitas verificar tu propio número de WhatsApp Business — Meta te guía paso a paso desde ahí mismo.
   - Un **Phone Number ID** (aparece en esa misma pantalla, "From" del número).
   - Un **token de acceso temporal** (dura 24h — para producción, genera uno **permanente**: **Configuración de la App > Básica**, o crea un "System User" en Meta Business Suite con permiso `whatsapp_business_messaging` y genera su token ahí, que no expira).
5. En **Configuración de la App > Básica**, copia el **App Secret** (botón "Mostrar").
6. Inventa un **Verify Token** — cualquier cadena secreta que tú elijas (ej. una contraseña larga generada al azar). No la pide Meta, la defines tú y la usas en el paso 4 de abajo.

Con esto tienes las 4 credenciales de WhatsApp: **Phone Number ID**, **Access Token**, **App Secret** y tu propio **Verify Token**.

## 3. Crear la API key de DeepSeek

1. Entra a **[platform.deepseek.com](https://platform.deepseek.com/)**, crea una cuenta (o inicia sesión) y carga saldo (la API se paga por uso — bastante económica).
2. **API Keys > Create new API key**. Cópiala — no vuelve a mostrarse completa.

> Nota: pediste "DeepSeek v4", pero ese modelo no existe todavía como API pública (lo último disponible hoy es `deepseek-chat`/`deepseek-reasoner`, familia V3.2). El código ya está listo para usar `deepseek-chat` desde ya, y el día que exista v4 el cambio es de una sola línea en `functions/techLeapAssistant.js` (constante `DEEPSEEK_MODEL`).

## 4. Cargar los 5 secretos en Firebase (nunca en `.env`)

Desde `crm/frontend/functions`, con el Firebase CLI ya logueado (`firebase login`) y el proyecto seleccionado (`firebase use <project-id>`):

```bash
firebase functions:secrets:set DEEPSEEK_API_KEY
firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN
firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
firebase functions:secrets:set WHATSAPP_APP_SECRET
firebase functions:secrets:set WHATSAPP_VERIFY_TOKEN
```

Cada comando pide pegar el valor y lo guarda cifrado en Secret Manager de Google Cloud — nadie (ni yo, ni el resto del equipo) lo ve después de eso, y no queda en ningún archivo del repositorio.

## 5. Desplegar

```bash
cd crm/frontend
firebase deploy --only firestore:rules
firebase deploy --only functions:techLeapChatbotEnviarMensaje,functions:techLeapChatbotWebhook
```

(La primera vez que despliegues funciones con `defineSecret`, la CLI te pregunta si quieres darles acceso a esos secretos — responde que sí.)

## 6. Conectar el webhook en Meta

1. Copia la URL que te da Firebase al desplegar `techLeapChatbotWebhook` (algo como `https://us-central1-<proyecto>.cloudfunctions.net/techLeapChatbotWebhook`).
2. En el panel de WhatsApp de tu App de Meta: **Configuración > Webhooks > Editar**.
3. **URL de devolución de llamada**: pega la URL de la función. **Token de verificación**: el mismo Verify Token que inventaste en el paso 2.6 y guardaste como secreto.
4. Guarda — Meta le pega un GET a la función para confirmar (eso ya está manejado en el código); si el token coincide, queda verificado.
5. **Suscríbete al campo `messages`** (checkbox debajo del webhook) — sin esto, Meta nunca te avisa cuando llega un mensaje nuevo.

## 7. Registrar los celulares del equipo

En el CRM: **Tech Leap > Usuarios**, columna "Celular (WhatsApp)" — cada persona con acceso al área que quieras que pueda escribirle al bot necesita su número ahí (con indicativo de país, sin "+" ni espacios, ej. `573001234567`).

## 8. Probar

- **Web**: entra a `/tech-leap/chatbot` con un usuario que tenga rol `tech-leap` y pregúntale algo.
- **WhatsApp**: desde un celular ya registrado, escríbele al número de prueba (o al productivo) del bot.

## Limitaciones conocidas de esta primera versión

- Una sola conversación continua por persona (no hay "varios chats" como en el ChatBot de FullService) — pensado para preguntas de trabajo del día a día, no para un historial de atención a terceros.
- El bot no puede modificar datos (crear, editar, cambiar estados) — solo consulta y responde. Es información, no un atajo para operar el CRM.
- No hay control de costo/límite de mensajes por persona/día todavía — si esto se vuelve necesario (abuso, factura alta de DeepSeek), es un agregado sencillo sobre `procesarPregunta()` en `functions/index.js`.
- Las imágenes, notas de voz, documentos, etc. que lleguen por WhatsApp se ignoran (solo procesa texto) — Meta las notifica igual, pero el código las descarta explícitamente.
