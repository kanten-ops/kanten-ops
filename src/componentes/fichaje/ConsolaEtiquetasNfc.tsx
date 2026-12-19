"use client";

// Consola de etiquetas NFC del fichaje: placas fijas de la sede (nfc_sdm) y tarjetas personales (tarjeta_terminal). El administrador con
// segundo factor las registra, las sustituye y las revoca; el supervisor las ve en sus sedes. Las claves de cada etiqueta salen de la clave
// maestra del cliente por UID y época y no pasan nunca por aquí: la consola solo da de alta la etiqueta y la herramienta de provisión, con el
// lector, graba las claves y la activa. La revocación vale en el servidor desde ese instante.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { useNfcDisponible } from "@/componentes/fichaje/useNfc";
import Dialogo from "@/componentes/ui/Dialogo";
import { etiquetasNfc, nfcRetenidos, registrarEtiqueta, revisarNfcRetenido, revocarEtiqueta, type DatosAltaEtiqueta } from "@/fichaje/nfc";
import { pinesDeSede } from "@/fichaje/api-fichaje";
import {
  TEXTO_ESTADO_ETIQUETA, TEXTO_MOTIVO_ALTA, TEXTO_MOTIVO_REVOCACION, type EtiquetaNfc, type PinSede, type RetenidoNfc,
} from "@/fichaje/tipos";
import { escucharPlacas } from "@/plataforma/nfc";
import { useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { configuracionSupabase } from "@/lib/supabase";

const MOTIVOS_REVOCACION = ["perdida", "robo", "deterioro", "compromiso", "baja_trabajador", "otro"] as const;
const hora = (s: string | null) => (s ? new Date(s).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const insignia = (estado: string) => (estado === "activa" ? "ok" : estado === "en_provision" ? "aviso" : estado === "reserva" ? "neutra" : "error");

interface Formulario { tipo: "placa" | "tarjeta"; uid: string; nombre: string; zona: string; persona: string; sustituye: string | null }
const VACIO: Formulario = { tipo: "placa", uid: "", nombre: "", zona: "", persona: "", sustituye: null };

export default function ConsolaEtiquetasNfc({ sedeId, esAdmin }: { sedeId: string; esAdmin: boolean }) {
  const { cliente } = useSesionLista();
  const { zonas } = useDatosConsola();
  const [filas, setFilas] = useState<EtiquetaNfc[]>([]);
  const [retenidos, setRetenidos] = useState<RetenidoNfc[]>([]);
  const [personas, setPersonas] = useState<PinSede[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [form, setForm] = useState<Formulario | null>(null);
  const [revocando, setRevocando] = useState<EtiquetaNfc | null>(null);
  const [motivo, setMotivo] = useState<(typeof MOTIVOS_REVOCACION)[number]>("perdida");
  const [trabajando, setTrabajando] = useState(false);
  const zonasDeSede = useMemo(() => zonas.filter((z) => z.sede_id === sedeId), [zonas, sedeId]);
  const nfcOk = useNfcDisponible();
  const pararLector = useRef<(() => void) | null>(null);
  const [leyendoUid, setLeyendoUid] = useState(false);
  useEffect(() => () => { pararLector.current?.(); }, []);

  const cargar = useCallback(async () => {
    try {
      const [e, r] = await Promise.all([etiquetasNfc(cliente, sedeId), nfcRetenidos(cliente, sedeId)]);
      setFilas(e);
      setRetenidos(r);
      setError("");
    } catch (x) { setError((x as Error).message); }
    pinesDeSede(cliente, sedeId).then(setPersonas).catch(() => {});
  }, [cliente, sedeId]);
  useCargaDiferida(cargar);

  const nombreZona = (id: string | null) => zonasDeSede.find((z) => z.id === id)?.nombre ?? null;

  async function leerUid() {
    setError("");
    pararLector.current?.();
    setLeyendoUid(true);
    try {
      pararLector.current = await escucharPlacas((_t, uid) => {
        if (!uid) { setError("Este lector no da el número de la etiqueta. Escríbelo a mano: son 14 cifras que trae impresas o que muestra el lector."); return; }
        pararLector.current?.(); pararLector.current = null; setLeyendoUid(false);
        setForm((f) => (f ? { ...f, uid } : f));
      }, (m) => setError(m), { admitirSinMensaje: true });
    } catch (x) { setLeyendoUid(false); setError((x as Error).message); }
  }

  async function registrar() {
    if (!form) return;
    const cfg = configuracionSupabase();
    if (!cfg) { setError("No hay conexión configurada con el servidor."); return; }
    setTrabajando(true); setError(""); setOk("");
    try {
      const token = (await cliente.auth.getSession()).data.session?.access_token ?? "";
      const datos: DatosAltaEtiqueta = {
        uid: form.uid.trim(), tipo: form.tipo, nombre: form.nombre.trim() || undefined,
        ...(form.tipo === "placa" ? { sede_id: sedeId, zona_id: form.zona || undefined } : { worker_ref: form.persona }),
        ...(form.sustituye ? { sustituye: form.sustituye } : {}),
      };
      const r = await registrarEtiqueta(cfg.url, cfg.claveAnonima, token, datos);
      if (r.estado === "registrada") {
        setOk(`${form.sustituye ? "Sustitución registrada" : "Etiqueta registrada"}. Queda pendiente de provisión: la herramienta con lector graba sus claves y la activa. Hasta entonces no ficha.`);
        setForm(null);
        await cargar();
      } else setError(TEXTO_MOTIVO_ALTA[r.motivo ?? ""] ?? `No se pudo registrar: ${r.motivo}`);
    } catch (x) { setError((x as Error).message); }
    finally { setTrabajando(false); }
  }

  async function revocar() {
    if (!revocando) return;
    setTrabajando(true); setError(""); setOk("");
    try {
      await revocarEtiqueta(cliente, revocando.id, motivo);
      setOk("Etiqueta revocada. El servidor ya rechaza cualquier lectura suya.");
      setRevocando(null);
      await cargar();
    } catch (x) { setError((x as Error).message); }
    finally { setTrabajando(false); }
  }

  async function revisar(r: RetenidoNfc, decision: "admitir" | "descartar") {
    setError(""); setOk("");
    try {
      await revisarNfcRetenido(cliente, r.id, decision);
      setOk(decision === "admitir" ? "Fichaje admitido: entra en el libro con grado 1 y la marca de lo que ocurrió." : "Fichaje descartado. Queda guardado, ya revisado.");
      await cargar();
    } catch (x) { setError((x as Error).message); }
  }

  const sustituir = (e: EtiquetaNfc) => setForm({ tipo: e.tipo, uid: "", nombre: e.nombre ?? "", zona: e.zona_id ?? "", persona: e.worker_ref ?? "", sustituye: e.id });
  const pendientes = retenidos.filter((r) => r.estado === "pendiente");
  const valido = form !== null && /^[0-9a-fA-F]{14}$/.test(form.uid.trim().replace(/[:\s-]/g, "")) && (form.tipo === "placa" || form.persona !== "");

  return (
    <section className="pila" aria-label="Placas y tarjetas NFC" data-testid="etiquetas-nfc">
      <div className="tarjeta pila">
        <div className="fila-envuelta">
          <h2>Placas de la sede y tarjetas de las personas</h2><div className="espacio" />
          {esAdmin ? <button className="btn btn-primario" onClick={() => setForm({ ...VACIO })} data-testid="nueva-etiqueta">Registrar etiqueta</button> : null}
        </div>
        <p className="suave">
          Cada placa o tarjeta es una etiqueta NTAG 424 DNA que emite en cada lectura un mensaje con un contador y una firma. El servidor comprueba la firma y el contador, nunca el teléfono ni la tableta,
          así que no se puede copiar ni repetir. Una placa va en la sede y se lee con el móvil de cada persona; una tarjeta es de una persona y se pasa por la tableta de la sede. Grado de garantía: 3.
        </p>
        {!esAdmin ? <Aviso tipo="info">Solo el administrador con segundo factor registra y revoca etiquetas. Aquí ves las de tus sedes.</Aviso> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
        <table className="tabla">
          <thead><tr><th>Etiqueta</th><th>Tipo</th><th>De quién</th><th>Estado</th><th>Lecturas</th><th>Última lectura</th><th>Contador</th><th /></tr></thead>
          <tbody data-testid="filas-etiquetas">
            {filas.length === 0 ? <tr><td colSpan={8} className="suave">No hay etiquetas registradas en esta sede.</td></tr> : null}
            {filas.map((e) => (
              <tr key={e.id} data-estado={e.estado} data-tipo={e.tipo} data-testid="fila-etiqueta">
                <td><strong>{e.nombre ?? "Sin nombre"}</strong><br /><span className="pequeno suave">…{e.uid_fin} · época {e.epoca}</span></td>
                <td>{e.tipo === "placa" ? "Placa de sede" : "Tarjeta de persona"}</td>
                <td>{e.tipo === "tarjeta" ? (e.persona ?? "Persona") : (nombreZona(e.zona_id) ?? "Toda la sede")}</td>
                <td>
                  <span className={`insignia ${insignia(e.estado)}`}>{TEXTO_ESTADO_ETIQUETA[e.estado] ?? e.estado}</span>
                  {e.motivo_revocacion ? <><br /><span className="pequeno suave">{TEXTO_MOTIVO_REVOCACION[e.motivo_revocacion] ?? e.motivo_revocacion}, {hora(e.revocada_en)}</span></> : null}
                  {e.retenidos > 0 ? <><br /><span className="insignia aviso">{e.retenidos} en revisión</span></> : null}
                </td>
                <td>{e.lecturas}</td>
                <td>{hora(e.ultima_lectura)}</td>
                <td>{e.contador_max ?? "—"}</td>
                <td>
                  {esAdmin && !["revocada", "retirada"].includes(e.estado) ? (
                    <div className="fila-envuelta">
                      <button className="btn btn-s" onClick={() => sustituir(e)} data-testid="sustituir">Sustituir</button>
                      <button className="btn btn-s" onClick={() => { setMotivo("perdida"); setRevocando(e); }} data-testid="revocar">Revocar</button>
                    </div>
                  ) : e.sustituida_por ? <span className="pequeno suave">Sustituida</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tarjeta pila" data-testid="retenidos-nfc">
        <h2>Lecturas en revisión</h2>
        <p className="suave">
          Si el contador de una etiqueta ya se había usado, el fichaje no entra en el libro ni se borra: queda aquí. Puede ser una URL copiada o una etiqueta clonada. Mira de quién es y decide.
          Lo admite un administrador distinto de quien lo registró, y entra con grado 1.
        </p>
        {pendientes.length === 0 ? <p className="suave">No hay lecturas pendientes de revisar.</p> : (
          <table className="tabla">
            <thead><tr><th>Cuándo</th><th>Persona</th><th>Fichaje</th><th>Etiqueta</th><th>Contador</th><th /></tr></thead>
            <tbody>
              {pendientes.map((r) => (
                <tr key={r.id} data-testid="fila-retenido">
                  <td>{hora(r.t_wall)}</td>
                  <td>{r.nombre ?? "Persona"}</td>
                  <td>{r.tipo === "entrada" ? "Entrada" : r.tipo === "salida" ? "Salida" : r.tipo}</td>
                  <td>{r.etiqueta ?? "Etiqueta"} <span className="pequeno suave">…{r.uid_fin}</span></td>
                  <td>{r.contador} <span className="pequeno suave">repetido</span></td>
                  <td>{esAdmin ? (
                    <div className="fila-envuelta">
                      <button className="btn btn-s" onClick={() => void revisar(r, "admitir")} data-testid="admitir-retenido">Admitir</button>
                      <button className="btn btn-s" onClick={() => void revisar(r, "descartar")} data-testid="descartar-retenido">Descartar</button>
                    </div>
                  ) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {form ? (
        <Dialogo titulo={form.sustituye ? "Sustituir etiqueta" : "Registrar etiqueta"} onCerrar={() => { pararLector.current?.(); setLeyendoUid(false); setForm(null); }}>
          <div className="pila" data-testid="formulario-etiqueta">
            {form.sustituye ? <Aviso tipo="aviso">La etiqueta anterior se revoca en cuanto registres la nueva, y deja de fichar al instante.</Aviso> : null}
            <fieldset className="pila-s" style={{ border: 0, padding: 0 }} disabled={Boolean(form.sustituye)}>
              <legend className="etiqueta">Qué es</legend>
              <label className="fila"><input type="radio" checked={form.tipo === "placa"} onChange={() => setForm({ ...form, tipo: "placa" })} data-testid="tipo-placa" /> Placa de la sede (la leen los móviles de las personas)</label>
              <label className="fila"><input type="radio" checked={form.tipo === "tarjeta"} onChange={() => setForm({ ...form, tipo: "tarjeta" })} data-testid="tipo-tarjeta" /> Tarjeta de una persona (se pasa por la tableta de la sede)</label>
            </fieldset>
            <label className="pila-s"><span className="etiqueta">Número de la etiqueta (UID, 14 cifras)</span>
              <input value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} placeholder="04A1B2C3D4E5F6" inputMode="text" autoComplete="off" data-testid="uid-etiqueta" /></label>
            {nfcOk ? <div><button className="btn btn-s" onClick={() => void leerUid()} disabled={leyendoUid} data-testid="leer-uid">{leyendoUid ? "Acerca la etiqueta al teléfono…" : "Leer el número acercando la etiqueta"}</button></div>
              : <p className="pequeno suave">Este navegador no lee NFC: escribe el número que da el lector de la herramienta de provisión.</p>}
            <label className="pila-s"><span className="etiqueta">Nombre (opcional)</span>
              <input value={form.nombre} maxLength={80} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder={form.tipo === "placa" ? "Entrada principal" : "Tarjeta de la persona"} data-testid="nombre-etiqueta" /></label>
            {form.tipo === "placa" ? (
              <label className="pila-s"><span className="etiqueta">Zona de la placa</span>
                <select value={form.zona} onChange={(e) => setForm({ ...form, zona: e.target.value })} data-testid="zona-etiqueta">
                  <option value="">Toda la sede</option>
                  {zonasDeSede.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
                </select></label>
            ) : (
              <label className="pila-s"><span className="etiqueta">Persona</span>
                <select value={form.persona} disabled={Boolean(form.sustituye)} onChange={(e) => setForm({ ...form, persona: e.target.value })} data-testid="persona-etiqueta">
                  <option value="">Elige a la persona</option>
                  {personas.map((p) => <option key={p.worker_ref} value={p.worker_ref}>{p.nombre ?? "Persona"}</option>)}
                </select></label>
            )}
            <div className="fila-envuelta">
              <button className="btn btn-primario" onClick={() => void registrar()} disabled={!valido || trabajando} data-testid="guardar-etiqueta">{form.sustituye ? "Sustituir" : "Registrar"}</button>
              <button className="btn" onClick={() => { pararLector.current?.(); setLeyendoUid(false); setForm(null); }}>Cancelar</button>
            </div>
          </div>
        </Dialogo>
      ) : null}

      {revocando ? (
        <Dialogo titulo="Revocar etiqueta" onCerrar={() => setRevocando(null)}>
          <div className="pila" data-testid="formulario-revocar">
            <p>Vas a revocar <strong>{revocando.nombre ?? "la etiqueta"}</strong> …{revocando.uid_fin}. Desde ese momento el servidor rechaza cualquier lectura suya. No se puede deshacer: para volver a usarla hay que registrar otra.</p>
            <label className="pila-s"><span className="etiqueta">Motivo</span>
              <select value={motivo} onChange={(e) => setMotivo(e.target.value as (typeof MOTIVOS_REVOCACION)[number])} data-testid="motivo-revocar">
                {MOTIVOS_REVOCACION.map((m) => <option key={m} value={m}>{TEXTO_MOTIVO_REVOCACION[m]}</option>)}
              </select></label>
            <div className="fila-envuelta">
              <button className="btn btn-primario" onClick={() => void revocar()} disabled={trabajando} data-testid="confirmar-revocar">Revocar ahora</button>
              <button className="btn" onClick={() => setRevocando(null)}>Cancelar</button>
            </div>
          </div>
        </Dialogo>
      ) : null}
    </section>
  );
}
