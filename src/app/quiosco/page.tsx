"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { abrirColaFichaje, type ColaFichaje } from "@/cola/cola-sesion";
import type { Contadores } from "@/cola/cola-eventos";
import CamaraFoto from "@/componentes/fichaje/CamaraFoto";
import FirmaPad, { type FirmaCapturada } from "@/componentes/fichaje/FirmaPad";
import TecladoPin from "@/componentes/fichaje/TecladoPin";
import Aviso from "@/componentes/ui/Aviso";
import { plantillaQuiosco } from "@/fichaje/api-fichaje";
import type { FotoCapturada } from "@/fichaje/captura";
import { rutaFirma, rutaFoto } from "@/fichaje/evidencia";
import { TEXTO_MOTIVO, type PersonaQuiosco, type PlantillaQuiosco } from "@/fichaje/tipos";
import { useCargaDiferida, useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { configuracionSupabase } from "@/lib/supabase";

// Modo quiosco: una tableta compartida de la sede. La persona se elige en pantalla, marca entrada o
// salida y teclea su PIN. Todo pasa por la cola cifrada de la tableta: sin red el fichaje se guarda y
// el servidor comprueba el PIN al recibirlo (D-FICH-06). Un PIN malo se rechaza entonces, no entra
// en el libro y suma al contador de intentos de esa persona.
type Paso = "elegir" | "tipo" | "pin" | "foto" | "firma" | "resultado";
const CLAVE_ULTIMO = "kanten-quiosco-ultimo";

export default function Quiosco() {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const [sedeId, setSedeId] = useState(perfil.sedes[0]?.id ?? "");
  const [plantilla, setPlantilla] = useState<PlantillaQuiosco | null>(null);
  const [errorCarga, setErrorCarga] = useState("");
  const [cola, setCola] = useState<ColaFichaje | null>(null);
  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [paso, setPaso] = useState<Paso>("elegir");
  const [persona, setPersona] = useState<PersonaQuiosco | null>(null);
  const [tipo, setTipo] = useState<"entrada" | "salida">("entrada");
  const [pin, setPin] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [filtro, setFiltro] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const reposo = useRef<number | null>(null);

  // Plantilla de la sede: la última descargada se guarda en la tableta para seguir sin red.
  const cargarPlantilla = useCallback(async () => {
    if (!sedeId) return;
    const clave = `kanten-quiosco-plantilla-${sedeId}`;
    try { const g = localStorage.getItem(clave); if (g) setPlantilla(JSON.parse(g) as PlantillaQuiosco); } catch { /* sin almacenamiento */ }
    if (!conRed) return;
    try {
      const p = await plantillaQuiosco(cliente, sedeId);
      setPlantilla(p);
      setErrorCarga("");
      try { localStorage.setItem(clave, JSON.stringify(p)); } catch { /* sin almacenamiento */ }
    } catch (e) { setErrorCarga((e as Error).message); }
  }, [cliente, sedeId, conRed]);
  useCargaDiferida(cargarPlantilla);

  const refrescar = useCallback(async (c: ColaFichaje) => setContadores(await c.cola.contadores()), []);
  useEffect(() => {
    const cfg = configuracionSupabase();
    if (!cfg) return;
    let vivo = true;
    let quitar = () => {};
    abrirColaFichaje({ usuario: perfil.usuario, urlBase: cfg.url, claveApi: cfg.claveAnonima, token: async () => (await cliente.auth.getSession()).data.session?.access_token ?? null })
      .then((c) => { if (!vivo) return; setCola(c); quitar = c.cola.suscribir(() => void refrescar(c)); void refrescar(c); })
      .catch(() => {});
    return () => { vivo = false; quitar(); };
  }, [cliente, perfil.usuario, refrescar]);
  useEffect(() => {
    if (!cola) return;
    const t = window.setInterval(() => void cola.cola.sincronizar({}).catch(() => {}), 8000);
    const arriba = () => void cola.cola.sincronizar({ forzar: true }).catch(() => {});
    window.addEventListener("online", arriba);
    return () => { window.clearInterval(t); window.removeEventListener("online", arriba); };
  }, [cola]);

  const config = plantilla?.config ?? null;
  const longitud = config?.pin_longitud ?? 4;
  const conFoto = (config?.foto_pct ?? 0) > 0;
  const conFirma = Boolean(config?.firma);
  const [fotoTomada, setFotoTomada] = useState<FotoCapturada | null>(null);
  const personas = useMemo(() => (plantilla?.personas ?? []).filter((p) => !filtro || (p.nombre ?? "").toLowerCase().includes(filtro.toLowerCase())), [plantilla, filtro]);

  function reiniciar(ms = 0) {
    if (reposo.current) window.clearTimeout(reposo.current);
    reposo.current = window.setTimeout(() => { setPaso("elegir"); setPersona(null); setPin(null); setResultado(null); setError(""); setFiltro(""); }, ms);
  }

  function ultimoDe(ref: string): "entrada" | "salida" | null {
    try { return (JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? "{}") as Record<string, "entrada" | "salida">)[ref] ?? null; } catch { return null; }
  }
  function elegir(p: PersonaQuiosco) {
    setPersona(p);
    setTipo(ultimoDe(p.worker_ref) === "entrada" ? "salida" : "entrada");
    setPaso("tipo");
    setError("");
  }

  async function guardar(p: string, foto: FotoCapturada | null, firma: FirmaCapturada | null) {
    if (!cola || !persona || !plantilla) return;
    setOcupado(true);
    try {
      const eventId = cola.nuevoEventId();
      const recibo = await cola.fichar({ worker_ref: persona.worker_ref, event_type: tipo, declared_metodo: "pin_kiosco", declared_g_level: 1 }, null, {
        pin: p,
        ...(foto ? { foto: { base64: foto.base64, sha256: foto.sha256, bytes: foto.bytes, ruta: rutaFoto(perfil.tenant.id, plantilla.sede.id, eventId) } } : {}),
        ...(firma ? { firma: { base64: firma.base64, sha256: firma.sha256, bytes: firma.bytes, ruta: rutaFirma(perfil.tenant.id, plantilla.sede.id, eventId) } } : {}),
      }, eventId);
      try { const m = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? "{}"); m[persona.worker_ref] = tipo; localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(m)); } catch { /* sin almacenamiento */ }
      await cola.cola.sincronizar({ forzar: true }).catch(() => {});
      // Espera breve a la respuesta del servidor para decirle a la persona si el PIN valió.
      let r = (await cola.cola.recibos(10)).find((x) => x.event_id === recibo.event_id);
      for (let i = 0; i < 12 && conRed && r && (r.estado === "pendiente" || r.estado === "enviando"); i++) {
        await new Promise((f) => setTimeout(f, 250));
        r = (await cola.cola.recibos(10)).find((x) => x.event_id === recibo.event_id);
      }
      if (r?.estado === "rechazado") {
        setResultado({ ok: false, texto: TEXTO_MOTIVO[r.motivo ?? ""] ?? `No se aceptó: ${r.motivo}` });
        try { const m = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? "{}"); delete m[persona.worker_ref]; localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(m)); } catch { /* sin almacenamiento */ }
      } else {
        const hora = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: plantilla.sede.zona_horaria });
        setResultado({ ok: true, texto: r?.estado === "enviado" ? `${tipo === "entrada" ? "Entrada" : "Salida"} registrada a las ${hora}. Código ${recibo.codigo}.` : `${tipo === "entrada" ? "Entrada" : "Salida"} guardada en la tableta a las ${hora}. Se confirmará al volver la conexión. Código ${recibo.codigo}.` });
      }
      setFotoTomada(null);
      setPaso("resultado");
      reiniciar(5000);
    } catch (e) {
      setError((e as Error).message);
      setPaso("elegir");
    } finally {
      setOcupado(false);
    }
  }

  function alPin(p: string) {
    setPin(p);
    if (conFoto) setPaso("foto");
    else if (conFirma) setPaso("firma");
    else void guardar(p, null, null);
  }

  return (
    <main className="quiosco-cuerpo">
      <header className="fila-envuelta" style={{ width: "100%", justifyContent: "space-between" }}>
        <div>
          <h1>{plantilla?.sede.nombre ?? "Quiosco"}</h1>
          <p className="suave">Ficha con tu PIN personal</p>
        </div>
        <div className="fila-envuelta">
          {!conRed ? <span className="insignia aviso" data-testid="quiosco-sin-red">Sin conexión: se guarda en la tableta</span> : <span className="insignia neutra">En línea</span>}
          {(contadores?.pendientes ?? 0) > 0 ? <span className="insignia info" data-testid="quiosco-pendientes">{contadores?.pendientes} pendientes de envío</span> : null}
          {perfil.sedes.length > 1 ? <select aria-label="Sede" value={sedeId} onChange={(e) => setSedeId(e.target.value)} style={{ width: "auto" }}>{perfil.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select> : null}
          <Link className="btn btn-s" href="/quiosco/qr">QR</Link>
        </div>
      </header>
      {errorCarga && !plantilla ? <Aviso tipo="error">{errorCarga}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {config && !config.metodos.includes("pin_kiosco") ? <Aviso tipo="aviso">Esta sede no admite el fichaje con PIN. Un administrador lo activa en Métodos de fichaje.</Aviso> : null}

      {paso === "elegir" ? (
        <section className="pila" style={{ width: "100%" }} aria-label="Elige quién ficha">
          <input type="search" placeholder="Buscar tu nombre" aria-label="Buscar tu nombre" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          <div className="rejilla-personas" data-testid="lista-personas">
            {personas.map((p) => (
              <button key={p.worker_ref} className="btn" style={{ minHeight: 72, fontSize: 18, justifyContent: "flex-start", gap: 10 }} onClick={() => elegir(p)} disabled={!p.con_pin} data-testid="persona">
                <span className="avatar" aria-hidden="true">{(p.nombre ?? "?").slice(0, 1)}</span>
                <span style={{ textAlign: "left" }}>{p.nombre ?? "Persona"}{!p.con_pin ? <><br /><small className="suave">Sin PIN: pídelo a tu supervisor</small></> : null}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {paso === "tipo" && persona ? (
        <section className="pila" style={{ maxWidth: 420, width: "100%" }}>
          <h2>{persona.nombre}</h2>
          <div className="fila" style={{ gap: 12 }}>
            <button className={`btn ${tipo === "entrada" ? "btn-primario" : ""}`} style={{ flex: 1, minHeight: 72, fontSize: 20 }} onClick={() => { setTipo("entrada"); setPaso("pin"); }} data-testid="tipo-entrada">Entrada</button>
            <button className={`btn ${tipo === "salida" ? "btn-primario" : ""}`} style={{ flex: 1, minHeight: 72, fontSize: 20 }} onClick={() => { setTipo("salida"); setPaso("pin"); }} data-testid="tipo-salida">Salida</button>
          </div>
          <p className="suave pequeno">Te sugerimos «{tipo}» según lo último que hiciste en esta tableta.</p>
          <button className="btn" onClick={() => reiniciar(0)}>Atrás</button>
        </section>
      ) : null}

      {paso === "pin" && persona ? (
        <section className="pila" style={{ width: "100%" }}>
          <h2 style={{ textAlign: "center" }}>{persona.nombre}: teclea tu PIN de {tipo}</h2>
          <TecladoPin longitud={longitud} onCompleto={alPin} deshabilitado={ocupado} />
          <div style={{ textAlign: "center" }}><button className="btn" onClick={() => reiniciar(0)}>Cancelar</button></div>
        </section>
      ) : null}

      {paso === "foto" && persona && pin ? (
        <div style={{ maxWidth: 480, width: "100%" }}>
          <CamaraFoto titulo={`${persona.nombre}: foto del fichaje`} onCancelar={() => reiniciar(0)} onError={(m) => { setError(m); reiniciar(0); }}
            onFoto={(f) => { if (conFirma) { setFotoTomada(f); setPaso("firma"); } else void guardar(pin, f, null); }} />
        </div>
      ) : null}

      {paso === "firma" && persona && pin ? (
        <div style={{ maxWidth: 520, width: "100%" }}>
          <FirmaPad titulo={`${persona.nombre}: firma del fichaje`} onCancelar={() => reiniciar(0)}
            onFirma={(f) => void guardar(pin, fotoTomada, f)}
            onOmitir={config?.firma_exigir ? undefined : () => void guardar(pin, fotoTomada, null)} />
        </div>
      ) : null}

      {paso === "resultado" && resultado ? (
        <div className={`alerta ${resultado.ok ? "ok" : "error"}`} role="status" style={{ fontSize: 22, maxWidth: 560 }} data-testid="quiosco-resultado">
          <div><strong>{persona?.nombre}</strong><br />{resultado.texto}</div>
        </div>
      ) : null}
    </main>
  );
}
