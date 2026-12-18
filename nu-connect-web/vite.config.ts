import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import mapZones from './public/assets/map/map-zones.json';

export default defineConfig({
  define: { __MAP_ZONES__: JSON.stringify(mapZones) },
  base: './',
  plugins: [react(), tailwindcss()],
});
