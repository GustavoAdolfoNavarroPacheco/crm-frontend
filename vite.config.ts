import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import type { Plugin } from "vite";
import { PAGINAS_VISTA_PREVIA, SITIO, aplicarVistaPrevia, archivoDePagina } from "./src/lib/vistaPrevia";

/**
 * Vista previa del enlace por área (ver src/lib/vistaPrevia.ts). La tarjeta general se aplica al `index.html` (en desarrollo y en la
 * compilación) y, al compilar, se escribe además una copia por área (`dist/tech-leap/index.html`…) con su título, descripción e imagen.
 * Las demás direcciones siguen cayendo en el `index.html` general por la regla de reescritura del hosting.
 */
function vistaPreviaPorArea(): Plugin {
  const sitio = process.env.VITE_SITE_URL || SITIO;
  const general = PAGINAS_VISTA_PREVIA.find((p) => p.ruta === "/")!;
  return {
    name: "vista-previa-por-area",
    transformIndexHtml: { order: "post", handler: (html) => aplicarVistaPrevia(html, general, sitio) },
    // `order: "post"`: el `index.html` final (con los scripts ya enlazados) lo genera Vite en este mismo hook; hay que copiarlo después.
    generateBundle: {
      order: "post",
      handler(_opciones, bundle) {
        const raiz = bundle["index.html"];
        if (!raiz || raiz.type !== "asset") throw new Error("vista previa: no encontré index.html en la compilación.");
        const html = String(raiz.source);
        for (const pagina of PAGINAS_VISTA_PREVIA) {
          const archivo = archivoDePagina(pagina);
          if (archivo) this.emitFile({ type: "asset", fileName: archivo, source: aplicarVistaPrevia(html, pagina, sitio) });
        }
      },
    },
  };
}

export default defineConfig(() => ({
  server: {
    host: "::",
    port: Number(process.env.PORT) || 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), vistaPreviaPorArea()],
  build: {
    rollupOptions: {
      // Aviso inocuo de `zod` (última versión): Rollup no entiende la posición de sus comentarios `@__PURE__` y los
      // descarta. Solo se silencia ese aviso y solo de ese paquete; cualquier otro sigue apareciendo.
      onwarn(warning, avisar) {
        if (warning.code === "INVALID_ANNOTATION" && warning.id?.includes("node_modules/zod/")) return;
        avisar(warning);
      },
      output: {
        // Separa las librerías pesadas y estables del código de la app: el navegador las guarda en
        // caché y solo vuelve a descargar el código propio cuando se despliega un cambio.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules[\\/](@firebase|firebase)[\\/]/.test(id)) return "firebase";
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return "react";
          if (/node_modules[\\/]@radix-ui[\\/]/.test(id)) return "radix";
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  optimizeDeps: {
    // Se importan dinámicamente (submódulos, no el paquete raíz) desde LocationSelector/worldCountries.
    // Si Vite las descubre recién en ese import() en pleno uso, fuerza una recarga completa de la
    // página (pantalla en blanco momentánea) — declararlas aquí hace que se pre-compilen al arrancar
    // el servidor.
    include: [
      "country-state-city/lib/country",
    ],
  },
}));
