import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-three': ['three', 'three/webgpu', 'three/addons/controls/OrbitControls.js'],
          'vendor-parser': ['web-tree-sitter'],
          'vendor-zip': ['jszip'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  assetsInclude: ['**/*.wgsl', '**/*.wasm'],
});
