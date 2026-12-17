"use client";

import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { crearInvitaciones, crearRecuperacion, type FilaInvitacion, type InvitacionCreada } from "@/altas/cliente-altas";
import { enlaceInvitacion, enlaceRecuperacion } from "@/altas/codigos";
import { qrSvg } from "@/altas/qr";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes } from "@/lib/tiempo";
import estilos from "./altas.module.css";

const ESTADO: Record<FilaInvitacion["estado"], { texto: string; clase: string }> = {
  pendiente: { texto: "Pendiente", clase: "info" }, usada: { texto: "Usada", clase: "" }, caducada: { texto: "Caducada", clase: "aviso" }, revocada: { texto: "Anulada", clase: "neutra" },
};

interface Entrega { titulo: string; items: { nombre: string; sede: string; codigo: string; enlace: string; caduca: string }[] }

export default function PanelInvitaciones() {
  const { cliente } = useSesionLista();
  const { sedes, trabajadores, esAdmin, recargar } = useDatosConsola();
  const [invitaciones, setInvitaciones] = useState<FilaInvitacion[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sedeFiltro, setSedeFiltro] = useState("");
  const [dias, setDias] = useState(14);
  const [rol, setRol] = useState("operario");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [entrega, setEntrega] = useState<Entrega | null>(null);
  const [vista, setVista] = useState<"sin_cuenta" | "con_cuenta" | "enviadas">("sin_cuenta");
  const origen = typeof window === "undefined" ? "" : window.location.origin;

  const cargar = useCallback(async () => {
    try {
      setInvitaciones(await leer<FilaInvitacion>(cliente.from("invitaciones").select("*").order("creada_en", { ascending: false })));
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const sedeNombre = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "—";
  const pendientePor = useMemo(() => new Map(invitaciones.filter((i) => i.estado === "pendiente").map((i) => [i.trabajador_id, i])), [invitaciones]);
  const activos = trabajadores.filter((t) => t.estado !== "baja" && (!sedeFiltro || t.sede_id === sedeFiltro));
  const sinCuenta = activos.filter((t) => !t.con_cuenta);
  const conCuenta = activos.filter((t) => t.con_cuenta);
  const nombreDe = (id: string) => trabajadores.find((t) => t.id === id)?.nombre ?? "Sin nombre";

  const alternar = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const todos = (ids: string[]) => setSel((s) => (ids.every((i) => s.has(i)) ? new Set() : new Set(ids)));

  async function generar(ids: string[]) {
    setOcupado(true);
    setError("");
    try {
      const r = await crearInvitaciones(cliente, ids, dias, rol);
      const items = r.invitaciones.filter((i): i is InvitacionCreada & { codigo: string } => !!i.codigo).map((i) => {
        const t = trabajadores.find((x) => x.id === i.trabajador_id);
        return { nombre: t?.nombre ?? "Sin nombre", sede: sedeNombre(t?.sede_id ?? ""), codigo: i.codigo, enlace: enlaceInvitacion(origen, i.codigo), caduca: i.caduca_en ?? "" };
      });
      const fallos = r.invitaciones.filter((i) => i.error).length;
      if (items.length === 0) setError("No se generó ninguna invitación: " + (fallos ? "las personas elegidas ya tienen cuenta o están de baja." : "no había nadie elegido."));
      else setEntrega({ titulo: `${items.length} ${items.length === 1 ? "invitación" : "invitaciones"} nuevas`, items });
      setSel(new Set());
      await cargar();
      await recargar();
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }

  async function recuperar(id: string) {
    setOcupado(true);
    setError("");
    try {
      const r = await crearRecuperacion(cliente, id, 24);
      const t = trabajadores.find((x) => x.id === id);
      setEntrega({ titulo: "Código de recuperación de acceso", items: [{ nombre: t?.nombre ?? "Sin nombre", sede: sedeNombre(t?.sede_id ?? ""), codigo: r.codigo, enlace: enlaceRecuperacion(origen, r.codigo), caduca: r.caduca_en }] });
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }

  async function revocar(id: string) {
    try { await llamar(cliente, "revocar_invitacion", { p_id: id }); await cargar(); } catch (e) { setError((e as Error).message); }
  }

  if (!esAdmin) return <Aviso tipo="info">Las invitaciones y los códigos de recuperación solo los genera el administrador con segundo factor.</Aviso>;

  const lista = vista === "sin_cuenta" ? sinCuenta : conCuenta;
  return (
    <div className="pila">
      <Aviso tipo="info">No se envía ningún correo: el código se entrega en mano, por mensaje o impreso. Se muestra <strong>una sola vez</strong> al generarlo; si se pierde, se genera otro y el anterior deja de valer.</Aviso>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="fila-envuelta" role="tablist" aria-label="Lista">
        <button role="tab" aria-selected={vista === "sin_cuenta"} className={`btn btn-s${vista === "sin_cuenta" ? " btn-primario" : ""}`} onClick={() => setVista("sin_cuenta")}>Sin cuenta ({sinCuenta.length})</button>
        <button role="tab" aria-selected={vista === "con_cuenta"} className={`btn btn-s${vista === "con_cuenta" ? " btn-primario" : ""}`} onClick={() => setVista("con_cuenta")}>Con cuenta ({conCuenta.length})</button>
        <button role="tab" aria-selected={vista === "enviadas"} className={`btn btn-s${vista === "enviadas" ? " btn-primario" : ""}`} onClick={() => setVista("enviadas")}>Invitaciones ({invitaciones.length})</button>
        <div className="espacio" />
        {sedes.length > 1 ? <label className="fila">Sede <select value={sedeFiltro} onChange={(e) => { setSedeFiltro(e.target.value); setSel(new Set()); }} style={{ width: "auto" }}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label> : null}
      </div>

      {vista === "enviadas" ? (
        invitaciones.length === 0 ? <div className="vacio">Todavía no hay invitaciones.</div> : (
          <div className={estilos.envoltorio}>
            <table className="tabla" data-testid="tabla-invitaciones">
              <thead><tr><th>Persona</th><th>Sede</th><th>Código</th><th>Estado</th><th>Caduca</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>
                {invitaciones.map((i) => (
                  <tr key={i.id}>
                    <td><strong>{nombreDe(i.trabajador_id)}</strong></td><td>{sedeNombre(i.sede_id)}</td>
                    <td><code>····-····-··{i.pista}</code></td>
                    <td><span className={`insignia ${ESTADO[i.estado].clase}`}>{ESTADO[i.estado].texto}</span></td>
                    <td>{diaMes(i.caduca_en.slice(0, 10))}</td>
                    <td>{i.estado === "pendiente" ? <button className="btn btn-s btn-peligro" onClick={() => void revocar(i.id)}>Anular</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : lista.length === 0 ? <div className="vacio">{vista === "sin_cuenta" ? "Todas las personas de esta vista ya tienen cuenta." : "Nadie tiene cuenta todavía."}</div> : (
        <>
          {vista === "sin_cuenta" ? (
            <div className="fila-envuelta">
              <label className="fila"><input type="checkbox" checked={lista.length > 0 && lista.every((t) => sel.has(t.id))} onChange={() => todos(lista.map((t) => t.id))} /> Elegir todas ({lista.length})</label>
              <div className="espacio" />
              <label className="fila">Válida <select value={dias} onChange={(e) => setDias(Number(e.target.value))} style={{ width: "auto" }}>{[3, 7, 14, 30, 90].map((d) => <option key={d} value={d}>{d} días</option>)}</select></label>
              <label className="fila">Rol <select value={rol} onChange={(e) => setRol(e.target.value)} style={{ width: "auto" }}><option value="operario">Operario</option><option value="supervisor">Supervisor</option><option value="dispatcher">Dispatcher</option></select></label>
              <button className="btn btn-primario" data-testid="generar-invitaciones" disabled={ocupado || sel.size === 0} onClick={() => void generar([...sel])}>{ocupado ? "Generando…" : `Generar ${sel.size || ""} invitaciones`}</button>
            </div>
          ) : null}
          <div className={estilos.envoltorio}>
            <table className="tabla" data-testid="tabla-altas-personas">
              <thead><tr>{vista === "sin_cuenta" ? <th style={{ width: 36 }}><span className="solo-lector">Elegir</span></th> : null}<th>Nombre</th><th>Sede</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>
                {lista.slice(0, 200).map((t) => (
                  <tr key={t.id}>
                    {vista === "sin_cuenta" ? <td><input type="checkbox" aria-label={`Elegir a ${t.nombre ?? "persona"}`} checked={sel.has(t.id)} onChange={() => alternar(t.id)} /></td> : null}
                    <td><strong>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</strong></td>
                    <td>{sedeNombre(t.sede_id)}</td>
                    <td>{vista === "sin_cuenta" ? (pendientePor.has(t.id) ? <span className="insignia info">Invitación pendiente</span> : <span className="insignia neutra">Sin invitar</span>) : <span className="insignia">Con cuenta</span>}</td>
                    <td>{vista === "sin_cuenta" ? <button className="btn btn-s" disabled={ocupado} onClick={() => void generar([t.id])}>Invitar</button> : <button className="btn btn-s" disabled={ocupado} onClick={() => void recuperar(t.id)}>Código de recuperación</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lista.length > 200 ? <p className="suave pequeno">Se muestran 200 de {lista.length}. Filtra por sede para ver el resto.</p> : null}
        </>
      )}
      {entrega ? <DialogoEntrega entrega={entrega} onCerrar={() => setEntrega(null)} /> : null}
    </div>
  );
}

function DialogoEntrega({ entrega, onCerrar }: { entrega: Entrega; onCerrar: () => void }) {
  const [copiado, setCopiado] = useState("");
  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); setCopiado(texto); setTimeout(() => setCopiado(""), 1500); } catch { /* sin portapapeles */ }
  }
  return (
    <Dialogo titulo={entrega.titulo} onCerrar={onCerrar} ancho>
      {/* Al imprimir solo sale la hoja de códigos, sin el resto de la consola. */}
      <style>{"@media print { body * { visibility: hidden; } .hoja-imprimible, .hoja-imprimible * { visibility: visible; } .hoja-imprimible { position: absolute; left: 0; top: 0; width: 100%; background: #fff; } }"}</style>
      <div className="pila">
        <Aviso tipo="aviso">Guarda o imprime estos códigos ahora: <strong>no se pueden volver a ver</strong>.</Aviso>
        <div className={`${estilos.hoja} hoja-imprimible`} data-testid="hoja-invitaciones">
          {entrega.items.map((i) => (
            <article key={i.codigo} className={estilos.ficha}>
              <div><strong>{i.nombre}</strong><div className="suave pequeno">{i.sede}</div></div>
              <div dangerouslySetInnerHTML={{ __html: qrSvg(i.enlace, { titulo: `QR de ${i.nombre}` }) }} />
              <div className={estilos.codigo} data-testid="codigo-generado">{i.codigo}</div>
              <div className={estilos.enlace}>{i.enlace}</div>
              <div className="suave pequeno">Válido hasta el {i.caduca ? diaMes(i.caduca.slice(0, 10)) : "—"}. Escanea el QR o escribe el código en {typeof window === "undefined" ? "" : window.location.host}/acceso/invitacion.</div>
              <button className={`btn btn-s ${estilos.noImprimir}`} onClick={() => void copiar(i.enlace)}>{copiado === i.enlace ? "Enlace copiado" : "Copiar enlace"}</button>
            </article>
          ))}
        </div>
        <div className="modal-pie">
          <button className="btn" onClick={onCerrar}>Cerrar</button>
          <button className="btn btn-primario" onClick={() => window.print()}>Imprimir hoja</button>
        </div>
      </div>
    </Dialogo>
  );
}
