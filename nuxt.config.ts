export default defineNuxtConfig({
 compatibilityDate: '2026-11-01', ssr: true, devtools: { enabled: false },
 css: ['~/assets/main.css'],
 runtimeConfig: { apiInternalBaseUrl: '', public: { siteKey: 'lusion-portfolio', apiBaseUrl: 'https://39.108.232.28', siteUrl: 'http://localhost:5186' } },
 app: { head: { htmlAttrs: { lang: 'zh-CN' }, viewport: 'width=device-width, initial-scale=1', link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }] } },
 nitro: { preset: 'node-server' }, typescript: { strict: true },
})