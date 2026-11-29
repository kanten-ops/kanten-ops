import { getTranslations } from "next-intl/server";
import EstadoRed from "@/componentes/EstadoRed";

// KANTEN_BUILD=app compila la exportación estática que empaqueta Capacitor (paso 1 de la nota
// T_apps_nativas): solo «Kanten» y el estado de la red. Se lee al compilar, no en el dispositivo.
const esContenedor = process.env.KANTEN_BUILD === "app";

export default async function HomePage() {
  if (esContenedor) {
    const t = await getTranslations("Contenedor");
    return (
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "4rem 1.5rem", textAlign: "center" }}>
        <h1>{t("title")}</h1>
        <EstadoRed />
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
