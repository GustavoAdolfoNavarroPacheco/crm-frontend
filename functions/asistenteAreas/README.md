# Orbit: el asistente de IA de Campuslands

Orbit es UN solo asistente, un solo apartado del CRM (`/orbit`) y un solo número de WhatsApp para las cuatro áreas: FullService, IA Academy, Tech Leap y Hubux. Lo que cambia es la información que cada persona puede pedirle: sale de sus roles. Las cuatro áreas consultan sus datos y todas pueden **proponer cambios** (crear, editar o eliminar) que se ejecutan solo si la persona pulsa Confirmar (ver «Poderes de escritura»).

## Cómo está armado

| Pieza | Qué hace |
|---|---|
| `orbit.js` | El asistente general: acceso por correo o por celular, cargo de quien supervisa, saludo y **enrutador** entre áreas. |
| `registro.js` | Las cuatro áreas, su alcance y qué rol da acceso a cada una (o DEV/CEO/Coordinador de Operaciones, que las supervisan todas). |
| `areas/<área>.js` | Para FullService, IA Academy y Hubux: su **lista cerrada de colecciones**, sus herramientas, su alcance y su texto. |
| `nucleo.js` | El motor de consulta y de escritura de esas tres áreas: acceso, prompt, herramientas y el ciclo con DeepSeek. |
| `escrituras/` | Los poderes de escritura de las cuatro áreas: las entidades (`entidades/`), la validación (`validar.js`) y el motor que propone, confirma y ejecuta (`motor.js`). |
| `../techLeapAssistant.js` | El motor de Tech Leap: herramientas, acciones con confirmación, listas de candidatos y formato de WhatsApp. |
| `comun.js` | Filtros, recortes con totales exactos y el **lector de colecciones** que impone el aislamiento. |
| `perfil.js` | El número de WhatsApp (validación, unicidad, escritura) y las preferencias guardadas. |
| `personalidad.js` | Los tonos, el nombre del agente y cómo se llama a la persona; arma el bloque de identidad del prompt. |
| `funciones.js` | `orbitRegistrarCelular` y `orbitGuardarPreferencias`. |
| `../index.js` | La conversación, para web y WhatsApp: `orbitEnviarMensaje`, `orbitBorrarConversacion`, `orbitResolverAccion` y el webhook de WhatsApp. |

Cliente: `src/features/orbit/` (página, conversación, número, ajustes y perfil). Reglas: `tech_leap_chatbot_mensajes` (la conversación; conserva el nombre de cuando Orbit era solo de Tech Leap) y `chatbot_preferencias` en `firestore.rules`.

## Cómo decide qué área consulta

1. **El servidor calcula las áreas de la persona** (`resolverAccesoOrbit` / `resolverAccesoOrbitPorCelular`): salen de los roles de `allowed_users`, nunca de lo que mande el cliente. Una persona con acceso a alguna área entra; sin ninguna, `permission-denied`.
2. **Una sola área** (la mayoría: un rol de área): la pregunta va directo al motor de esa área, igual que antes de que Orbit fuera general.
3. **Varias áreas** (DEV, CEO, Coordinador de Operaciones, o una persona con varios roles): pasa por el **enrutador**. El modelo recibe una herramienta `consultar_<área>` por cada área a la que la persona tiene acceso (y ninguna más), elige cuáles consultar y cada consulta la responde el motor del área. Con una sola área consultada, su respuesta va directa; con varias, el enrutador las compone. Una propuesta de cambio o una lista de candidatos de Tech Leap se entregan tal cual, con sus botones.
4. **Orbit sabe con quién habla**: a DEV, CEO y Coordinador de Operaciones los trata con su cargo («Te atiendo como CEO») y les dice que puede dar información de las 4 áreas actuales; a quien tiene dos áreas, solo las suyas.

## Número de WhatsApp

- **Sin número registrado no se responde por la web.** La pantalla no deja escribir y muestra el registro ahí mismo; el servidor también lo exige (`failed-precondition`).
- **Es de la persona, no de un área**: lo registra ella desde Orbit (`orbitRegistrarCelular`), con el correo del **token**. Nadie puede poner ni cambiar el de otra persona; `firestore.rules` cierra el campo `celular` también para quien gestiona usuarios.
- **Por WhatsApp, el número identifica a la persona en cualquier área.** El webhook busca el número (solo dígitos, exacto) en `allowed_users_privado` y de ahí sale el acceso a las áreas. Un número guardado sin indicativo de país no se acepta por parecido: hay que volver a registrarlo (se guarda con el 57 delante).
- **Un número no puede estar en dos cuentas.** Se compara sin el indicativo 57 al registrar, porque los números anteriores pueden no traerlo.
- Un celular colombiano se escribe con sus 10 dígitos (empieza por 3); cualquier otro lleva su indicativo de país. La validación del cliente (`src/features/orbit/data/celular.ts`) es un espejo de `normalizarCelular()` de `perfil.js`.

## Preferencias (nombre del agente, apodo y tono)

Una por persona (`chatbot_preferencias/orbit__<correo>`), todas opcionales: lo que se deja vacío vuelve a su valor original («Orbit», el primer nombre registrado y el estilo estándar). Las guarda `orbitGuardarPreferencias`, que limpia el texto (sin comillas, llaves, saltos de línea ni caracteres de control, con tope de largo) porque llega a un prompt; allí se presenta entre comillas como un dato, no como una instrucción. Las preferencias guardadas cuando Orbit era una por área (`<área>__<correo>`) ya no se usan: cada persona las elige de nuevo.

Los tonos (Directo, Amigable, Profesional, Argumentativo) cambian **cómo** habla Orbit, nunca las reglas ni los datos que puede ver. Los ids y los límites están duplicados en `src/features/orbit/data/orbitData.ts`, y una prueba falla si dejan de coincidir con `personalidad.js` (también las áreas, su alcance y los cargos).

## Por qué un área no puede ver datos de otra

El prompt **no** es la barrera (un prompt se puede sortear). Lo es el código:

1. **Las áreas salen del servidor**, de los roles de `allowed_users`.
2. **El enrutador solo ofrece las áreas de la persona.** Si el modelo pidiera otra, el servidor responde «Herramienta desconocida» sin consultar nada, y el prompt ni siquiera nombra las áreas que la persona no tiene.
3. **Cada motor solo tiene sus herramientas**, y estas solo leen su lista cerrada de colecciones (`crearLector`). Con el Admin SDK las reglas de Firestore no aplican: esta es la única barrera del lado del servidor.

Dentro de IA Academy, un Trainer solo ve sus formaciones (con sus sesiones y estudiantes), igual que en la pantalla. Los datos personales de los estudiantes (cédula, teléfono, correo) y sus valores y métodos de pago nunca llegan al modelo. El estado de pago (Pagado, Pendiente, Parcial, Vencido) sí, pero solo a quien administra IA Academy: un trainer no puede consultarlo.

## Poderes de escritura: crear, editar y eliminar

Orbit puede **proponer** cambios en las cuatro áreas, pero no escribe por su cuenta. El modelo nunca escribe en Firestore: `ejecutarHerramientaEscritura` (`escrituras/motor.js`) solo prepara una propuesta con botones, y el servidor vuelve a validar todo al confirmar. Al modelo le llega solo el resumen de la propuesta.

Lo que puede tocar cada área (lo que no aparece aquí no se puede hacer desde el chat):

| Área | Crear | Editar | Eliminar |
|---|---|---|---|
| FullService | proyecto, factura, recaudo, empresa | proyecto, factura, recaudo | proyecto, factura, recaudo, empresa, cliente |
| IA Academy | formación, sesión | formación, sesión, estudiante (solo estado, plan, rol, cargo y empresa) | formación, sesión, estudiante |
| Tech Leap | vacante, postulación | oportunidad, vacante, candidato (solo perfil), tarea | oportunidad, vacante, candidato, vinculación, postulación, tarea |
| Hubux | espacio, agendamiento, oportunidad | espacio, agendamiento (estado, cliente, observaciones), oportunidad | espacio, agendamiento, oportunidad |

Tech Leap crea tareas con su acción de siempre (`crear_tarea`), y su eliminación masiva de tareas vencidas no cambia.

**Deliberadamente fuera del chat:**
- **Editar la Empresa y los Clientes** (decisión de producto): esas entidades no declaran `editar`.
- **Crear clientes, candidatos, estudiantes y oportunidades de Tech Leap**: piden datos personales de contacto (documento, correo, teléfono), que no pasan por el modelo.
- **Editar vinculaciones y salarios** de Tech Leap, y **cambiar el valor de una formación** (`dinero`), que solo puede hacer quien administra IA Academy.
- **Pagos de estudiantes**: no se crean ni se editan desde el chat.

### Crear

1. La persona pide crear algo y el modelo llama a `crear_registro` con la entidad y los datos.
2. El servidor valida cada campo según su tipo: una lista (estado, modalidad, etapa…) solo acepta el valor exacto del catálogo, y las fechas, montos, correos, teléfonos y NIT tienen su formato. Rechaza los campos que no existen. Revisa duplicados y reglas de negocio.
3. Orbit muestra la vista previa con los datos en su lugar, y la persona confirma con un botón.
4. Al confirmar, el servidor vuelve a revisar permisos, duplicados y reglas (los datos pudieron cambiar desde la propuesta), escribe y deja registro.

### Editar

1. La persona dice qué registro quiere cambiar. Orbit lo muestra y pide confirmar que es ese. Al confirmar, guarda la selección (vigente 60 minutos) y pregunta qué campo cambiar y a qué valor.
2. La persona dice el campo y el valor. El servidor comprueba que el campo sea editable, que el valor sea válido para su tipo (en una lista, el valor exacto), que no sea el que ya tiene, las reglas de negocio y los duplicados. Si no hay selección vigente, el cambio empieza por el paso 1.
3. Orbit recuerda el cambio completo (campo, valor anterior, valor nuevo y registro). Solo se escribe al pulsar **Confirmar cambio**. Si el valor anterior cambió desde la propuesta, no se escribe y pide de nuevo.

### Eliminar

1. Orbit dice qué se va a borrar. Si otros registros dependen de él, **no lo deja borrar** y dice qué resolver primero. Las dependencias que no bloquean salen como advertencia (por ejemplo, archivos de Storage que se conservan).
2. Primera confirmación: **Sí, continuar**.
3. Última confirmación: **Sí, eliminar definitivamente**, con el aviso de que no tiene vuelta atrás y que no se puede deshacer desde el chat.
4. Al ejecutar, el servidor comprueba que el registro no haya cambiado desde la propuesta, que siga sin bloqueos y que la persona siga con permiso. Luego borra y deja registro.

### Reglas comunes

- **Permisos**: se revisan al proponer y otra vez al ejecutar. FullService, IA Academy y Hubux usan los roles de su módulo, más DEV, CEO y Coordinador de Operaciones (`entidades/base.js`). Tech Leap usa `puedeEscribirTechLeap` y `puedeEliminarTechLeap` (`reglasTechLeap.generado.js`, espejo de las reglas por función). En IA Academy un trainer solo toca sus formaciones.
- **Duplicados**: se revisan al crear y al cambiar un valor que debe ser único: NIT y nombre de empresa, número de factura y de recaudo, nombre de proyecto dentro de la empresa, nombre de espacio y de formación, sesión con la misma formación, nombre, fecha y hora, y postulación de un candidato a una vacante.
- **Reglas de negocio**: las sesiones no caen en domingo y un trainer no tiene dos sesiones a la vez; un agendamiento necesita un espacio activo, no puede ser en el pasado y no puede cruzarse con otro en el mismo espacio; una oportunidad de Hubux solo avanza por las etapas permitidas.
- **Vigencia**: una propuesta vence a los 30 minutos; una selección, a los 60.
- **Auditoría**: cada ejecución queda en `chatbot_auditoria` (quién, entidad, operación y valores antes y después, sin campos sensibles). `chatbot_selecciones` guarda la selección de un registro. Ambas son solo del servidor: las reglas no permiten leerlas ni escribirlas desde el cliente.
- **Lo que el chat todavía no hace**: no actualiza los eventos de Outlook (una sesión editada queda con `outlookSincronizado: false`), no recalcula las métricas derivadas de una formación (sesiones realizadas, etc.), y el choque de sesiones solo mira al trainer, no a los permisos de calendario.

### Campos que piden otro registro

La empresa de un proyecto o de una factura, el espacio de un agendamiento, la formación de una sesión, la oportunidad de una vacante y el candidato o la vacante de una postulación son campos de tipo `referencia`. La persona puede decir el **nombre**, el **NIT** o el **id** que vio en la búsqueda, y el servidor guarda el id del registro (`escrituras/referencias.js`):

- Si hay un solo registro que coincide (primero por id, después por nombre o NIT exacto, y si no, por un nombre que lo contenga), se usa ese y la vista previa muestra su nombre real.
- Si coinciden varios, no se elige: el modelo llama `ofrecer_opciones` (ver abajo). Para candidatos el error no lista los nombres, porque son datos personales (G-04).
- Si no coincide ninguno, no se propone nada y se pregunta a la persona.

### Mensajes interactivos de WhatsApp

Las cuatro áreas usan los mismos mensajes (`opciones.js` y `functions/index.js`):

- **Propuestas** (crear, editar, eliminar): botones **Confirmar** y **Cancelar**. En eliminar, el primer botón es **Sí, continuar** y el segundo, **Sí, eliminar**: WhatsApp corta los botones a 20 caracteres, por eso el último no dice «definitivamente» (el texto de la pantalla sí lo dice).
- **Elegir entre varias coincidencias**: el modelo llama `ofrecer_opciones` (2 a 10 opciones) y WhatsApp muestra una lista interactiva. Al elegir, la elección vuelve al asistente como mensaje de la persona con el id exacto (`Elijo la opción «…» (id: …).`), así que no adivina. En la web, la misma pregunta va numerada en el texto, y la persona responde con el nombre completo.
- **Enlaces a la pantalla**: lo que el chat no hace (p. ej. editar una empresa, crear clientes, registrar candidatos) se dice con el enlace para hacerlo a mano. La lista está en `escrituras/manual.js`, que usa `URL_CRM` (`https://fullservices-crm.web.app`, el sitio de Hosting en `firebase.json`). Si el CRM se publica en otro dominio, cambia esa constante.

### Cómo agregar una entidad con escritura

1. En `escrituras/entidades/<área>.js`, llama a `registrarEntidad` con `area`, `id`, `etiqueta`, `coleccion`, `campos`, `editables`, `operaciones`, `permiso`, `duplicados`, `dependencias`, `etiquetaRegistro` y `resumenRegistro`, más la función de cada operación que declares (`crear`, `editar`, `eliminar`). `duplicados` y `dependencias` pueden ser `async () => []`. Si falta algo, el módulo no arranca: es intencional.
2. Las operaciones que no están en `operaciones` no se ofrecen en el chat. Una entidad sin `editar` no admite cambios desde el chat, aunque tenga campos en `editables`.
3. Agrega sus pruebas en `pruebas-functions/escriturasAreas.test.js` (crear, editar, eliminar y permisos) y, si cambia el flujo, en `escriturasMotor.test.js`.

## WhatsApp Login y Sesión Privada

Orbit funciona con dos tipos de sesión, uno por canal (web y WhatsApp), para que quien tenga el celular de otra persona no pueda borrar ni cambiar datos del CRM:

| Sesión | Qué permite | Cómo se abre |
|---|---|---|
| **Segura** (siempre) | Solo leer: consultar, buscar, listar. | No pide nada. |
| **Privada** | Además crear, editar y eliminar. | Usuario y contraseña de **WhatsApp Login**. Se cierra sola tras **10 minutos sin escribir**. |

- **Credenciales** (`sesionPrivada.js`, colección `whatsapp_login`): las pone la persona en *Orbit → Ajustes → WhatsApp Login Settings*. El usuario por defecto sale del correo (`gabriela.pedraza@…` → `GabrielaPedraza`). La contraseña debe llegar al máximo de seguridad (8+ caracteres, mayúscula, número y símbolo; el servidor lo vuelve a exigir). Se guarda con **hash scrypt y sal propia**: nadie puede verla. Tras guardarlas, el apartado queda bloqueado: para verlo o cambiarlo hay que ingresar de nuevo usuario y contraseña, y cambiarlas cierra las sesiones privadas abiertas.
- **Dos puertas**: al proponer (los motores de `nucleo.js` y `techLeapAssistant.js` no llaman ninguna herramienta de crear, editar o eliminar sin `permisos.sesionPrivada`) y al confirmar (`resolverAccionChat` exige la sesión del canal de esa conversación; cancelar no la exige). Cada mensaje de la persona mantiene viva la sesión otros 10 minutos.
- **Web**: la pantalla muestra «Sesión Segura» o «Sesión Privada» (con los minutos que faltan para que se cierre). Si se pide un cambio sin sesión, el servidor responde `requiereSesion` y la pantalla abre una ventana dentro del chat para iniciarla; al entrar, el mensaje se envía de nuevo.
- **WhatsApp**: la contraseña **nunca se escribe en el chat de WhatsApp** (queda en el historial del teléfono). Si se pide un cambio sin sesión, el bot manda un enlace (`/orbit?sesion=whatsapp`) que abre la ventana en la web; al iniciarla, el bot avisa por WhatsApp. A los 10 minutos sin escribir, `orbitCerrarSesionesInactivas` (cada minuto) cierra la sesión y avisa por el mismo chat.
- **Intentos fallidos**: 5 seguidos bloquean el WhatsApp Login 15 minutos, aunque después se escriba la contraseña correcta. Un DEV, CEO o Coordinador de Operaciones puede desbloquearlo.
- **Olvidó las credenciales**: un DEV, CEO o Coordinador de Operaciones las **restablece** en *Configuración → Usuarios → WhatsApp Login Credenciales*. Esa pestaña muestra el usuario y el estado de cada persona, pero **no las contraseñas**: se guardan con hash, así que no se pueden ver ni siquiera por ellos. Restablecer borra las credenciales y cierra las sesiones; la persona pone unas nuevas.
- **Funciones** (`index.js`): `orbitWhatsAppLoginEstado`, `orbitWhatsAppLoginVerificar`, `orbitWhatsAppLoginConfigurar`, `orbitIniciarSesionPrivada`, `orbitCerrarSesionPrivada` (de la persona) y `orbitWhatsAppLoginListar`, `orbitWhatsAppLoginRestablecer`, `orbitWhatsAppLoginDesbloquear` (solo esos tres roles, comprobado en el servidor). La identidad sale siempre del token.
- **Reglas de Firestore**: `whatsapp_login`, `orbit_sesiones_privadas` y `whatsapp_login_auditoria` no tienen regla (solo las toca el servidor); una prueba estática lo fija. Cada alta, cambio, restablecimiento, desbloqueo, bloqueo e inicio de sesión queda en `whatsapp_login_auditoria`.
- **Pruebas**: `sesionPrivada.test.js` (núcleo), `index.test.js` (puertas, avisos, administración) y, en el frontend, `OrbitPage.test.tsx`, `contrasena.test.ts` y `WhatsAppLoginAdminTab.test.tsx`.

## Cómo agregar una herramienta a un área de solo lectura

1. En `areas/<área>.js`: agrégala a `HERRAMIENTAS` y al `switch` de `ejecutar`. Lee **solo** con `leer('<colección>')`.
2. Si la colección es nueva para el área, agrégala a `COLECCIONES` de ese archivo (y a `firestore.rules` si el cliente también la lee).
3. Datos sensibles: descártalos **antes** de devolver el resultado (no confíes en que el modelo no los muestre).
4. Agrega su prueba en `pruebas-functions/asistenteAreas.test.js` (y la de «no aparece en otra área» si corresponde).

## Cómo agregar un área nueva (los lugares que deben cambiar juntos)

1. `areas/<área>.js` + `registro.js` (servidor), con su alcance.
2. `hasOrbitAccess` en `firestore.rules` (hay una prueba que falla si el servidor y las reglas no tienen las mismas áreas).
3. `AREAS_CONSULTA_ORBIT` en `src/features/orbit/data/orbitData.ts` (una prueba comprueba que coincide con el servidor) y el rol en `ROLES_DE_AREA_CON_ORBIT` de `src/lib/permissions.ts`.
4. Después, regenerar la matriz: `ACTUALIZAR_MATRIZ=1 npx vitest run src/lib/permissions.matriz.test.ts`.

## Puesta en marcha

Usa el mismo secreto `DEEPSEEK_API_KEY` y los de WhatsApp (ya configurados). Desde la carpeta del frontend (`crm-frontend/`, donde está `firebase.json`):

```bash
firebase deploy --only firestore:rules
firebase deploy --only functions:orbitEnviarMensaje,functions:orbitBorrarConversacion,functions:orbitResolverAccion,functions:orbitRegistrarCelular,functions:orbitGuardarPreferencias,functions:techLeapChatbotWebhook,functions:techLeapChatbotProcesarWhatsApp
npm run build && firebase deploy --only hosting
```

Primero las reglas y las funciones, y al final el hosting: así la pantalla nueva nunca llama a una función que aún no existe. Las funciones por área (`asistenteAreaEnviarMensaje`, `asistenteAreaBorrarConversacion`, `techLeapChatbotEnviarMensaje`, `techLeapChatbotBorrarConversacion` y `techLeapChatbotResolverAccion`) ya no existen: se pueden borrar de Firebase cuando el hosting nuevo esté publicado (`firebase functions:delete <nombre>`).

El webhook de WhatsApp conserva su nombre (`techLeapChatbotWebhook`) porque su URL está configurada en Meta: no se renombra.

## Pruebas

`npm run test:functions` desde `crm-frontend/`. Las de Orbit general están en `pruebas-functions/index.test.js` (web y WhatsApp, incluido el caso de una persona de FullService que registra su número y escribe por WhatsApp), `orbit.test.js` (número y preferencias) y `asistenteAreas.test.js` (aislamiento de los motores de cada área) y las de escritura: `escriturasValidar.test.js` (valores y campos), `escriturasMotor.test.js` (propuesta, confirmación y ejecución) `escriturasAreas.test.js` (entidades de cada área y sus permisos), `escriturasReferencias.test.js` (campos que piden otro registro, búsquedas con id y enlaces a mano) y `opciones.test.js` (listas para elegir). El webhook de WhatsApp (botones, listas y la elección) está en `index.test.js`. DeepSeek, Firestore y Meta están simulados (`_entorno.js`).
