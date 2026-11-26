import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The sandbox preview proxies port 3000 over https. Vite runs in middleware
// mode inside the Express server, so it must accept the proxied host and
// advertise HMR over wss on the public port.
const preview = process.env.BASE44_PREVIEW_MODE === '1'
const sandboxHost = process.env.BASE44_SANDBOX_HOST_DOMAIN

export default defineConfig({
  plugins: [react()],
  server: {
    middlewareMode: true,
    allowedHosts: preview && sandboxHost ? [`.${sandboxHost}`, 'localhost', '127.0.0.1'] : undefined,
    hmr: preview ? { protocol: 'wss', clientPort: 443 } : undefined,
    watch: preview ? { usePolling: true, interval: 400 } : undefined,
  },
})
