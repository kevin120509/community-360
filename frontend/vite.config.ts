import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Para revisar el tablero en local contra el backend en vivo (Render) sin chocar
// con CORS, el servidor de Vite reenvía `/api` al backend. En ese caso se compila
// con VITE_API_URL=/api y VITE_WS_URL=/api, y el navegador habla al mismo origen.
// En producción (Vercel) se usa la URL absoluta de Render; este proxy no se aplica.
const backend = 'https://community360-api-t2c9.onrender.com'
const proxy = {
  '/api': {
    target: backend,
    changeOrigin: true,
    secure: true,
    ws: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
})
