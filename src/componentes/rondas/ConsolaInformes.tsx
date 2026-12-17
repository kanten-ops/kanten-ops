"use client";

// Informes de rondas: por ronda, por puesto y por periodo. Cada informe guarda una copia fija de lo que dice, anotada en el libro
// inalterable; aquí se puede verificar, bajar en PDF o Excel y compartir con el cliente final mediante un enlace de solo lectura.
import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import { descargar, nombreSeguro } from "@/activos/descarga";
import { fechaCorta, fechaHora, huellaCorta } from "@/activos/formato";
import { generarPdf } from "@/activos/pdf";
import { docInformeRondas, xlsxInforme } from "@/rondas/informe";
import { ROTULO_ESTADO } from "@/rondas/textos";
import type { InformeCompleto, InformeFila, Ruta, Verificacion } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

const AMBITO: Record<string, string> = { ronda: "Una ronda", puesto: "Un puesto (sede)", periodo: "Un periodo" };
const hoy = () => new Date().toISOString().slice(0, 10);
const mas = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const urlEnlace = (t: string) => `${typeof window === "undefined" ? "" : window.location.origin}/r?t=${t}`;

export default function ConsolaInformes() {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [filas, setFilas] = useState<InformeFila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | "nuevo">(null);
  const [ver, setVer] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try { setFilas(await leer<InformeFila>(cliente.from("ron_informes").select("*").order("generado_en", { ascending: false }).limit(100))); setError(null); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(recargar);

  return (
    <MarcoRondas activa="/consola/rondas/informes" titulo="Informes de rondas" testid="consola-informes" acciones={p.operador ? <button className="btn btn-primario" onClick={() => setDlg("nuevo")} data-testid="nuevo-informe"><IcoMas width={16} height={16} /> Nuevo informe</button> : null}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {filas === null ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">Todavía no hay informes. Genera uno por ronda, por sede o por periodo.</div> : (
        <table className="tabla" data-testid="tabla-informes">
          <thead><tr><th>Informe</th><th>Alcance</th><th>Periodo</th><th>Huella</th><th>Generado</th><th /></tr></thead>
          <tbody>{filas.map((i) => (
            <tr key={i.id} data-testid="fila-informe">
              <td><strong>{i.titulo}</strong>{i.token ? <> <span className="insignia info">Enlace activo</span></> : null}</td><td>{AMBITO[i.ambito]}</td>
              <td>{fechaCorta(`${i.desde}T12:00:00Z`)}{i.hasta !== i.desde ? ` – ${fechaCorta(`${i.hasta}T12:00:00Z`)}` : ""}</td><td><code>{huellaCorta(i.hash)}</code> · libro nº {i.auditoria_seq}</td><td>{fechaHora(i.generado_en)}</td>
              <td><button className="btn btn-s" onClick={() => setVer(i.id)} data-testid="abrir-informe">Abrir</button></td>
            </tr>))}
          </tbody>
        </table>
      )}
      {dlg === "nuevo" ? <FormInforme onCerrar={() => setDlg(null)} onHecho={async (id) => { setDlg(null); await recargar(); setVer(id); }} /> : null}
      {ver ? <VistaInforme id={ver} onCerrar={() => setVer(null)} onCambio={recargar} puedeEnlace={p.operador} /> : null}
    </MarcoRondas>
  );
}

function FormInforme({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (id: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [f, setF] = useState({ ambito: "periodo", sede: p.sedeId ?? "", ruta: "", ronda: "", desde: mas(-7), hasta: hoy(), titulo: "" });
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [rondas, setRondas] = useState<{ id: string; nombre: string; inicio_previsto: string }[]>([]);
  const [error, setError] = useState("");
  useCargaDiferida(useCallback(async () => {
    if (!f.sede) return;
    try {
      setRutas(await leer<Ruta>(cliente.from("ron_rutas").select("*").eq("sede_id", f.sede).order("nombre")));
      setRondas(await leer<{ id: string; nombre: string; inicio_previsto: string }>(cliente.from("ron_rondas").select("id,nombre,inicio_previsto").eq("sede_id", f.sede).in("estado", ["completada", "incompleta", "omitida", "en_curso"]).order("inicio_previsto", { ascending: false }).limit(60)));
    } catch (e) { setError((e as Error).message); }
  }, [cliente, f.sede]));
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    const id = uuidV4();
    try {
      await llamar(cliente, "ron_generar_informe", { p_id: id, p_ambito: f.ambito, p_sede: f.ambito === "periodo" ? f.sede || null : f.sede || null, p_ruta: f.ambito === "ronda" ? null : f.ruta || null, p_ronda: f.ambito === "ronda" ? f.ronda || null : null,
        p_desde: f.ambito === "ronda" ? null : f.desde, p_hasta: f.ambito === "ronda" ? null : f.hasta, p_titulo: f.titulo || null });
      await onHecho(id);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Nuevo informe" onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar} data-testid="form-informe">
        <div className="campo"><label htmlFor="if-amb">Alcance</label><select id="if-amb" value={f.ambito} onChange={(e) => setF({ ...f, ambito: e.target.value })} data-testid="ambito-informe">{Object.entries(AMBITO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div className="campo"><label htmlFor="if-sede">Sede</label><select id="if-sede" value={f.sede} onChange={(e) => setF({ ...f, sede: e.target.value, ruta: "", ronda: "" })}>{f.ambito === "periodo" ? <option value="">Todas las sedes</option> : null}{p.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        {f.ambito === "ronda" ? (
          <div className="campo"><label htmlFor="if-ronda">Ronda</label><select id="if-ronda" required value={f.ronda} onChange={(e) => setF({ ...f, ronda: e.target.value })} data-testid="ronda-informe"><option value="">Elige…</option>{rondas.map((r) => <option key={r.id} value={r.id}>{r.nombre} · {fechaHora(r.inicio_previsto)}</option>)}</select></div>
        ) : (
          <>
            <div className="campo"><label htmlFor="if-ruta">Ruta (opcional)</label><select id="if-ruta" value={f.ruta} onChange={(e) => setF({ ...f, ruta: e.target.value })}><option value="">Todas</option>{rutas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></div>
            <div className="cuadricula-2">
              <div className="campo"><label htmlFor="if-desde">Desde</label><input id="if-desde" type="date" required value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
              <div className="campo"><label htmlFor="if-hasta">Hasta</label><input id="if-hasta" type="date" required value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></div>
            </div>
          </>
        )}
        <div className="campo"><label htmlFor="if-tit">Título (opcional)</label><input id="if-tit" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></div>
        <p className="suave" style={{ margin: 0 }}>Al generarlo se guarda una copia fija y se anota su huella en el libro inalterable. Después nadie puede cambiar lo que dice sin que la verificación lo detecte.</p>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="generar-informe">Generar informe</button></div>
      </form>
    </Dialogo>
  );
}

function VistaInforme({ id, onCerrar, onCambio, puedeEnlace }: { id: string; onCerrar: () => void; onCambio: () => Promise<void>; puedeEnlace: boolean }) {
  const { cliente } = useSesionLista();
  const [inf, setInf] = useState<InformeCompleto | null>(null);
  const [ver, setVer] = useState<Verificacion | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useCargaDiferida(useCallback(async () => {
    try {
      const x = await llamar<InformeCompleto>(cliente, "ron_informe", { p_id: id });
      setInf(x); setVer(x.verificacion);
      const f = await leer<InformeFila>(cliente.from("ron_informes").select("*").eq("id", id));
      setToken(f[0]?.token ?? null);
      const refs = [...new Set(x.contenido.rondas.map((r) => r.worker_ref).filter((r): r is string => !!r))];
      if (refs.length) setNombres(await llamar<Record<string, string>>(cliente, "ron_nombres", { p_refs: refs }).catch(() => ({})));
    } catch (e) { setError((e as Error).message); }
  }, [cliente, id]));

  async function verificar() { try { setVer(await llamar<Verificacion>(cliente, "ron_verificar_informe", { p_id: id })); } catch (e) { setError((e as Error).message); } }
  async function pdf() {
    if (!inf || !ver) return;
    setOcupado(true);
    try {
      const imagenes: Record<string, string> = {};
      for (const f of new Set(inf.contenido.rondas.flatMap((r) => r.incidencias.map((i) => i.foto)).concat(inf.contenido.incidencias.map((i) => i.foto)).filter((v): v is string => !!v))) {
        const d = await llamar<string | null>(cliente, "ron_archivo", { p_id: f }).catch(() => null);
        if (d) imagenes[f] = d;
      }
      const def = docInformeRondas(inf.contenido, { titulo: inf.titulo, hash: inf.hash, verificacion: ver, imagenes, nombres, urlVerificacion: token ? urlEnlace(token) : undefined });
      descargar(await generarPdf(def), `${nombreSeguro(inf.titulo)}.pdf`, "application/pdf");
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  function excel() {
    if (!inf) return;
    descargar(new Blob([xlsxInforme(inf.contenido, nombres) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${nombreSeguro(inf.titulo)}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  async function enlace(accion: "obtener" | "regenerar" | "revocar") {
    try { const t = await llamar<string | null>(cliente, "ron_enlace_informe", { p_id: id, p_accion: accion }); setToken(t); setAviso(accion === "revocar" ? "El enlace ya no funciona." : "Enlace listo."); await onCambio(); } catch (e) { setError((e as Error).message); }
  }
  const r = inf?.contenido.resumen;
  return (
    <Dialogo titulo={inf?.titulo ?? "Informe"} onCerrar={onCerrar} ancho>
      <div className="pila" data-testid="vista-informe">
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
        {!inf || !r ? <p role="status" className="suave">Cargando…</p> : (
          <>
            <div className="fila-envuelta" data-testid="resumen-informe">
              <Cifra t="Cumplimiento" v={r.cumplimiento_pct === null ? "—" : `${r.cumplimiento_pct} %`} /><Cifra t="Rondas" v={r.rondas} /><Cifra t="Completadas" v={r.completadas} /><Cifra t="Incompletas" v={r.incompletas} /><Cifra t="Omitidas" v={r.omitidas} />
              <Cifra t="Puntos leídos" v={`${r.puntos_leidos}/${r.puntos_esperados}`} /><Cifra t="Fuera de orden" v={r.lecturas_fuera_de_orden} /><Cifra t="Rechazadas" v={r.lecturas_rechazadas} /><Cifra t="Incidencias" v={r.incidencias} />
            </div>
            {ver ? (
              <Aviso tipo={ver.integro ? "ok" : "error"} rol="status">
                <span data-testid="estado-verificacion">{ver.integro ? `Íntegro: coincide con el libro (registro nº ${ver.ancla_seq}) y con ${ver.lecturas_verificadas} lecturas.` : `No coincide con el libro: ${(ver.motivos ?? []).join(", ")}.`}</span>
                {" "}Huella <code>{huellaCorta(ver.hash)}</code>. <button className="btn btn-s" onClick={() => void verificar()} data-testid="verificar-informe">Verificar de nuevo</button>
              </Aviso>) : null}
            <table className="tabla"><thead><tr><th>Ronda</th><th>Persona</th><th>Estado</th><th>Puntos</th><th>Observaciones</th></tr></thead>
              <tbody>{inf.contenido.rondas.map((q) => (
                <tr key={q.id}><td>{q.nombre} · {fechaHora(q.inicio_previsto)}</td><td>{q.worker_ref ? nombres[q.worker_ref] ?? "" : ""}</td><td>{ROTULO_ESTADO[q.estado]}</td>
                  <td>{q.puntos.filter((x) => x.leido).length}/{q.puntos.length}</td>
                  <td>{q.puntos.some((x) => x.marcas.includes("fuera_de_orden")) ? "Lecturas fuera de orden. " : ""}{q.incidencias.length ? `${q.incidencias.length} incidencia(s). ` : ""}{q.rechazadas.length ? `${q.rechazadas.length} lectura(s) rechazadas.` : ""}</td></tr>))}
              </tbody></table>
            <div className="fila-envuelta">
              <button className="btn btn-primario" onClick={() => void pdf()} disabled={ocupado} data-testid="informe-pdf">{ocupado ? "Preparando…" : "Descargar PDF"}</button>
              <button className="btn" onClick={excel} data-testid="informe-excel">Descargar Excel</button>
            </div>
            {puedeEnlace ? (
              <section className="tarjeta pila-s" aria-label="Enlace para el cliente">
                <strong>Enlace de solo lectura para el cliente final</strong>
                <span className="suave" style={{ fontSize: 13 }}>Quien lo tenga ve este informe sin entrar en la aplicación y puede verificarlo. Se puede revocar cuando quieras.</span>
                {token ? (
                  <div className="pila-s">
                    <input readOnly value={urlEnlace(token)} aria-label="Enlace público" onFocus={(e) => e.currentTarget.select()} data-testid="url-enlace" />
                    <div className="fila-envuelta">
                      <button className="btn btn-s" onClick={() => { void navigator.clipboard?.writeText(urlEnlace(token)); setAviso("Enlace copiado."); }}>Copiar</button>
                      <button className="btn btn-s" onClick={() => void enlace("regenerar")}>Cambiar enlace</button>
                      <button className="btn btn-s btn-peligro" onClick={() => void enlace("revocar")} data-testid="revocar-enlace">Revocar</button>
                    </div>
                  </div>
                ) : <div><button className="btn" onClick={() => void enlace("obtener")} data-testid="crear-enlace">Crear enlace</button></div>}
              </section>) : null}
          </>
        )}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </Dialogo>
  );
}
const Cifra = ({ t, v }: { t: string; v: string | number }) => <div className={estilos.item} style={{ flexDirection: "column", alignItems: "flex-start", gap: 2, minWidth: 110, width: "auto" }}><span className="suave" style={{ fontSize: 11, textTransform: "uppercase" }}>{t}</span><strong style={{ fontSize: 20 }}>{v}</strong></div>;
