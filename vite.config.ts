import { portOffset } from './workspace';
import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: { port: 5173 + portOffset, strictPort: true },
  preview: { port: 4173 + portOffset, strictPort: true },
  define: {
    'import.meta.env.VITE_AUDIO_FILES': JSON.stringify(
      ['sfx', 'bgm'].flatMap(group => {
        const dir = 'assets/audio/' + group;
        return existsSync('public/' + dir)
          ? readdirSync('public/' + dir).filter(file => file.endsWith('.mp3')).map(file => dir + '/' + file)
          : [];
      })
    )
  },
  plugins: [react()],
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: { manualChunks: { react: ['react', 'react-dom', 'zustand'] } }
    }
  }
});
