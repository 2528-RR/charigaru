import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,woff2,png}"],
        navigateFallbackDenylist: [/^\/api/],
      },
      manifest: {
        name: "Charigaru Language Tutor",
        short_name: "Charigaru",
        theme_color: "#1f6fe0",
        background_color: "#d6e6fb",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: "/icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});
