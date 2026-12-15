import { execSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The build stamp shown on the title screen: the commit and when it was made.
// version.json carries the same stamp and is never precached, so the title
// screen can ask the server whether a newer build has been published.
const git = (args: string) => {
  try {
    return execSync('git ' + args, { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}
const build = {
  id: (process.env.GITHUB_SHA || git('rev-parse HEAD') || 'dev').slice(0, 7),
  time: git('log -1 --format=%cI') || new Date().toISOString(),
}
const stamp: Plugin = {
  name: 'build-stamp',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(build) })
  },
}

export default defineConfig({
  build: { target: 'es2022' },
  base: '/Logan-Square-Fps-Game/',
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [
    stamp,
    VitePWA({
      // The title screen offers the update instead of reloading mid-wave.
      registerType: 'prompt',
      injectRegister: false,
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
