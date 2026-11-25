import { getTranslations } from "next-intl/server";

// Página que el service worker muestra cuando se navega sin red y la ruta no está en caché.
export default async function OfflinePage() {
  const t = await getTranslations("Offline");

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "4rem 1.5rem" }}>
      <h1>{t("title")}</h1>
      <p>{t("body")}</p>
    </main>
  );
}
