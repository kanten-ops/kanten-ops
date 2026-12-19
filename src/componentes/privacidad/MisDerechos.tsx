"use client";

// «Mis derechos»: la persona pide acceso, rectificación, supresión, limitación, oposición o portabilidad y la solicitud llega a la empresa
// responsable, que la atiende desde su consola. Queda registrada con fecha y plazo en el servidor y en el registro de auditoría de la
// empresa. Nada se guarda en el navegador: sin red se dice y no se encola, porque lo que la persona escribe puede ser un dato personal.
import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida, useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { privacidadApi } from "@/privacidad/api";
import { DETALLE_MAX, fechaLarga, validarSolicitud, type MiSolicitud } from "@/privacidad/logica";
import { DERECHOS, ENLACES, ESTADO_SOLICITUD, TEXTOS_DERECHOS as T, rellenar } from "@/privacidad/textos";

export default function MisDerechos() {
  const { cliente, perfil } = useSesionLista();
  const conRed = useConRed();
  const [lista, setLista] = useState<MiSolicitud[] | null>(null);
  const [derecho, setDerecho] = useState("acceso");
  const [detalle, setDetalle] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [enviada, setEnviada] = useState("");
  const esAdmin = perfil.rol === "admin_tenant";

  const cargar = useCallback(async () => {
    if (esAdmin) return;
    try { setLista(await privacidadApi.misSolicitudes(cliente)); } catch { setLista((l) => l ?? []); }
  }, [cliente, esAdmin]);
  useCargaDiferida(cargar);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setEnviada("");
    const p = validarSolicitud(derecho, detalle);
    if (p.derecho || p.detalle) return setError(p.derecho ?? p.detalle ?? "");
    if (!conRed) return setError(T.sinConexion);
    setOcupado(true);
    try {
      const r = await privacidadApi.solicitar(cliente, derecho, detalle);
      setEnviada(rellenar(T.enviada, { fecha: fechaLarga(r.vence_en) }));
      setDetalle("");
      await cargar();
    } catch (x) {
      const err = aErrorApi(x);
      setError(err.sinRed ? T.sinConexion : err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <h1>{T.titulo}</h1>
      {esAdmin ? (
        <section className="tarjeta pila" data-testid="derechos-admin">
          <Aviso tipo="info">{T.esAdmin}</Aviso>
          <Link className="btn" href={ENLACES.derechosConsola}>Ir a Privacidad y derechos</Link>
          <p className="pequeno suave" style={{ margin: 0 }}>{T.cuentaOpskron}</p>
        </section>
      ) : (
        <>
          <form className="tarjeta pila" onSubmit={(e) => void enviar(e)} aria-labelledby="t-derechos" data-testid="form-derechos">
            <h2 id="t-derechos" style={{ fontSize: 17, margin: 0 }}>{T.elige}</h2>
            <p className="suave" style={{ margin: 0 }}>{T.intro}</p>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
              <legend className="solo-lector">{T.elige}</legend>
              {DERECHOS.map((d) => (
                <label key={d.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
                  <input type="radio" name="derecho" value={d.id} checked={derecho === d.id} onChange={() => setDerecho(d.id)} style={{ marginTop: 4 }} data-testid={`derecho-${d.id}`} />
                  <span><span className="negrita">{d.nombre}</span> <span className="suave pequeno">{d.ayuda}</span></span>
                </label>
              ))}
            </fieldset>
            <div className="campo">
              <label htmlFor="derechos-detalle">{T.detalle}</label>
              <textarea id="derechos-detalle" maxLength={DETALLE_MAX} value={detalle} onChange={(e) => setDetalle(e.target.value)} data-testid="derechos-detalle" />
              <span className="ayuda">{T.detalleAyuda}</span>
            </div>
            {!conRed ? <Aviso tipo="info">{T.sinConexion}</Aviso> : null}
            {error ? <Aviso tipo="error">{error}</Aviso> : null}
            {enviada ? <Aviso tipo="ok" rol="status"><span data-testid="solicitud-enviada">{enviada}</span></Aviso> : null}
            <button className="btn btn-primario" style={{ minHeight: 52 }} type="submit" disabled={ocupado} data-testid="enviar-derecho">{ocupado ? T.enviando : T.enviar}</button>
          </form>
          <section className="tarjeta pila" aria-labelledby="t-mis-solicitudes">
            <h2 id="t-mis-solicitudes" style={{ fontSize: 17, margin: 0 }}>{T.misSolicitudes}</h2>
            {lista === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">{T.sinSolicitudes}</div> : (
              <ul className="pila" style={{ listStyle: "none", padding: 0, margin: 0 }} data-testid="mis-solicitudes">
                {lista.map((s) => (
                  <li key={s.id} className="pila-s" data-testid="mi-solicitud" data-estado={s.estado}>
                    <div className="fila-envuelta">
                      <strong>{DERECHOS.find((d) => d.id === s.derecho)?.nombre ?? s.derecho}</strong>
                      <span className={`insignia${s.estado === "resuelta" ? " info" : s.estado === "denegada" ? " aviso" : " neutra"}`}>{ESTADO_SOLICITUD[s.estado] ?? s.estado}</span>
                    </div>
                    <p className="pequeno suave" style={{ margin: 0 }}>Enviada el {fechaLarga(s.recibida_en)}. {T.fechaLimite}: {fechaLarga(s.vence_en)}.</p>
                    {s.nota ? <p style={{ margin: 0 }}><span className="negrita">{T.respuesta}:</span> {s.nota}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="pequeno suave">{T.cuentaOpskron}</p>
          <p className="pequeno suave">{T.reclamar}</p>
        </>
      )}
      <p className="pequeno"><Link href={perfil.trabajadores.length > 0 ? ENLACES.misDatos : ENLACES.capaCompleta}>Cómo se usan tus datos</Link></p>
    </>
  );
}
