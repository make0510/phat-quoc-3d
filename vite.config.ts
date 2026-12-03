import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client',
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: {
    '/api': 'http://127.0.0.1:2567',
    '/matchmake': 'http://127.0.0.1:2567',
    '^/game(?:/|$)': { target: 'ws://127.0.0.1:2567', ws: true, rewrite: p => p.replace(/^\/game/, '') },
  } },
  build: { outDir: '../dist/client', emptyOutDir: true, rollupOptions: { output: {
    manualChunks: { three: ['three'], network: ['colyseus.js'] }
  } } },
});
