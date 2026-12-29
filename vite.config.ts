import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { handle } from './server/handler.ts'

// https://vite.dev/config/
const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig({
  resolve: { alias: { '@': path('./src') } },
  plugins: [react(), {
    name: 'divider-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => req.url?.startsWith('/api/') ? void handle(req, res) : next())
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => req.url?.startsWith('/api/') ? void handle(req, res) : next())
    },
  }],
})
