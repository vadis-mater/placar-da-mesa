import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // caminhos relativos: funciona em https://<usuario>.github.io/<repositorio>/
  base: './',
})
