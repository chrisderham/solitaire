/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

export default defineConfig({
  // Relative base so the built app works from any sub-path, e.g. GitHub Pages /solitaire/.
  base: './',
  // Shown on the About page.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  build: {
    // Chrome supports modulepreload natively; the polyfill is the only fetch() in the bundle.
    modulePreload: { polyfill: false },
  },
  plugins: [
    VitePWA({
      // New versions install in the background and take over at once; src/ui/updates.ts looks for one
      // whenever the app comes back to the screen and reloads quietly when it's safe. Nothing ever prompts her.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Everything in dist is precached by globPatterns below, icons included.
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'Farmhouse Games',
        short_name: 'Farm Games',
        description:
          "Card patience games, Mahjong patience, Tile Paths, Pairs, Veg Patch, Sudoku, Nonograms, Word Search, Mole Hunt, Peg Solitaire, Tractor Jam, Hay Bales, Sheepdog, Corn Maze, Jigsaw, Spot the Difference, and board games against the computer: Four in a Row, Reversi, Dots and Boxes, Nine Men's Morris, Backgammon, Noughts and Crosses and Dominoes. No adverts, no pop-ups.",
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#1d5c37',
        background_color: '#1d5c37',
        categories: ['games'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Some tests play hundreds of games. They take 2 to 4 seconds here but went over the default 5 on GitHub's
    // slower build machine, which stopped a deploy, so every test gets longer before it counts as stuck.
    testTimeout: 30000,
  },
});
