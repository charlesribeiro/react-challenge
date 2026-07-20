import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "client",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Trailing slash so /api.ts (client module) is not proxied to Express
      "/api/": "http://localhost:3000",
    },
  },
});
