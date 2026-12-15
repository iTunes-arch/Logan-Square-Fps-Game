import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: { target: 'es2022' },
  base: '/Logan-Square-Fps-Game/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Logan Square',
        short_name: 'Logan Square',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        start_url: '/Logan-Square-Fps-Game/',
        scope: '/Logan-Square-Fps-Game/',
        theme_color: '#162436',
        background_color: '#162436',
        icons: [192, 512].map((size) => ({
          src: `icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png',
        })),
      },
      workbox: {
        // Let direct links reach the separate screenshot gallery after the
        // game has installed its app-shell navigation handler.
        navigateFallbackDenylist: [/\/compare\.html(?:\?|$)/],
        globIgnores: ['compare.html', 'comparison/**'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: [
          '**/*.{js,css,html,woff2,png,glb,webp,avif,ktx2,wasm,webmanifest}',
        ],
      },
    }),
  ],
})
