import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function offlineAssetsManifestPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'winding-works-offline-manifest',
    configResolved(config) {
      outDir = config.build.outDir || 'dist';
    },
    closeBundle() {
      const distRoot = path.resolve(process.cwd(), outDir);
      if (!fs.existsSync(distRoot)) return;
      const assets: string[] = [];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else {
            const rel = path.relative(distRoot, full).replace(/\\/g, '/');
            if (
              rel.endsWith('.map') ||
              rel === 'version.json' ||
              rel === 'sw.js' ||
              rel === 'offline-assets.json'
            ) {
              continue;
            }
            assets.push(`./${rel}`);
          }
        }
      };
      walk(distRoot);
      assets.sort();
      fs.writeFileSync(
        path.join(distRoot, 'offline-assets.json'),
        JSON.stringify({ generatedAt: new Date().toISOString(), assets }, null, 2)
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offlineAssetsManifestPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
      '/api': 'http://localhost:3000',
      '/version.json': 'http://localhost:3000',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: ['es2020', 'safari14', 'chrome87'],
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/three/') || id.includes('\\three\\')) {
            return 'three';
          }
          if (
            id.includes('@react-three/fiber') ||
            id.includes('@react-three/drei')
          ) {
            return 'r3f';
          }
          if (id.includes('peerjs') || id.includes('jsqr')) {
            return 'rtc';
          }
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('\\react\\') ||
            id.includes('\\react-dom\\') ||
            id.includes('zustand') ||
            id.includes('socket.io-client') ||
            id.includes('lucide-react')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
});
