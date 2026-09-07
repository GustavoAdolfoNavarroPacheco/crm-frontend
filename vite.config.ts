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
