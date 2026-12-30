import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';

export default defineConfig({
  output: 'server',
  adapter: vercel(),
  server: {
    port: 3000,
    host: true
  },
  security: {
    checkOrigin: false
  },
  devToolbar: {
    enabled: false
  },
  integrations: [react()]
});
