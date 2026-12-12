import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'path';

// `npm run build:demo` makes one self-contained HTML file (no backend needed) for previews.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../backend/shared') } },
  server: { port: 5173, fs: { allow: ['..'] } },
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify(mode === 'demo' ? '1' : (process.env.VITE_DEMO || '')) },
}));
