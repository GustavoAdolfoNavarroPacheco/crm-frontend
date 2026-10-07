import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(() => ({
  server: {
    host: "::",
    port: Number(process.env.PORT) || 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react()],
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
