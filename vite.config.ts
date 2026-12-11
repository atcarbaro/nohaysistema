import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: { include: ["tests/**/*.unit.ts"] },
  build: { chunkSizeWarningLimit: 1300 },
  plugins: [
    {
      name: "offline-shell",
      apply: "build",
      generateBundle(_, bundle) {
        const fingerprint = createHash("sha256");
        for (const name of Object.keys(bundle).sort()) fingerprint.update(name);
        for (const file of [
          "index.html",
          "public/intro-player.js",
          "public/intro-poster.jpg",
        ]) {
          fingerprint.update(readFileSync(new URL(file, import.meta.url)));
        }
        const cache = "vuelve-manana-" + fingerprint.digest("hex").slice(0, 16);
        this.emitFile({
          type: "asset",
          fileName: "offline.js",
          source: `
const prefix = "vuelve-manana:" + self.registration.scope + ":";
const key = prefix + ${JSON.stringify(cache)};
const files = ${JSON.stringify(["./", "./index.html", "./intro-player.js", "./intro-poster.jpg", ...Object.keys(bundle).map((file) => "./" + file)])};
self.addEventListener('install', event => event.waitUntil(caches.open(key).then(cache => cache.addAll(files)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(item => item.startsWith(prefix) && item !== key).map(item => caches.delete(item)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.destination === 'video' || event.request.headers.has('range')) return;
  event.respondWith(caches.open(key).then(async cache =>
    (await cache.match(event.request, { ignoreVary: true })) ?? (event.request.mode === 'navigate' ? (await cache.match('./index.html')) : undefined) ?? fetch(event.request)
  ));
});
`,
        });
      },
    },
  ],
});
