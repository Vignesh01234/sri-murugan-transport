import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig(() => {
    return {
        base: './',
        plugins: [
            react(),
            tailwindcss(),
            VitePWA({
                registerType: 'autoUpdate',
                includeAssets: ['apple-touch-icon.png', 'icon.svg'],
                manifest: {
                    id: '/',
                    name: 'Sri Murugan Transport - TMS',
                    short_name: 'MuruganTMS',
                    description: 'Offline-capable transport management software for Sri Murugan Transport with local disk storage.',
                    theme_color: '#0f172a',
                    background_color: '#0f172a',
                    display: 'standalone',
                    orientation: 'landscape',
                    start_url: '/',
                    scope: '/',
                    icons: [
                        {
                            src: '/pwa-192x192.png',
                            sizes: '192x192',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: '/pwa-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: '/pwa-maskable-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'maskable',
                        },
                    ],
                },
                workbox: {
                    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
                    navigateFallback: '/index.html',
                },
                devOptions: {
                    enabled: false,
                    type: 'module',
                },
            }),
        ],
        resolve: {
            alias: {
                '@': path.resolve(import.meta.dirname, '.'),
            },
        },
        server: {
            hmr: false,
            watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
    };
});
