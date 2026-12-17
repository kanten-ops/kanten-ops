import { getTranslations } from "next-intl/server";
import EstadoRed from "@/componentes/EstadoRed";
import PanelCola from "@/componentes/PanelCola";
import PanelPruebasMovil from "@/componentes/PanelPruebasMovil";

// KANTEN_BUILD=app compila la exportación estática que empaqueta Capacitor (paso 1 de la nota
// T_apps_nativas): «Kanten», el estado de la red y, desde el paso 2, la cola sin red de prueba. Se lee al compilar, no en el dispositivo.
const esContenedor = process.env.KANTEN_BUILD === "app";

export default async function HomePage() {
  if (esContenedor) {
    const t = await getTranslations("Contenedor");
    return (
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "1.5rem" }}>
        <PanelPruebasMovil />
        <h2 style={{ marginTop: 28 }}>{t("title")}</h2>
        <EstadoRed />
        <PanelCola />
      </main>
    );
  }

  const t = await getTranslations("Home");

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "4rem 1.5rem" }}>
      <h1>{t("title")}</h1>
      <h2>{t("subtitle")}</h2>
      <p>{t("body")}</p>
    </main>
  );
}
