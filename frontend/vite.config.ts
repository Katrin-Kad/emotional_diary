import { defineConfig } from 'vite';
import { reactRouter } from '@react-router/dev/vite';

export default defineConfig({
  plugins: [reactRouter()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: () => 'app',
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '^/(auth|me|try|feedback|entries|advice|tags|analyze-emotion|recommendation|ui-reaction|stats|strategies|api-docs)(?:[/?]|$)': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
