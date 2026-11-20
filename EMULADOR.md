# Desarrollo local con Firebase Emulator Suite

Este modo permite **desarrollar el frontend sin acceso a la consola de Firebase** (p. ej. cuando el proyecto vive en el PC del trabajo). Todo corre 100 % local contra emuladores de Auth, Firestore y Storage con el proyecto `demo-fullservice-crm` — **nunca toca los datos reales**.

## Cómo arrancar (3 pasos)

```bash
# 1) Emuladores (Auth 9099, Firestore 8081, Storage 9199, UI 4000)
#    Desde crm-frontend:
npx firebase-tools emulators:start --config firebase.local.json --project demo-fullservice-crm

# 2) Sembrar datos (usuario, allowed_users, catálogos y datos demo)
#    Desde crm-backend:
node scripts/seed-emulator.mjs

# 3) Frontend en el puerto 3000 (desde crm-frontend)
npm run dev -- --port 3000
```

Abre `http://localhost:3000` y pulsa **«Entrar sin SSO (solo local)»**, al final de la tarjeta de login. Ese botón entra directo con la cuenta sembrada:

| Campo       | Valor                   |
|-------------|-------------------------|
| Correo      | `dev@fullservices.local`|
| Contraseña  | `Dev123456!`            |

> ⚠️ En modo emulador el login de Google/Microsoft **no funciona** (los emuladores no tienen proveedores OAuth). Usa siempre el botón local.

El botón solo aparece con `npm run dev` + `VITE_USE_FIREBASE_EMULATOR=true`; no se versiona ni entra al build de producción. Si cambias la cuenta sembrada (`SEED_EMAIL` / `SEED_PASSWORD`), define las mismas credenciales en `.env` como `VITE_DEV_LOGIN_EMAIL` / `VITE_DEV_LOGIN_PASSWORD`.

## Datos sembrados

- Usuario de Auth + documento `allowed_users/<correo>` con todos los permisos (`modifyLocal`, `modifyInternational`, `isCotizador`).
- Catálogos: categorías, sectores, ciudades, estados, comerciales, líneas.
- 2 empresas, 3 clientes y 2 metas de ejemplo.

Puedes cambiar el usuario sembrado con variables de entorno:

```bash
SEED_EMAIL=otro@correo.com SEED_PASSWORD=MiClave123! node scripts/seed-emulator.mjs
```

## Archivos implicados y qué se sube al repo

| Archivo | ¿Se sube? | Notas |
|---|---|---|
| `src/firebase.ts` | Sí | Único cambio de código. El bloque del emulador **solo se activa si `VITE_USE_FIREBASE_EMULATOR === "true"`**; sin esa variable es código muerto que el build elimina (verificado). |
| `.env` | No (gitignored) | Contiene `VITE_USE_FIREBASE_EMULATOR=true` y el project id `demo-*`. |
| `firebase.local.json` | No (gitignored) | Config de puertos de los emuladores. |
| `crm-backend/scripts/seed-emulator.mjs` | Sí | Script de siembra (no afecta runtime; solo se ejecuta a mano). |
| `EMULADOR.md` | Sí | Esta documentación. |

## Para volver a producción (cuando tengas credenciales reales)

1. En `crm-frontend/.env`: **quita la línea `VITE_USE_FIREBASE_EMULATOR=true`** y pon los valores reales de tu proyecto (`VITE_FIREBASE_API_KEY`, `AUTH_DOMAIN`, etc.).
2. Reinicia `npm run dev` (los cambios de `.env` requieren reinicio).
3. El código de producción queda idéntico al original: el bloque del emulador no se compila.

> ⚠️ Antes de hacer `npm run build` + `firebase deploy` para producción, verifica que `.env` **no** tenga el flag del emulador activo.

## Resolución de problemas

- **"Se descartó..." / errores de conexión**: ¿están corriendo los emuladores? (`curl http://localhost:9099/` y `curl http://localhost:8081/` deben responder).
- **Cambios en `.env` no se reflejan**: reinicia el dev server de Vite.
- **UI de los emuladores**: `http://localhost:4000` para ver/editar usuarios y datos.
- **Reiniciar datos desde cero**: detén los emuladores, borra `crm-frontend/firebase-debug.log`, `firestore-debug.log`, `storage-debug.log` y `crm-frontend/.firebase/` (caché), y vuelve a sembrar.
