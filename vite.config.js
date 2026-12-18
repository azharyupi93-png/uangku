import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/uangku/',
  server: {
    allowedHosts: [
      '570c2874-c9c7-4137-a37a-2c0481ebf2fe--5173.southcentralus.adcproxy.io',
      '.southcentralus.adcproxy.io',
    ],
    proxy: {
      '/api': 'http://localhost:5174',
    },
  },
})
