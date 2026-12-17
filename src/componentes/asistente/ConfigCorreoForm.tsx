"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import { aErrorApi, leer, llamar } from "../../lib/api";
import { useCargaDiferida } from "../../lib/efectos";
import type { ClienteKanten } from "../../lib/supabase";
import { CONFIG_VACIA, validarConfigCorreo, type ConfigCorreo } from "../../avisos/envio-correo";
import { T } from "../../conocimiento/textos";
import estilos from "../conocimiento/conocimiento.module.css";

interface FilaCola { id: string; destinatario: string; asunto: string; estado: string; creado_en: string }

export default function ConfigCorreoForm({ cliente, esAdmin }: { cliente: ClienteKanten; esAdmin: boolean }) {
  const [c, setC] = useState<ConfigCorreo>(CONFIG_VACIA);
  const [cola, setCola] = useState<FilaCola[]>([]);
  const [errores, setErrores] = useState<string[]>([]);
  const [ok, setOk] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const f = await leer<ConfigCorreo>(cliente.from("correo_config").select("proveedor,host,puerto,seguridad,usuario,remitente_nombre,remitente_email,secreto_ref,activo").limit(1));
      if (f[0]) setC({ ...CONFIG_VACIA, ...f[0], remitente_nombre: f[0].remitente_nombre ?? "" });
      setCola(await leer<FilaCola>(cliente.from("avisos_cola").select("id,destinatario,asunto,estado,creado_en").order("creado_en", { ascending: false }).limit(20)));
    } catch (e) { setErrores([aErrorApi(e).message]); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const cambiar = <K extends keyof ConfigCorreo>(k: K, v: ConfigCorreo[K]) => { setC((x) => ({ ...x, [k]: v })); setOk(false); };

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const err = validarConfigCorreo(c);
    setErrores(err);
    if (err.length) return;
    try { await llamar(cliente, "guardar_correo", { p: c }); setOk(true); } catch (x) { setErrores([aErrorApi(x).message]); }
  }

  return (
    <div className="pila" data-testid="config-correo">
      <h1>{T.correoTitulo}</h1>
      <p className="suave">{T.correoIntro}</p>
      {!esAdmin ? <Aviso tipo="info">{T.correoSoloAdmin}</Aviso> : null}
      <Aviso tipo="aviso">{T.correoSoloCola}</Aviso>
      {errores.length ? <Aviso tipo="error"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></Aviso> : null}
      {ok ? <Aviso tipo="ok">{T.guardado}</Aviso> : null}
      <form className="pila" onSubmit={guardar}>
        <fieldset className="pila" disabled={!esAdmin} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="campo"><label htmlFor="co-p">{T.correoProveedor}</label>
            <select id="co-p" value={c.proveedor} onChange={(e) => cambiar("proveedor", e.target.value as ConfigCorreo["proveedor"])}>
              <option value="smtp">{T.correoSmtp}</option><option value="api_proveedor">{T.correoApi}</option></select></div>
          <div className={estilos.cuadriculaForm}>
            <div className="campo"><label htmlFor="co-h">{T.correoHost}</label><input id="co-h" value={c.host} autoComplete="off" onChange={(e) => cambiar("host", e.target.value.trim())} /></div>
            <div className="campo"><label htmlFor="co-pu">{T.correoPuerto}</label><input id="co-pu" type="number" inputMode="numeric" value={c.puerto} onChange={(e) => cambiar("puerto", Number(e.target.value))} /></div>
            <div className="campo"><label htmlFor="co-s">{T.correoSeguridad}</label>
              <select id="co-s" value={c.seguridad} onChange={(e) => cambiar("seguridad", e.target.value as ConfigCorreo["seguridad"])}>
                <option value="tls">TLS</option><option value="starttls">STARTTLS</option><option value="ninguna">Ninguna</option></select></div>
            <div className="campo"><label htmlFor="co-u">{T.correoUsuario}</label><input id="co-u" value={c.usuario} autoComplete="off" onChange={(e) => cambiar("usuario", e.target.value)} /></div>
            <div className="campo"><label htmlFor="co-rn">{T.correoRemitenteNombre}</label><input id="co-rn" value={c.remitente_nombre} onChange={(e) => cambiar("remitente_nombre", e.target.value)} /></div>
            <div className="campo"><label htmlFor="co-re">{T.correoRemitenteEmail}</label><input id="co-re" type="email" value={c.remitente_email} onChange={(e) => cambiar("remitente_email", e.target.value.trim())} /></div>
          </div>
          <div className="campo"><label htmlFor="co-sec">{T.correoSecreto}</label>
            <input id="co-sec" value={c.secreto_ref} autoComplete="off" aria-describedby="co-sec-a" onChange={(e) => cambiar("secreto_ref", e.target.value.trim())} />
            <small id="co-sec-a" className="suave">{T.correoSecretoAyuda}</small></div>
          <label className={estilos.marcar}><input type="checkbox" checked={c.activo} onChange={(e) => cambiar("activo", e.target.checked)} />{T.correoActivo}</label>
          <button type="submit" className="btn btn-primario">{T.guardar}</button>
        </fieldset>
      </form>
      <h2>{T.correoCola}</h2>
      {cola.length === 0 ? <div className="vacio">{T.correoColaVacia}</div> : (
        <ul className={estilos.lista}>{cola.map((f) => (
          <li key={f.id} className="tarjeta"><strong>{f.asunto}</strong><span className="suave" style={{ display: "block" }}>{f.destinatario} · {f.estado}</span></li>
        ))}</ul>
      )}
    </div>
  );
}
