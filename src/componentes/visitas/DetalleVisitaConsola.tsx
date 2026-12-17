"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import InformeVista from "./InformeVista";
import { estilos } from "@/componentes/activos/comun";
import { useAlmacen } from "@/componentes/activos/useAlmacen";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaCorta, hora } from "@/activos/formato";
import type { InformePublico, VisitaFila } from "@/activos/tipos";

function Detalle() {
  const id = useSearchParams().get("id") ?? "";
  const { cliente, perfil } = useSesionLista();
  const almacen = useAlmacen();
  const { trabajadores } = useDatosConsola();
  const [v, setV] = useState<VisitaFila | null | "no">(null);
  const [informe, setInforme] = useState<InformePublico | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [verif, setVerif] = useState<{ integro: boolean; motivos: string[] } | null>(null);
  const puede = perfil.rol !== "operario";

  const cargar = useCallback(async () => {
    try {
      const f = (await leer<VisitaFila>(cliente.from("act_visitas").select("*").eq("id", id)))[0];
      if (!f) { setV("no"); return; }
      setV(f); setToken(f.token);
      if (f.token) {
        const r = await cliente.schema("pub_visitas").rpc("informe", { p_token: f.token });
        setInforme((r.data ?? null) as InformePublico | null);
      }
    } catch (e) { setError((e as Error).message); }
  }, [cliente, id]);
  useCargaDiferida(cargar);

  async function accion(fn: () => Promise<unknown>, ok: string) {
    setError(null);
    try { await fn(); setAviso(ok); await cargar(); } catch (e) { setError((e as Error).message); }
  }
  const publica = token ? `${window.location.origin}/v/?t=${token}` : "";
  if (v === null) return error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>;
  if (v === "no") return <Aviso tipo="aviso">No encuentro esa visita. <Link href="/consola/visitas">Volver</Link></Aviso>;

  return (
    <div className="pila" data-testid="detalle-visita">
      <div className="cabecera-pagina"><Link className="btn btn-s" href="/consola/visitas">← Visitas</Link><h1 style={{ margin: 0 }}>{v.inmueble}</h1><span className="insignia neutra">{v.estado === "cerrada" ? "Cerrada" : v.estado === "en_curso" ? "En curso" : v.estado === "cancelada" ? "Cancelada" : "Programada"}</span></div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      <div className="tarjeta pila-s">
        {([["Cliente", v.cliente], ["Servicio", v.servicio], ["Fecha", `${fechaCorta(v.fecha)}${v.hora ? ` ${v.hora.slice(0, 5)}` : ""}`], ["Técnico", v.nombre ?? (v.worker_ref ? "Asignado" : "Sin asignar")],
          ["Llegada", v.llegada_en ? `${hora(v.llegada_en)} · ${v.geocerca === "dentro" ? "dentro del inmueble" : v.geocerca === "fuera" ? "fuera de la zona" : "sin ubicación comprobada"}` : "—"],
          ["Avance", v.estado === "programada" ? "—" : `${v.tareas_hechas}/${v.tareas_total} tareas · ${v.fotos} fotos · ${v.incidencias} incidencias`]] as const)
          .map(([k, val]) => <div className={estilos.linea} key={k}><span>{k}</span><span>{val}</span></div>)}
        <div className={estilos.acciones}>
          {puede && v.estado === "programada" ? <button className="btn btn-peligro" onClick={() => void accion(() => llamar(cliente, "act_cancelar_visita", { p_visita: v.id }), "Visita cancelada.")}>Cancelar visita</button> : null}
          {puede && v.estado === "programada" ? <select aria-label="Asignar técnico" defaultValue="" onChange={(e) => void accion(() => llamar(cliente, "act_asignar_visita", { p_visita: v.id, p_worker: e.target.value || null }), "Técnico asignado.")} style={{ width: "auto" }}>
            <option value="">Asignar técnico…</option>{trabajadores.filter((t) => t.sede_id === v.sede_id && t.estado !== "baja").map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}</select> : null}
        </div>
      </div>

      {v.estado === "cerrada" && token ? (
        <section className="tarjeta pila-s" aria-label="Enlace público">
          <h2 style={{ margin: 0 }}>Enlace del informe</h2>
          <p className="suave">Quien tenga el enlace ve este informe sin contraseña y puede comprobar que no se alteró. Puedes anularlo y generar otro.</p>
          <input readOnly value={publica} aria-label="Enlace público del informe" onFocus={(e) => e.currentTarget.select()} data-testid="enlace-publico" />
          <div className={estilos.acciones}>
            <button className="btn" onClick={() => void navigator.clipboard?.writeText(publica)}>Copiar enlace</button>
            <a className="btn" href={publica} target="_blank" rel="noreferrer">Abrir como lo ve el cliente</a>
            {puede ? <button className="btn" onClick={() => void accion(async () => { const r = await llamar<{ integro: boolean; motivos: string[] }>(cliente, "act_verificar_informe", { p_visita: v.id }); setVerif(r); }, "Verificación hecha.")}>Verificar integridad</button> : null}
            {puede ? <button className="btn btn-peligro" onClick={() => void accion(() => llamar(cliente, "act_enlace_informe", { p_visita: v.id, p_regenerar: true }), "Enlace regenerado: el anterior ya no vale.")}>Generar otro enlace</button> : null}
          </div>
          {verif ? <div className={estilos.sello} data-ok={verif.integro ? "1" : "0"} role="status">{verif.integro ? "Íntegro: la huella coincide con el libro." : `Alterado: ${verif.motivos.join(", ")}`}</div> : null}
        </section>
      ) : null}
      {informe && token ? <InformeVista informe={informe} token={token} urlPublica={publica} cargarArchivo={async (aid) => { const r = await almacen.leer(aid); return r?.integro ? r.src : null; }} /> : null}
    </div>
  );
}

export default function DetalleVisitaConsola() {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Detalle /></Suspense>;
}
