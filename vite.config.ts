import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: false,
    host: true,
    // The sandbox preview proxy reaches the dev server through a generated
    // hostname; accept it so the same server also works on the LAN.
    allowedHosts: true,
  },
  preview: {
    port: 4173,
    host: true,
    allowedHosts: true,
  },
});
