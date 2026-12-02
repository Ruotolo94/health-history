import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// VITE_BASE: endereço onde o app fica publicado (no GitHub Pages: /health-history/). Padrão: raiz.
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['icones/apple-touch-icon.png', 'modelo-exames.csv'],
      manifest: {
        name: 'Health History',
        short_name: 'Health History',
        description: 'Prontuário pessoal que fica só no seu aparelho.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#111111',
        theme_color: '#111111',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,png,csv,webmanifest}'], navigateFallback: 'index.html' },
    }),
  ],
  test: { include: ['tests/*.test.js'] },
});
