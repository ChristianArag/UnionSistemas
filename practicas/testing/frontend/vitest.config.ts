import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// El codigo bajo prueba vive en frontend/src. El alias "@/" esta declarado en
// frontend/tsconfig.json de forma relativa a frontend/, asi que aqui hay que
// redeclararlo apuntando fuera de este directorio.
const frontendSrc = fileURLToPath(new URL("../../frontend/src", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": frontendSrc },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
  },
});
