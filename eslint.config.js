import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      // Variables y argumentos sin uso: aviso (tsc ya los rechaza con noUnusedLocals/noUnusedParameters en el
      // build). Los nombres que empiezan con "_" son intencionales (argumento posicional que no se usa).
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
    },
  },
  {
    // Excepción documentada: estos archivos exportan, además del componente, el hook o las variantes que lo acompañan
    // (patrón estándar de shadcn/ui y de los contextos de React: `Provider` + `useX`). Separarlos obligaría a reescribir
    // los cientos de imports de `useAuth`/`useData`/`buttonVariants`… sin ningún beneficio; lo único que cambia es que, al
    // editarlos en desarrollo, el recargado en caliente recarga la página completa en vez de solo ese componente.
    files: [
      "src/components/ui/{badge,button,sidebar}.tsx",
      "src/contexts/{AuthContext,DataContext,NotificationContext}.tsx",
    ],
    rules: { "react-refresh/only-export-components": "off" },
  },
);
