import { getTranslations } from "next-intl/server";

export default async function HomePage() {
  const t = await getTranslations("Home");

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "4rem 1.5rem" }}>
      <h1>{t("title")}</h1>
      <h2>{t("subtitle")}</h2>
      <p>{t("body")}</p>
    </main>
  );
}
