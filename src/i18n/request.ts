import { getRequestConfig } from "next-intl/server";

// Un solo idioma por ahora. Añadir otro exige decidir cómo se elige el idioma de cada persona.
const LOCALE = "es";

export default getRequestConfig(async () => ({
  locale: LOCALE,
  messages: (await import(`../../messages/${LOCALE}.json`)).default,
}));
