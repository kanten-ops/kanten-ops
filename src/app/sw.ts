import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // Las respuestas del servidor de datos (otro origen) nunca se guardan en la caché del navegador: la
  // copia sin red de la persona vive cifrada en su almacén local (src/sinred), no en Cache Storage,
  // donde `defaultCache` guardaría en claro durante una hora cualquier GET de otro origen.
  runtimeCaching: [
    { matcher: ({ sameOrigin }) => !sameOrigin, handler: new NetworkOnly() },
    // Las cargas de datos de navegación interna (RSC) de la app no se guardan: sin red, Next cae a una
    // navegación completa y esa la sirve el service worker desde las pantallas guardadas al instalarse,
    // que son exactas por dirección. Guardar también las cargas RSC mezclaba pantallas distintas.
    { matcher: ({ sameOrigin, request, url }) => sameOrigin && url.pathname.startsWith("/app") && (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")), handler: new NetworkOnly() },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
