"use client";

import { useEffect, useMemo, useState } from "react";
import { IcoToque } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import { textoRecibo, type Recibo } from "@/cola/recibo";
import { useApp, type ResultadoFichaje } from "@/lib/app-trabajador";
import type { ResultadoGeocerca } from "@/lib/geocerca";
import { fechaLocal, horaLocal } from "@/lib/tiempo";
import { TEXTO_CRUCE } from "@/lib/textos-app";

const SIN_TURNO = "sin-turno";

export default function Fichaje() {
  const { sede, turnos, dentro, turnoActivo, recibos, contadores, colaLista, conRed, ahora, fichar, medirUbicacion } = useApp();
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const hoy = fechaLocal(new Date().toISOString(), tz);
  const deHoy = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) === hoy), [turnos, tz, hoy]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<ResultadoGeocerca | "midiendo" | null>(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ultimo, setUltimo] = useState<ResultadoFichaje | null>(null);
  const usaUbicacion = sede !== null && sede.geocerca_modo !== "off" && sede.latitud !== null;

  // Turno de partida: al salir, el de la entrada; al entrar, el que está en marcha o el más cercano.
  const sugerido = useMemo(() => {
    if (deHoy.length === 0) return SIN_TURNO;
    if (dentro) {
      const abierto = turnoActivo ?? deHoy.find((t) => t.entrada && !t.salida)?.turno_ref;
      if (abierto) return abierto;
    }
    const cerca = [...deHoy].sort((a, b) => Math.abs(Date.parse(a.inicio) - ahora) - Math.abs(Date.parse(b.inicio) - ahora))[0];
    return cerca?.turno_ref ?? SIN_TURNO;
  }, [deHoy, dentro, turnoActivo, ahora]);
  const seleccion = elegido ?? sugerido;

  useEffect(() => {
    if (!usaUbicacion) return;
    let vivo = true;
    medirUbicacion().then((r) => vivo && setUbicacion(r.geocerca));
    return () => { vivo = false; };
  }, [usaUbicacion, medirUbicacion]);

  async function pulsar() {
    setEnviando(true);
    setError("");
    try {
      setUltimo(await fichar(dentro ? "salida" : "entrada", seleccion === SIN_TURNO ? null : seleccion));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const bloqueada = sede?.geocerca_modo === "exigir" && ubicacion !== "dentro";
  const delDia = recibos.filter((r) => fechaLocal(new Date(r.guardado_en).toISOString(), tz) === hoy);

  return (
    <>
      <h1>Fichaje</h1>
      {!conRed ? <Aviso tipo="info">Sin conexión. Guardado en el móvil, se enviará al volver la conexión. Fichar funciona igual sin red.</Aviso> : null}

      <section className="tarjeta pila" aria-labelledby="h-turno">
        <h2 id="h-turno">{dentro ? "¿Con qué turno sales?" : "¿Quieres fichar?"}</h2>
        <div role="radiogroup" aria-labelledby="h-turno" className="pila-s">
          {deHoy.map((t) => (
            <label key={t.turno_ref} className="fila" style={{ padding: "8px 10px", border: `1.5px solid ${seleccion === t.turno_ref ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: seleccion === t.turno_ref ? "var(--acento-suave)" : "#fff" }}>
              <input type="radio" name="turno" checked={seleccion === t.turno_ref} onChange={() => setElegido(t.turno_ref)} disabled={dentro && turnoActivo !== null && turnoActivo !== t.turno_ref} />
              <span><strong>{horaLocal(t.inicio, tz)} – {horaLocal(t.fin, tz)}</strong> · {t.puesto ?? "Sin puesto"} <span className={`insignia ${TEXTO_CRUCE[t.cruce].tono}`}>{TEXTO_CRUCE[t.cruce].texto}</span></span>
            </label>
          ))}
          <label className="fila" style={{ padding: "8px 10px", border: `1.5px solid ${seleccion === SIN_TURNO ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: seleccion === SIN_TURNO ? "var(--acento-suave)" : "#fff" }}>
            <input type="radio" name="turno" checked={seleccion === SIN_TURNO} onChange={() => setElegido(SIN_TURNO)} />
            <span><strong>Fichar sin turno</strong><br /><span className="pequeno suave">El fichaje se guarda, pero no se compara con ningún turno.</span></span>
          </label>
        </div>
        {usaUbicacion ? (
          <p className="pequeno" data-testid="estado-ubicacion" role="status">
            {ubicacion === null || ubicacion === "midiendo" ? "Comprobando tu ubicación…" : ubicacion === "dentro" ? "Estás en la zona de la sede." : ubicacion === "fuera" ? "Estás fuera de la zona de la sede." : "No se pudo confirmar tu ubicación."}
            {" "}<span className="suave">La posición solo se usa en el instante de fichar y no se envía: solo se declara dentro, fuera o desconocida.</span>
          </p>
        ) : null}
      </section>

      <button className={`boton-fichar${dentro ? " salida" : ""}`} onClick={() => void pulsar()} disabled={enviando || !colaLista || bloqueada} data-testid="boton-fichar">
        <IcoToque />
        {dentro ? "Fichar salida" : "Fichar entrada"}
        <small>{enviando ? "Guardando…" : "Un toque. Se guarda en el móvil."}</small>
      </button>
      {bloqueada ? <Aviso tipo="aviso">Esta sede exige estar dentro de su zona para fichar.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      {ultimo ? (
        <div className="alerta ok" role="status" data-testid="recibo-ultimo">
          <div>
            <strong>{ultimo.recibo.event_type === "entrada" ? "Entrada" : "Salida"} registrada</strong><br />
            <span data-testid="recibo-texto">{recibos.find((r) => r.event_id === ultimo.recibo.event_id) ? textoRecibo(recibos.find((r) => r.event_id === ultimo.recibo.event_id)!) : textoRecibo(ultimo.recibo)}</span>
            <br /><span className="pequeno">Código <strong>{ultimo.recibo.codigo}</strong>{ultimo.geocerca ? ` · ubicación: ${ultimo.geocerca}` : ""}</span>
          </div>
        </div>
      ) : null}

      <section className="pila" aria-labelledby="h-hoy-marcas">
        <h2 id="h-hoy-marcas">Fichajes de hoy en este móvil</h2>
        {delDia.length === 0 ? <p className="suave">Todavía no has fichado hoy desde este móvil.</p> : (
          <ul className="lista-recibos" data-testid="lista-recibos">
            {delDia.map((r) => <FilaRecibo key={r.event_id} r={r} tz={tz} />)}
          </ul>
        )}
        {(contadores?.rechazados ?? 0) > 0 ? <Aviso tipo="aviso">{contadores?.rechazados} fichaje(s) no los aceptó el servidor. Habla con tu supervisor.</Aviso> : null}
      </section>
    </>
  );
}

function FilaRecibo({ r, tz }: { r: Recibo; tz: string }) {
  return (
    <li className="tarjeta" style={{ padding: 12 }}>
      <strong>{r.event_type === "entrada" ? "Entrada" : "Salida"} · {horaLocal(new Date(r.guardado_en).toISOString(), tz)}</strong>
      <br /><span className="pequeno suave">{textoRecibo(r, undefined, tz)} · código {r.codigo}</span>
    </li>
  );
}
