import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `npm run dev` proxies the API to a backend on this machine. To develop
// against another one: API_TARGET=https://nocroft.se npm run dev
const apiTarget = process.env.API_TARGET ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // `ws` also passes on the robot's control connection, a WebSocket.
      '/api': { target: apiTarget, changeOrigin: true, ws: true },
    },
  },
})
