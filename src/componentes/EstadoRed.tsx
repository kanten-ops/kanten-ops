"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { detectarPlataforma } from "@/plataforma/detectar";

function suscribir(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

// En la generación estática y en la primera pintura se supone «con red»; el navegador corrige al hidratar.
const hayRed = () => navigator.onLine;
const hayRedServidor = () => true;
const plataformaCliente = () => detectarPlataforma().nombre;
const plataformaServidor = () => "web";
const sinSuscripcion = () => () => {};

export default function EstadoRed() {
  const t = useTranslations("Contenedor");
  const conRed = useSyncExternalStore(suscribir, hayRed, hayRedServidor);
  const plataforma = useSyncExternalStore(sinSuscripcion, plataformaCliente, plataformaServidor);

  return (
    <>
      <p role="status" aria-live="polite" data-testid="estado-red">
        {conRed ? t("conRed") : t("sinRed")}
      </p>
      <p style={{ opacity: 0.6, fontSize: "0.9rem" }}>{t("plataforma", { nombre: plataforma })}</p>
    </>
  );
}
