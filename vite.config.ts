import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' gør at bygget virker både lokalt og på GitHub Pages under /<repo>/
export default defineConfig({
  plugins: [react()],
  base: './',
  // Globus-delen (three.js) er stor, men indlæses først når den vises
  build: { chunkSizeWarningLimit: 2500 },
});
