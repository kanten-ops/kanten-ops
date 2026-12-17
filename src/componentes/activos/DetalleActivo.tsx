"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { aErrorApi, leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { descargar, nombreSeguro } from "@/activos/descarga";
import { fechaCorta, fechaHora, hora } from "@/activos/formato";
import { generarPdf, docEtiquetas, docHojaEntrada, docHojaIncidencia, docHojaSalida, type DatosHoja } from "@/activos/pdf";
import { ROTULO_ESTADO, ROTULO_MOVIMIENTO, ROTULO_TIPO_CORTO, type ActivoFila, type MovimientoFila } from "@/activos/tipos";
import EtiquetaQr from "./EtiquetaQr";
import { FormAcuse, FormDevolucion, FormEntrada, FormEstado, FormIncidencia, FormResolver, FormSalida, type Ejecutar, type TrabajadorOpcion } from "./Formularios";
import { useBandejaOpcional } from "./ProveedorBandeja";
import { ArchivoImg, Estado, estilos, useDatosActivos } from "./comun";
import { useAlmacen } from "./useAlmacen";
import { FormCancelarReserva, FormEntregarReserva, FormReserva, ListaReservas } from "./Reservas";

type Modo = "consola" | "app";
type Dialogos = null | "entrada" | "salida" | "reservar" | { cancelarReserva: string } | { entregarReserva: string } | "incidencia" | "estado" | { devolver: string } | { acuse: string } | { resolver: string } | { firmas: MovimientoFila };

function Detalle({ modo }: { modo: Modo }) {
  const { perfil, cliente } = useSesionLista();
  const bandeja = useBandejaOpcional();
  const almacen = useAlmacen();
  const codigo = (useSearchParams().get("c") ?? "").toUpperCase();
  const ficha = perfil.trabajadores[0] ?? null;
  const [sedeId, setSedeId] = useState<string | null>(modo === "app" ? ficha?.sede_id ?? null : null);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);

  // En la consola el código puede ser de cualquier sede: se pregunta primero a qué sede pertenece.
  useCargaDiferida(useCallback(async () => {
    if (modo === "app") return;
    try {
      const r = await leer<{ sede_id: string }>(cliente.from("act_activos").select("sede_id").eq("codigo", codigo).limit(1));
      if (r[0]) setSedeId(r[0].sede_id); else setErrorBusqueda("No encuentro ese código en tu empresa.");
    } catch (e) { setErrorBusqueda((e as Error).message); }
  }, [cliente, codigo, modo]));

  const datos = useDatosActivos(sedeId, bandeja?.version ?? 0);
  const [dialogo, setDialogo] = useState<Dialogos>(null);
  const [movs, setMovs] = useState<MovimientoFila[]>([]);
  const [verif, setVerif] = useState<{ ok: boolean; movimientos: number; fallos: { n: number; motivo: string }[] } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const activo: ActivoFila | undefined = datos.activos.find((a) => a.codigo === codigo);
  const esOperario = perfil.rol === "operario";
  const gestiona = (perfil.rol === "admin_tenant" && perfil.mfa) || perfil.rol === "supervisor";
  const [trabajadores, setTrabajadores] = useState<TrabajadorOpcion[]>([]);
  const miNombre = ficha?.nombre ?? "";
  const exigirFirmas = datos.ajuste.exigir_firmas;

  const cargarHistorial = useCallback(async () => {
    if (!activo) return;
    try {
      setMovs(await leer<MovimientoFila>(cliente.from("act_movimientos").select("*").eq("activo_id", activo.id).order("n", { ascending: false })));
    } catch { /* sin red: el historial no está en la copia local */ }
  }, [cliente, activo]);
  useEffect(() => { const t = setTimeout(() => void cargarHistorial(), 0); return () => clearTimeout(t); }, [cargarHistorial, datos.activos]);
  useEffect(() => {
    if (modo !== "consola") return;
    leer<{ worker_ref: string; nombre: string | null; sede_id: string; estado: string }>(cliente.from("trabajadores").select("worker_ref,nombre,sede_id,estado"))
      .then((t) => setTrabajadores(t.filter((x) => x.sede_id === sedeId && x.estado !== "baja"))).catch(() => {});
  }, [cliente, modo, sedeId]);

  // En la app todo pasa por la bandeja sin red; en la consola se llama directamente.
  const ejecutar: Ejecutar = useMemo(() => async (fn, args, etiqueta, ambito) => {
    if (modo === "app" && bandeja) { await bandeja.encolar({ ambito, fn, args, etiqueta }); return; }
    await almacen.llamar(fn, args);
  }, [modo, bandeja, almacen]);
  const alHecho = useCallback((texto: string) => () => {
    setDialogo(null);
    setAviso(modo === "app" && !bandeja?.conRed ? `${texto} Guardado en el móvil: se enviará al volver la red.` : texto);
    setTimeout(() => void datos.recargar(), modo === "app" ? 600 : 0);
  }, [modo, bandeja, datos]);

  async function verificar() {
    if (!activo) return;
    setErrorAccion(null);
    try { setVerif(await llamar(cliente, "act_verificar_activo", { p_activo: activo.id })); } catch (e) { setErrorAccion(aErrorApi(e).message); }
  }
  async function etiquetaPdf() {
    if (!activo) return;
    descargar(await generarPdf(docEtiquetas([activo], window.location.origin, perfil.tenant.nombre)), `etiqueta_${activo.codigo}.pdf`);
  }
  async function hojaPdf(m: MovimientoFila) {
    if (!activo) return;
    const firma = async (id: string | null) => (id ? (await almacen.leer(id))?.src ?? null : null);
    const [fe, fr] = await Promise.all([firma(m.firma_entrega_id), firma(m.firma_recibe_id)]);
    const base: DatosHoja = {
      empresa: perfil.tenant.nombre, sede: perfil.sedes.find((s) => s.id === activo.sede_id)?.nombre ?? "", fecha: fechaCorta(m.fecha), hora: hora(m.fecha),
      elemento: activo.nombre, codigo: activo.codigo, marca: [activo.marca, activo.modelo].filter(Boolean).join(" "), cantidad: String(m.cantidad ?? ""),
      estado: ROTULO_ESTADO[(m.estado_despues ?? activo.estado) as keyof typeof ROTULO_ESTADO] ?? "", ubicacion: activo.ubicacion ?? "", recibe: m.nombre ?? m.nombre_externo ?? "",
      autoriza: m.autoriza ?? "", destino: m.destino ?? "", prevista: fechaCorta(m.prevista), observaciones: m.nota ?? "", huella: m.hash, firmas: { entrega: fe ?? undefined, recibe: fr ?? undefined },
    };
    let def;
    if (m.tipo === "salida" || m.tipo === "devolucion") def = docHojaSalida(base);
    else if (m.tipo === "incidencia") {
      const inc = datos.incidencias.find((x) => x.id === m.incidencia_id);
      def = docHojaIncidencia({ ...base, firmas: { reporta: fe ?? undefined }, incidencia: { tipo: inc?.tipo, descripcion: inc?.descripcion, detectada: fechaHora(inc?.detectada_en), lugar: inc?.lugar ?? "", urgente: inc?.urgente, accion: inc?.accion_solicitada ?? "" } });
    } else def = docHojaEntrada({ ...base, entrega: m.nombre_externo ?? "", recibe: "" });
    descargar(await generarPdf(def), `hoja_${m.tipo}_${nombreSeguro(activo.codigo)}.pdf`);
  }

  if (errorBusqueda) return <Aviso tipo="aviso">{errorBusqueda} <Link href={modo === "app" ? "/app/activos" : "/consola/activos"}>Volver al inventario</Link></Aviso>;
  if (datos.cargando) return <p role="status" className="suave">Cargando…</p>;
  if (datos.error) return <Aviso tipo="error">{datos.error}</Aviso>;
  const volver = modo === "app" ? "/app/activos" : "/consola/activos";
  if (!activo) return <Aviso tipo="aviso">El código {codigo} no está en el inventario de tu sede. <Link href={volver}>Volver al inventario</Link></Aviso>;

  const prestamosAbiertos = datos.prestamos.filter((p) => p.activo_id === activo.id && p.estado === "abierto");
  const mios = prestamosAbiertos.filter((p) => (esOperario ? p.mio : true));
  const incidencias = datos.incidencias.filter((i) => i.activo_id === activo.id);
  const reservasActivo = datos.reservas.filter((r) => r.activo_id === activo.id && (r.estado === "reservada" || r.estado === "en_curso"));
  const fueraDeServicio = ["averia", "danado", "mantenimiento", "perdido", "baja"].includes(activo.estado);
  const abierto = (d: Dialogos) => (typeof d === "object" && d !== null ? d : null);
  const dd = abierto(dialogo);

  return (
    <div className="pila" data-testid="detalle-activo">
      <div className="cabecera-pagina">
        <Link className="btn btn-s" href={volver}>← Inventario</Link>
        <h1 style={{ margin: 0 }}>{activo.nombre}</h1>
        <Estado e={activo.estado} />
      </div>
      {datos.desdeCopia ? <Aviso tipo="aviso">Sin conexión: estás viendo la copia guardada en el móvil el {fechaHora(new Date(datos.copiaDe ?? 0).toISOString())}.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {errorAccion ? <Aviso tipo="error">{errorAccion}</Aviso> : null}
      {activo.prestamos_vencidos > 0 ? <Aviso tipo="error">Hay {activo.prestamos_vencidos} préstamo(s) vencido(s) de este elemento.</Aviso> : null}
      {activo.stock_bajo ? <Aviso tipo="aviso">Quedan {activo.disponible} {activo.unidad}: por debajo del aviso ({activo.cantidad_minima}).</Aviso> : null}

      <div className="tarjeta" style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}>
        <div>
          {([["Código", activo.codigo], ["Categoría", activo.categoria ?? "—"], ["Ubicación", activo.ubicacion ?? "—"], ["Marca / modelo", [activo.marca, activo.modelo].filter(Boolean).join(" ") || "—"],
            ["Nº de serie", activo.num_serie ?? "—"], ["Cantidad", `${activo.cantidad} ${activo.unidad} (${activo.fuera} fuera, ${activo.disponible} disponibles)`], ["Observaciones", activo.observaciones ?? "—"]] as const)
            .map(([k, v]) => <div className={estilos.linea} key={k}><span>{k}</span><span style={{ textAlign: "right" }}>{v}</span></div>)}
        </div>
        <div style={{ textAlign: "center" }}>
          <EtiquetaQr codigo={activo.codigo} nombre={activo.nombre} lado={120} />
          {modo === "consola" ? <div style={{ marginTop: 6 }}><button className="btn btn-s" onClick={() => void etiquetaPdf()}>Etiqueta en PDF</button></div> : null}
        </div>
      </div>

      <div className={estilos.acciones} data-testid="acciones-activo">
        <button className="btn btn-primario" onClick={() => setDialogo("salida")} disabled={fueraDeServicio || activo.disponible <= 0}>Salida o préstamo</button>
        <button className="btn" onClick={() => setDialogo("reservar")} disabled={fueraDeServicio} data-testid="boton-reservar">Reservar</button>
        <button className="btn" onClick={() => setDialogo("entrada")}>Entrada</button>
        <button className="btn btn-peligro" onClick={() => setDialogo("incidencia")}>Parte de avería, daño o pérdida</button>
        {modo === "consola" && gestiona ? <button className="btn" onClick={() => setDialogo("estado")}>Estado y ubicación</button> : null}
        {modo === "consola" ? <button className="btn" onClick={() => void verificar()}>Verificar cadena del libro</button> : null}
      </div>
      {verif ? <div className={estilos.sello} data-ok={verif.ok ? "1" : "0"} role="status">{verif.ok ? `Cadena íntegra: ${verif.movimientos} movimientos coinciden con el libro.` : `Cadena alterada: ${verif.fallos.map((f) => `#${f.n} ${f.motivo}`).join(", ")}`}</div> : null}

      <section className="tarjeta pila-s" aria-labelledby="h-prestamos">
        <h2 id="h-prestamos" style={{ margin: 0 }}>Préstamos abiertos</h2>
        {mios.length === 0 ? <p className="suave">Nada prestado ahora.</p> : mios.map((p) => (
          <div key={p.id} className={estilos.item} data-alerta={p.vencido ? "1" : "0"}>
            <div>
              <strong>{p.cantidad} × {p.nombre ?? p.nombre_externo ?? (p.mio ? "Tú" : "Otra persona")}</strong>
              <div className="suave">{p.destino ?? "Sin destino"} · salió el {fechaCorta(p.salida_en)}{p.prevista ? ` · prevista ${fechaCorta(p.prevista)}` : " · sin fecha de devolución"}</div>
              {p.vencido ? <span className="insignia error">Vencido hace {p.dias_retraso} día(s)</span> : null}
            </div>
            {(esOperario ? p.mio : true) ? <button className="btn btn-primario btn-s" onClick={() => setDialogo({ devolver: p.id })}>Devolver</button> : null}
          </div>
        ))}
      </section>

      <section className="tarjeta pila-s" aria-labelledby="h-reservas">
        <h2 id="h-reservas" style={{ margin: 0 }}>Reservas</h2>
        <ListaReservas reservas={reservasActivo} puedeCancelar={() => true} puedeEntregar alCancelar={(r) => setDialogo({ cancelarReserva: r.id })} alEntregar={(r) => setDialogo({ entregarReserva: r.id })} vacio="Sin reservas próximas." />
      </section>

      <section className="tarjeta pila-s" aria-labelledby="h-partes">
        <h2 id="h-partes" style={{ margin: 0 }}>Partes de incidencia</h2>
        {incidencias.length === 0 ? <p className="suave">Sin partes.</p> : incidencias.map((i) => (
          <div key={i.id} className={estilos.item} data-alerta={i.urgente && i.estado !== "resuelta" ? "1" : "0"}>
            <div style={{ flex: 1 }}>
              <strong>{ROTULO_TIPO_CORTO[i.tipo]}{i.urgente ? " · URGENTE" : ""}</strong> <span className="insignia neutra">{i.estado === "abierta" ? "Abierto" : i.estado === "en_revision" ? "En revisión" : "Resuelto"}</span>
              <div>{i.descripcion}</div>
              <div className="suave">{fechaHora(i.detectada_en)}{i.lugar ? ` · ${i.lugar}` : ""}{i.accion_solicitada ? ` · Pide: ${i.accion_solicitada}` : ""}{i.resolucion ? ` · Resuelto: ${i.resolucion}` : ""}</div>
              {i.foto_id ? <ArchivoImg id={i.foto_id} alt="Foto del parte" className={estilos.fotoMini} /> : null}
            </div>
            {modo === "consola" && gestiona && i.estado === "abierta" ? <button className="btn btn-s" onClick={() => setDialogo({ acuse: i.id })}>Acusar recibo</button> : null}
            {modo === "consola" && gestiona && i.estado !== "resuelta" ? <button className="btn btn-s" onClick={() => setDialogo({ resolver: i.id })}>Resolver</button> : null}
          </div>
        ))}
      </section>

      {modo === "consola" || movs.length > 0 ? (
        <section className="tarjeta" aria-labelledby="h-hist">
          <h2 id="h-hist" style={{ marginTop: 0 }}>Historial inalterable</h2>
          <p className="suave">Cada movimiento se anota en el libro del cliente con su huella; no se puede borrar ni cambiar.</p>
          <ul className={estilos.hist} data-testid="historial">
            {movs.map((m) => (
              <li key={m.id}>
                <div><strong>#{m.n} {ROTULO_MOVIMIENTO[m.tipo] ?? m.tipo}</strong><br /><span className="suave">{fechaHora(m.fecha)}</span></div>
                <div>
                  {m.cantidad !== null ? `${m.cantidad} ud. ` : ""}{m.nombre ?? m.nombre_externo ? `· ${m.nombre ?? m.nombre_externo} ` : ""}{m.estado_antes && m.estado_despues && m.estado_antes !== m.estado_despues ? `· ${m.estado_antes} → ${m.estado_despues} ` : ""}{m.nota ? `· ${m.nota}` : ""}
                  <div className={estilos.hash}>huella {m.hash.slice(0, 24)}… · libro #{m.auditoria_seq}</div>
                  <div className={estilos.acciones} style={{ marginTop: 4 }}>
                    {m.firma_entrega_id || m.firma_recibe_id ? <button className="btn btn-s" onClick={() => setDialogo({ firmas: m })}>Ver firmas</button> : null}
                    {modo === "consola" && ["salida", "devolucion", "alta", "entrada", "incidencia"].includes(m.tipo) ? <button className="btn btn-s" onClick={() => void hojaPdf(m)}>Hoja en PDF</button> : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {dialogo === "entrada" ? <FormEntrada activo={activo} ubicaciones={datos.ubicaciones} miNombre={miNombre} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Entrada registrada.")} /> : null}
      {dialogo === "reservar" ? <FormReserva activo={activo} trabajadores={trabajadores} esOperario={esOperario} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Reserva registrada.")} /> : null}
      {dd && "cancelarReserva" in dd ? (() => { const r = datos.reservas.find((x) => x.id === dd.cancelarReserva); return r ? <FormCancelarReserva reserva={r} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Reserva cancelada.")} /> : null; })() : null}
      {dd && "entregarReserva" in dd ? (() => { const r = datos.reservas.find((x) => x.id === dd.entregarReserva); return r ? <FormEntregarReserva reserva={r} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Reserva entregada.")} /> : null; })() : null}
      {dialogo === "salida" ? <FormSalida activo={activo} trabajadores={trabajadores} esOperario={esOperario} miNombre={miNombre} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Préstamo registrado.")} /> : null}
      {dialogo === "incidencia" ? <FormIncidencia activo={activo} miNombre={miNombre} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Parte enviado.")} /> : null}
      {dialogo === "estado" ? <FormEstado activo={activo} ubicaciones={datos.ubicaciones} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Cambios guardados.")} /> : null}
      {dd && "devolver" in dd ? (() => { const p = datos.prestamos.find((x) => x.id === dd.devolver); return p ? <FormDevolucion prestamo={p} miNombre={miNombre} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Devolución registrada.")} /> : null; })() : null}
      {dd && "acuse" in dd ? <FormAcuse incidenciaId={dd.acuse} activoId={activo.id} miNombre={miNombre} exigirFirmas={exigirFirmas} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Acuse firmado.")} /> : null}
      {dd && "resolver" in dd ? <FormResolver incidenciaId={dd.resolver} activoId={activo.id} ejecutar={ejecutar} onCerrar={() => setDialogo(null)} onHecho={alHecho("Parte resuelto.")} /> : null}
      {dd && "firmas" in dd ? (
        <Dialogo titulo={`Firmas del movimiento #${dd.firmas.n}`} onCerrar={() => setDialogo(null)}>
          <div className="pila"><div><span className="etiqueta">Quien entrega</span><ArchivoImg id={dd.firmas.firma_entrega_id} alt="Firma de quien entrega" className={estilos.fotoGrande} /></div>
            <div><span className="etiqueta">Quien recibe</span><ArchivoImg id={dd.firmas.firma_recibe_id} alt="Firma de quien recibe" className={estilos.fotoGrande} /></div></div>
          <div className="modal-pie"><button className="btn" onClick={() => setDialogo(null)}>Cerrar</button></div>
        </Dialogo>
      ) : null}
    </div>
  );
}

export default function DetalleActivo({ modo }: { modo: Modo }) {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Detalle modo={modo} /></Suspense>;
}
