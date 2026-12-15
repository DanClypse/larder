import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Vite build of the client; the server serves `dist/` from the same origin as the API (D-14).
export default defineConfig({
  plugins: [react()],
});
