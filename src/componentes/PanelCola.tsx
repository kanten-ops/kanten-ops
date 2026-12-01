"use client";

// Pantalla mínima del paso 2: guarda eventos de prueba en la cola cifrada del teléfono, enseña los
// contadores del panel de sincronización y el recibo corto, y envía al volver la red. Datos ficticios.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { ColaApp } from "@/cola/cola-app";
import type { Contadores } from "@/cola/cola-eventos";
import type { Recibo } from "@/cola/recibo";

const estilo = { boton: { display: "block", width: "100%", padding: "0.7rem", margin: "0.4rem 0", font: "inherit" } } as const;

export default function PanelCola() {
  const t = useTranslations("Cola");
  const app = useRef<ColaApp | null>(null);
  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [ultimo, setUltimo] = useState<Recibo | null>(null);
  const [servidor, setServidor] = useState("");
  const [aviso, setAviso] = useState("");
  // Hasta que la cola está abierta no se muestran cifras ni se aceptan órdenes: se perderían.
  const [listo, setListo] = useState(false);

  const refrescar = useCallback(async () => {
    const a = app.current;
    if (!a) return;
    setContadores(await a.cola.contadores());
    setUltimo((await a.cola.recibos(1))[0] ?? null);
  }, []);

  const enviar = useCallback(
    async (forzar: boolean) => {
      const a = app.current;
      if (!a) return;
      try {
        const r = await a.cola.sincronizar({ forzar });
        if (r.error) setAviso(t("fallo", { error: r.error }));
        else if (!r.omitido) setAviso("");
      } catch (e) {
        setAviso(t("fallo", { error: (e as Error).message }));
      }
      await refrescar();
    },
    [refrescar, t],
  );

  useEffect(() => {
    let vivo = true;
    let quitar = () => {};
    import("@/cola/cola-app")
      .then((m) => m.abrirColaApp())
      .then((a) => {
        if (!vivo) return;
        app.current = a;
        setServidor(a.prueba.servidor);
        setListo(true);
        quitar = a.cola.suscribir(() => void refrescar());
        void refrescar();
        void enviar(true);
      })
      .catch((e: Error) => setAviso(t("fallo", { error: e.message })));
    const alVolverRed = () => void enviar(true);
    window.addEventListener("online", alVolverRed);
    const reloj = window.setInterval(() => void enviar(false), 15_000);
    return () => {
      vivo = false;
      quitar();
      window.removeEventListener("online", alVolverRed);
      window.clearInterval(reloj);
    };
  }, [enviar, refrescar, t]);

  async function guardarEvento() {
    const a = app.current;
    if (!a) return;
    const n = (contadores?.pendientes ?? 0) + (contadores?.enviados ?? 0);
    try {
      await a.cola.encolar({
        worker_ref: a.prueba.workerRef,
        event_type: n % 2 === 0 ? "entrada" : "salida",
        declared_metodo: "prueba",
        declared_g_level: 0,
      });
      void enviar(true);
    } catch (e) {
      setAviso(t("fallo", { error: (e as Error).message }));
    }
  }

  async function guardar50() {
    const a = app.current;
    if (!a) return;
    for (let i = 0; i < 50; i++) {
      await a.cola.encolar({ worker_ref: a.prueba.workerRef, event_type: i % 2 === 0 ? "entrada" : "salida", declared_metodo: "prueba", declared_g_level: 0 });
    }
    void enviar(true);
  }

  const textoUltimo = ultimo
    ? `${t("guardado")}, ${
        ultimo.estado === "enviado" && ultimo.enviado_en !== null
          ? `${t("enviado")} ${new Date(ultimo.enviado_en).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false })}`
          : ultimo.estado === "rechazado"
            ? t("rechazado")
            : ultimo.estado === "retenido"
              ? t("retenido")
              : t("pendiente")
      }`
    : t("sinEventos");

  return (
    <section aria-labelledby="titulo-cola" style={{ marginTop: "2rem", textAlign: "left" }}>
      <h2 id="titulo-cola" style={{ fontSize: "1.1rem" }}>
        {t("titulo")}
      </h2>
      <p style={{ opacity: 0.7, fontSize: "0.85rem" }}>{t("ficticio")}</p>
      <ul data-testid="contadores-cola" style={{ listStyle: "none", padding: 0 }}>
        <li>{t("pendientes", { n: contadores?.pendientes ?? "…" })}</li>
        <li>{t("enviados", { n: contadores?.enviados ?? "…" })}</li>
        <li>{t("rechazados", { n: contadores?.rechazados ?? "…" })}</li>
        <li>{t("retenidos", { n: contadores?.retenidos ?? "…" })}</li>
      </ul>
      <div role="status" aria-live="polite" data-testid="recibo-cola" style={{ border: "1px solid #ccc", borderRadius: 8, padding: "0.6rem" }}>
        {ultimo && (
          <strong style={{ letterSpacing: "0.08em" }}>
            {t("recibo")} · {ultimo.codigo}
          </strong>
        )}
        <p style={{ margin: "0.3rem 0 0" }}>{textoUltimo}</p>
      </div>
      <button type="button" style={estilo.boton} disabled={!listo} onClick={() => void guardarEvento()}>
        {t("guardarUno")}
      </button>
      <button type="button" style={estilo.boton} disabled={!listo} onClick={() => void guardar50()}>
        {t("guardar50")}
      </button>
      <button type="button" style={estilo.boton} disabled={!listo} onClick={() => void enviar(true)}>
        {t("enviarAhora")}
      </button>
      <label style={{ display: "block", marginTop: "1rem", fontSize: "0.9rem" }}>
        {t("servidor")}
        <input
          type="url"
          disabled={!listo}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          value={servidor}
          placeholder="https://…trycloudflare.com/ingerir"
          onChange={(e) => setServidor(e.target.value)}
          onBlur={() => void app.current?.fijarServidor(servidor).then(() => enviar(true))}
          style={{ display: "block", width: "100%", padding: "0.5rem", font: "inherit", boxSizing: "border-box" }}
        />
      </label>
      {aviso && <p style={{ color: "#a33", fontSize: "0.85rem" }}>{aviso}</p>}
    </section>
  );
}
