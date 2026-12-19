"use client";

import { useCallback, useState } from "react";
import { aprobarDispositivo, misDispositivos, rechazarDispositivo, renombrarDispositivo, revocarDispositivo, revocarLlave } from "@/acceso/api-acceso";
import { registrarLlaveAcceso, soportaLlave, usarLlaveAcceso } from "@/acceso/cliente-acceso";
import type { MisDispositivos as Datos } from "@/acceso/tipos";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesion, useSesionLista } from "@/lib/sesion";
import { fechaHora } from "./formato";

/** Cuenta, «Mis dispositivos»: el móvil actual marcado, las llaves del teléfono y lo que espera tu aprobación. */
export default function MisDispositivos() {
  const { cliente } = useSesionLista();
  const { acceso, refrescarAcceso } = useSesion();
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [codigos, setCodigos] = useState<Record<string, string>>({});
  const cargar = useCallback(async () => {
    try { setD(await misDispositivos(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function hacer(f: () => Promise<unknown>, texto = "") {
    setOcupado(true); setError(""); setMsg("");
    try { await f(); if (texto) setMsg(texto); await cargar(); await refrescarAcceso(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  async function altaLlave() {
    const { data } = await cliente.auth.getSession();
    if (!data.session) throw new Error("La sesión ha caducado.");
    await registrarLlaveAcceso(data.session.access_token, "Mi teléfono");
    await usarLlaveAcceso(data.session.access_token);
  }

  if (!d) return error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>;
  const activos = d.dispositivos.filter((x) => x.estado === "activo");
  const llavesActivas = d.llaves.filter((l) => !l.revocada_en);
  return (
    <>
      <h1>Mis dispositivos</h1>
      <p className="suave">Tu cuenta vive en hasta {d.limite} {d.limite === 1 ? "móvil" : "móviles"}. Si entras desde uno nuevo, el anterior lo aprueba y el más antiguo se retira.</p>
      {d.modo === "apagada" ? <Aviso tipo="info">Tu empresa todavía no usa la vinculación de dispositivos.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {msg ? <Aviso tipo="ok">{msg}</Aviso> : null}

      {d.solicitudes.length > 0 ? (
        <section className="tarjeta pila" aria-labelledby="h-sol" data-testid="solicitudes-propias">
          <h2 id="h-sol">Piden entrar con tu cuenta</h2>
          {d.solicitudes.map((s) => (
            <div key={s.id} className="pila-s">
              <strong>{s.nombre}</strong><span className="pequeno suave">{fechaHora(s.creada_en)}</span>
              <div className="campo"><label htmlFor={`c-${s.id}`}>Código del móvil nuevo</label>
                <CampoSecreto tipo="codigo" id={`c-${s.id}`} className="codigo-otp" maxLength={6} autoCapitalize="characters" value={codigos[s.id] ?? ""} onChange={(e) => setCodigos({ ...codigos, [s.id]: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "") })} /></div>
              <div className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
                <button className="btn btn-primario" disabled={ocupado || (codigos[s.id] ?? "").length !== 6} onClick={() => void hacer(async () => {
                  const r = await aprobarDispositivo(cliente, s.id, codigos[s.id]);
                  if (r.estado === "codigo_incorrecto") throw new Error(`El código no coincide. Te quedan ${r.intentos_restantes ?? 0} intentos.`);
                }, "Dispositivo aprobado.")}>Aprobar con el código</button>
                <button className="btn btn-peligro" disabled={ocupado} onClick={() => void hacer(() => rechazarDispositivo(cliente, s.id), "Solicitud rechazada.")}>No he sido yo</button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      <section className="tarjeta pila" aria-labelledby="h-mios" data-testid="mis-dispositivos">
        <h2 id="h-mios">Móviles vinculados ({activos.length} de {d.limite})</h2>
        {d.dispositivos.length === 0 ? <div className="vacio">Ninguno todavía.</div> : (
          <ul className="pila" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {d.dispositivos.map((x) => (
              <li key={x.id} className="pila-s" style={{ borderBottom: "1px solid var(--linea)", paddingBottom: 8 }}>
                <div className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong>{x.nombre ?? "Móvil"}</strong>
                  {x.actual ? <span className="insignia" data-testid="dispositivo-actual">Este móvil</span> : null}
                  {x.estado === "revocado" ? <span className="insignia neutra">Revocado</span> : null}
                </div>
                <span className="pequeno suave">{x.plataforma ?? ""} · vinculado {fechaHora(x.alta_en)}{x.ultimo_contacto_en ? ` · visto ${fechaHora(x.ultimo_contacto_en)}` : ""}{x.revocado_en ? ` · retirado ${fechaHora(x.revocado_en)}` : ""}</span>
                {x.estado === "activo" ? (
                  <div className="fila" style={{ gap: 8 }}>
                    <button className="btn btn-s" disabled={ocupado} onClick={() => { const n = window.prompt("Nombre de este móvil", x.nombre ?? ""); if (n) void hacer(() => renombrarDispositivo(cliente, x.id, n)); }}>Cambiar nombre</button>
                    <button className="btn btn-s btn-peligro" disabled={ocupado} onClick={() => void hacer(() => revocarDispositivo(cliente, x.id, "perdida"), "Dispositivo retirado.")}>Retirar</button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="tarjeta pila" aria-labelledby="h-llave" data-testid="mis-llaves">
        <h2 id="h-llave">Llave del teléfono</h2>
        <p className="suave">La huella o el rostro desbloquean la llave dentro del teléfono. OpskrOn solo recibe la firma de un reto: nunca tu huella ni tu cara.</p>
        {llavesActivas.length === 0 ? <p>No tienes ninguna llave dada de alta.</p> : (
          <ul className="pila-s" style={{ margin: 0, paddingLeft: 18 }}>{llavesActivas.map((l) => (
            <li key={l.id}>{l.nombre} · alta {fechaHora(l.creada_en)}{l.ultimo_uso ? ` · usada ${fechaHora(l.ultimo_uso)}` : ""} <button className="btn btn-s btn-peligro" disabled={ocupado} onClick={() => void hacer(() => revocarLlave(cliente, l.id), "Llave revocada.")}>Revocar</button></li>))}</ul>
        )}
        {soportaLlave() && (acceso?.factores?.dispositivo || acceso?.factores?.totp || acceso?.factores?.llave) ? (
          <button className="btn btn-primario" disabled={ocupado} onClick={() => void hacer(altaLlave, "Llave dada de alta y comprobada.")} data-testid="alta-llave">Dar de alta la llave de este teléfono</button>
        ) : !soportaLlave() ? <p className="suave pequeno">Este navegador no admite llaves del teléfono.</p> : <p className="suave pequeno">Para dar de alta una llave, este móvil debe estar vinculado.</p>}
      </section>
    </>
  );
}
