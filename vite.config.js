import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Packaged runtimes load files from a local directory, while the web build
  // keeps Vite's root-relative paths for the existing deployment.
  base: mode === 'electron' || mode === 'capacitor' ? './' : '/',
  plugins: [react(), tailwindcss()],
}))
