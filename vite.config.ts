import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** `vite build` makes the whole app; `vite build --mode parts` makes the parts for a React app of your own. */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind()],
  resolve: { alias: { '@': at('./src') } },
  build:
    mode === 'parts'
      ? {
          outDir: 'dist/parts',
          target: 'es2023',
          lib: { entry: { index: at('./src/index.ts') }, formats: ['es' as const], cssFileName: 'style' },
          rollupOptions: { external: [/^react($|\/)/, /^react-dom($|\/)/] },
        }
      : { outDir: 'dist/app', target: 'es2023' },
}));
