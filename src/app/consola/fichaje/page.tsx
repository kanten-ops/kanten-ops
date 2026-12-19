/* eslint-disable @next/next/no-img-element -- las fotos son blobs descargados con el token, no imágenes optimizables */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCargaDiferida } from "@/lib/efectos";
import Aviso from "@/componentes/ui/Aviso";
import ConsolaEtiquetasNfc from "@/componentes/fichaje/ConsolaEtiquetasNfc";
import Mapa, { type Anillo, type ModoMapa } from "@/componentes/fichaje/Mapa";
import { configFichaje, fichajesConEvidencia, fijarGeocerca, fijarPin, pinesDeSede, politicaFichaje, publicarPolitica, fotosVencidas } from "@/fichaje/api-fichaje";
import { sha256Hex } from "@/fichaje/evidencia";
import { circuloComoAnillo } from "@/fichaje/geometria";
import { TEXTO_METODO, type ConfigFichaje, type FichajeConEvidencia, type PinSede, type PoliticaFichaje } from "@/fichaje/tipos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { configuracionSupabase } from "@/lib/supabase";

type Pestana = "politica" | "geocerca" | "pin" | "etiquetas" | "fichajes";
const METODOS = ["sesion_app", "qr_dinamico", "pin_kiosco", "passkey", "nfc_sdm", "tarjeta_terminal"] as const;
const CLAVES_SEDE = ["metodos_permitidos", "g_minimo", "qr_rotacion_s", "qr_usos_max", "foto_fichaje_pct", "foto_exigir", "firma_fichaje", "firma_exigir", "geocerca_precision_max_m"];
const GRADOS = ["1 · Sesión o PIN", "2 · QR de la sede", "3 · Placa o tarjeta NFC, o llave del teléfono", "4 · Llave con huella o rostro, o NFC dentro de la zona", "5 · Varios refuerzos"];
const MODOS = { off: "Sin control de ubicación", avisar: "Avisar si se ficha fuera", exigir: "Exigir estar dentro para fichar" } as const;

export default function Fichaje() {
  const { sedes, sedeId, fijarSede, esAdmin, cargando } = useDatosConsola();
  const [pestana, setPestana] = useState<Pestana>("fichajes");
  const sede = sedes.find((s) => s.id === sedeId) ?? null;
  return (
    <>
      <div className="cabecera-pagina">
        <h1>Métodos de fichaje</h1>
        <div className="espacio" />
        {sedes.length > 0 ? (
          <div className="fila"><label htmlFor="sede-fich" className="etiqueta">Sede</label>
            <select id="sede-fich" value={sedeId ?? ""} onChange={(e) => fijarSede(e.target.value)} style={{ width: "auto" }}>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        ) : null}
        {sede ? <><a className="btn btn-s" href="/quiosco" target="_blank" rel="noreferrer">Abrir quiosco con PIN</a><a className="btn btn-s" href="/quiosco/qr" target="_blank" rel="noreferrer">Abrir pantalla del QR</a></> : null}
      </div>
      <div role="tablist" aria-label="Métodos de fichaje" className="fila-envuelta">
        {([["fichajes", "Fichajes y evidencias"], ["politica", "Política de métodos"], ["geocerca", "Geocerca"], ["pin", "PIN y llaves"], ["etiquetas", "Placas y tarjetas NFC"]] as const).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={pestana === k} className={`btn ${pestana === k ? "btn-primario" : ""}`} onClick={() => setPestana(k)} data-testid={`pestana-${k}`}>{t}</button>
        ))}
      </div>
      {cargando ? <p role="status" className="suave">Cargando…</p> : !sede ? <div className="vacio">Crea una sede para configurar sus métodos de fichaje.</div> : (
        <>
          {pestana === "fichajes" ? <Fichajes sedeId={sede.id} /> : null}
          {pestana === "politica" ? <Politica sedeId={sede.id} nombreSede={sede.nombre} esAdmin={esAdmin} /> : null}
          {pestana === "geocerca" ? <Geocerca key={sede.id} sedeId={sede.id} esAdmin={esAdmin} centroSede={sede.latitud !== null && sede.longitud !== null ? [sede.longitud, sede.latitud] : null} radioSede={sede.radio_geocerca_m} /> : null}
          {pestana === "pin" ? <Pines sedeId={sede.id} /> : null}
          {pestana === "etiquetas" ? <ConsolaEtiquetasNfc key={sede.id} sedeId={sede.id} esAdmin={esAdmin} /> : null}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
function Politica({ sedeId, nombreSede, esAdmin }: { sedeId: string; nombreSede: string; esAdmin: boolean }) {
  const { cliente } = useSesionLista();
  const [ambito, setAmbito] = useState<"empresa" | "sede">("empresa");
  const [pol, setPol] = useState<PoliticaFichaje | null>(null);
  const [v, setV] = useState<Record<string, unknown>>({});
  const [deleg, setDeleg] = useState(true);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const cargar = useCallback(async () => {
    try {
      const p = await politicaFichaje(cliente, ambito === "sede" ? sedeId : undefined);
      setPol(p);
      setV(p.valores);
      setDeleg(CLAVES_SEDE.every((k) => p.delegables_sede.includes(k)));
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente, ambito, sedeId]);
  useCargaDiferida(cargar);

  const metodos = (v.metodos_permitidos as string[] | undefined) ?? [];
  const num = (k: string) => Number(v[k] ?? 0);
  const poner = (k: string, x: unknown) => { setV((a) => ({ ...a, [k]: x })); setOk(""); };
  const claves = ambito === "sede" ? CLAVES_SEDE : [...CLAVES_SEDE, "biometria", "pin_longitud", "pin_intentos_max", "pin_bloqueo_min", "foto_retencion_dias"];
  const bloqueado = !esAdmin;

  async function guardar() {
    if (!pol) return;
    setError(""); setOk("");
    const cambios = Object.fromEntries(claves.filter((k) => k in v).map((k) => [k, v[k]]));
    const doc = ambito === "empresa"
      ? { valores: { ...(pol.documento_tenant?.valores ?? {}), ...cambios },
          delegables_sede: [...new Set([...(pol.documento_tenant?.delegables_sede ?? []).filter((k) => !CLAVES_SEDE.includes(k)), ...(deleg ? CLAVES_SEDE : [])])] }
      : { valores: { ...(pol.documento_sede?.valores ?? {}), ...cambios } };
    try {
      const r = await publicarPolitica(cliente, doc, ambito === "sede" ? sedeId : undefined);
      if (r.estado === "publicada") { setOk(`Política publicada (versión ${r.version}). Rige desde ahora y no cambia lo ya registrado.`); await cargar(); }
      else setError(`No se publicó: ${(r.errores ?? [r.motivo ?? "rechazada"]).join("; ")}`);
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <section className="tarjeta pila" aria-label="Política de métodos de fichaje" data-testid="politica">
      <div className="fila-envuelta">
        <h2>Qué métodos se aceptan y con qué garantía</h2><div className="espacio" />
        <div role="radiogroup" aria-label="Ámbito" className="fila">
          <label className="fila"><input type="radio" checked={ambito === "empresa"} onChange={() => setAmbito("empresa")} data-testid="ambito-empresa" /> Toda la empresa</label>
          <label className="fila"><input type="radio" checked={ambito === "sede"} onChange={() => setAmbito("sede")} data-testid="ambito-sede" /> Solo {nombreSede}</label>
        </div>
      </div>
      {!esAdmin ? <Aviso tipo="info">Solo el administrador con segundo factor cambia la política. Aquí ves la que rige.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {pol ? (
        <>
          <fieldset className="pila-s" disabled={bloqueado} style={{ border: 0, padding: 0 }}>
            <legend className="etiqueta">Métodos aceptados {pol.origen.metodos_permitidos ? <span className="insignia neutra">origen: {pol.origen.metodos_permitidos}</span> : null}</legend>
            <div className="fila-envuelta">
              {METODOS.map((m) => (
                <label key={m} className="fila" style={{ padding: "6px 10px", border: "1.5px solid var(--linea)", borderRadius: 10 }}>
                  <input type="checkbox" checked={metodos.includes(m)} onChange={(e) => poner("metodos_permitidos", e.target.checked ? [...metodos, m] : metodos.filter((x) => x !== m))} data-testid={`m-${m}`} /> {TEXTO_METODO[m]}
                </label>
              ))}
            </div>
            <p className="suave pequeno">El QR dinámico y la llave del teléfono funcionan con conexión en el instante de fichar. El PIN, la sesión, la placa NFC y la tarjeta funcionan sin red: el servidor comprueba la etiqueta al recibir el fichaje. La placa se lee con el móvil de cada persona y la tarjeta con la tableta de la sede. Las etiquetas se registran en la pestaña de placas y tarjetas NFC.</p>
          </fieldset>
          <div className="rejilla-formulario">
            <label className="pila-s"><span className="etiqueta">Grado de garantía mínimo</span>
              <select value={num("g_minimo")} disabled={bloqueado} onChange={(e) => poner("g_minimo", Number(e.target.value))} data-testid="g-minimo">{GRADOS.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}</select>
              <span className="suave pequeno">El servidor rechaza un fichaje cuyo grado verificado quede por debajo.</span></label>
            <label className="pila-s"><span className="etiqueta">Foto al fichar</span>
              <select value={num("foto_fichaje_pct") === 0 ? "0" : num("foto_fichaje_pct") === 100 ? "100" : "alea"} disabled={bloqueado} onChange={(e) => poner("foto_fichaje_pct", e.target.value === "alea" ? 25 : Number(e.target.value))} data-testid="foto-modo">
                <option value="0">Sin foto</option><option value="100">En todos los fichajes</option><option value="alea">Aleatoria</option></select></label>
            {num("foto_fichaje_pct") > 0 && num("foto_fichaje_pct") < 100 ? <label className="pila-s"><span className="etiqueta">Porcentaje de fichajes con foto</span>
              <input type="number" min={1} max={99} value={num("foto_fichaje_pct")} disabled={bloqueado} onChange={(e) => poner("foto_fichaje_pct", Number(e.target.value))} data-testid="foto-pct" /></label> : null}
            {num("foto_fichaje_pct") > 0 ? <label className="fila"><input type="checkbox" checked={Boolean(v.foto_exigir)} disabled={bloqueado} onChange={(e) => poner("foto_exigir", e.target.checked)} data-testid="foto-exigir" /> Rechazar el fichaje si falta la foto</label> : null}
            <label className="fila"><input type="checkbox" checked={Boolean(v.firma_fichaje)} disabled={bloqueado} onChange={(e) => poner("firma_fichaje", e.target.checked)} data-testid="firma-pedir" /> Pedir firma manuscrita al fichar</label>
            {v.firma_fichaje ? <label className="fila"><input type="checkbox" checked={Boolean(v.firma_exigir)} disabled={bloqueado} onChange={(e) => poner("firma_exigir", e.target.checked)} data-testid="firma-exigir" /> Rechazar el fichaje si falta la firma</label> : null}
            <label className="pila-s"><span className="etiqueta">Rotación del QR (segundos)</span><input type="number" min={10} max={300} data-testid="qr-rotacion" value={num("qr_rotacion_s")} disabled={bloqueado} onChange={(e) => poner("qr_rotacion_s", Number(e.target.value))} /></label>
            <label className="pila-s"><span className="etiqueta">Usos de cada QR</span><input type="number" min={1} max={50} value={num("qr_usos_max")} disabled={bloqueado} onChange={(e) => poner("qr_usos_max", Number(e.target.value))} /></label>
            <label className="pila-s"><span className="etiqueta">Precisión máxima del GPS (m)</span><input type="number" min={20} max={1000} value={num("geocerca_precision_max_m")} disabled={bloqueado} onChange={(e) => poner("geocerca_precision_max_m", Number(e.target.value))} /></label>
            {ambito === "empresa" ? (
              <>
                <label className="fila"><input type="checkbox" checked={Boolean(v.biometria)} disabled={bloqueado} onChange={(e) => poner("biometria", e.target.checked)} data-testid="biometria" /> Exigir huella o rostro del teléfono al usar la llave (el dato no sale del teléfono)</label>
                <label className="pila-s"><span className="etiqueta">Cifras del PIN</span><input type="number" min={4} max={8} value={num("pin_longitud")} disabled={bloqueado} onChange={(e) => poner("pin_longitud", Number(e.target.value))} /></label>
                <label className="pila-s"><span className="etiqueta">Intentos de PIN antes de bloquear</span><input type="number" min={3} max={10} value={num("pin_intentos_max")} disabled={bloqueado} onChange={(e) => poner("pin_intentos_max", Number(e.target.value))} /></label>
                <label className="pila-s"><span className="etiqueta">Minutos de bloqueo</span><input type="number" min={1} max={1440} value={num("pin_bloqueo_min")} disabled={bloqueado} onChange={(e) => poner("pin_bloqueo_min", Number(e.target.value))} /></label>
                <label className="pila-s"><span className="etiqueta">Días que se conservan las fotos</span><input type="number" min={7} max={365} value={num("foto_retencion_dias")} disabled={bloqueado} onChange={(e) => poner("foto_retencion_dias", Number(e.target.value))} /></label>
                <label className="fila"><input type="checkbox" checked={deleg} disabled={bloqueado} onChange={(e) => setDeleg(e.target.checked)} data-testid="delegar" /> Cada sede puede ajustar métodos, garantía, foto y QR</label>
              </>
            ) : null}
          </div>
          {esAdmin ? <div><button className="btn btn-primario" onClick={() => void guardar()} data-testid="guardar-politica">Publicar política</button></div> : null}
        </>
      ) : <p role="status" className="suave">Cargando…</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
function Geocerca({ sedeId, esAdmin, centroSede, radioSede }: { sedeId: string; esAdmin: boolean; centroSede: [number, number] | null; radioSede: number }) {
  const { cliente } = useSesionLista();
  const { recargar } = useDatosConsola();
  const [cfg, setCfg] = useState<ConfigFichaje | null>(null);
  const [anillo, setAnillo] = useState<Anillo | null>(null);
  const [inicial, setInicial] = useState<Anillo | null>(null);
  const [modoMapa, setModoMapa] = useState<ModoMapa>("ver");
  const [modo, setModo] = useState<"off" | "avisar" | "exigir">("off");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => {
    configFichaje(cliente, sedeId).then((c) => {
      setCfg(c);
      const g = c.geocerca;
      setModo(g?.modo ?? "off");
      const a = g?.tipo === "poligono" ? g.anillo : g?.tipo === "circulo" ? circuloComoAnillo(g.centro, g.radio_m) : null;
      setInicial(a as Anillo | null);
      setAnillo(a as Anillo | null);
    }).catch((e) => setError((e as Error).message));
  }, [cliente, sedeId]);
  const centro = useMemo<[number, number]>(() => {
    const g = cfg?.geocerca;
    if (g?.tipo === "poligono") return g.anillo[0] as [number, number];
    if (g?.tipo === "circulo") return g.centro;
    return centroSede ?? [-3.7038, 40.4168];
  }, [cfg, centroSede]);

  async function guardar() {
    if (!anillo) { setError("Dibuja la zona de la sede en el mapa."); return; }
    try {
      const r = await fijarGeocerca(cliente, { sede: sedeId, tipo: "poligono", anillo, modo });
      setOk(`Geocerca guardada (versión ${r.version}).`); setError("");
      await recargar();
    } catch (e) { setError((e as Error).message); }
  }
  if (!cfg) return error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>;
  return (
    <section className="tarjeta pila" aria-label="Geocerca de la sede" data-testid="geocerca">
      <h2>Zona de fichaje de la sede</h2>
      <p className="suave">El teléfono envía su posición solo en el instante de fichar. El servidor la compara con esta zona, guarda «dentro», «fuera» o «desconocida» con la distancia al borde, y descarta la posición.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {esAdmin ? (
        <div className="fila-envuelta">
          <button className="btn btn-s" onClick={() => setModoMapa("dibujar")} data-testid="dibujar">Dibujar polígono</button>
          <button className="btn btn-s" onClick={() => setModoMapa("editar")} disabled={!anillo}>Editar puntos</button>
          {centroSede ? <button className="btn btn-s" onClick={() => { const a = circuloComoAnillo(centroSede, radioSede); setInicial(a); setAnillo(a); setModoMapa("editar"); }}>Usar el círculo de la sede ({radioSede} m)</button> : null}
          <span className="insignia neutra" data-testid="puntos-geocerca">{anillo ? `${anillo.length - 1} puntos` : "Sin zona"}</span>
        </div>
      ) : <Aviso tipo="info">Solo el administrador con segundo factor dibuja la geocerca.</Aviso>}
      <Mapa key={`${sedeId}-${modoMapa === "dibujar" ? "d" : "v"}-${inicial ? inicial.length : 0}`} centro={centro} anillo={modoMapa === "dibujar" ? null : inicial} modo={modoMapa} onCambio={setAnillo} />
      <fieldset className="pila-s" disabled={!esAdmin} style={{ border: 0, padding: 0 }}>
        <legend className="etiqueta">Qué hace el servidor al fichar fuera</legend>
        {(Object.keys(MODOS) as (keyof typeof MODOS)[]).map((k) => <label key={k} className="fila"><input type="radio" checked={modo === k} onChange={() => setModo(k)} data-testid={`modo-${k}`} /> {MODOS[k]}</label>)}
      </fieldset>
      {esAdmin ? <div><button className="btn btn-primario" onClick={() => void guardar()} data-testid="guardar-geocerca">Guardar geocerca</button></div> : null}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
function Pines({ sedeId }: { sedeId: string }) {
  const { cliente } = useSesionLista();
  const [filas, setFilas] = useState<PinSede[]>([]);
  const [nuevo, setNuevo] = useState<{ nombre: string; pin: string } | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => pinesDeSede(cliente, sedeId).then(setFilas).catch((e) => setError((e as Error).message)), [cliente, sedeId]);
  useCargaDiferida(cargar);
  async function generar(f: PinSede) {
    try { const r = await fijarPin(cliente, f.worker_ref); setNuevo({ nombre: f.nombre ?? "Persona", pin: r.pin ?? "" }); setError(""); await cargar(); }
    catch (e) { setError((e as Error).message); }
  }
  return (
    <section className="tarjeta pila" aria-label="PIN y llaves" data-testid="pines">
      <h2>PIN de tableta y llaves del teléfono</h2>
      <p className="suave">El PIN se muestra una sola vez al crearlo y no se puede volver a ver: solo se puede reiniciar.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {nuevo ? <div className="alerta ok" role="status" data-testid="pin-nuevo"><div>PIN de <strong>{nuevo.nombre}</strong>: <strong style={{ fontSize: 24, letterSpacing: 4 }}>{nuevo.pin}</strong><br /><span className="pequeno">Dáselo en persona. No volverá a mostrarse.</span> <button className="btn btn-s" onClick={() => setNuevo(null)}>Ocultar</button></div></div> : null}
      <table className="tabla">
        <thead><tr><th>Persona</th><th>PIN</th><th>Llaves del teléfono</th><th /></tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.worker_ref}>
              <td>{f.nombre ?? "—"}</td>
              <td>{f.bloqueado_hasta && new Date(f.bloqueado_hasta) > new Date() ? <span className="insignia error">Bloqueado</span> : f.con_pin ? <span className="insignia ok">Tiene PIN</span> : <span className="insignia neutra">Sin PIN</span>}</td>
              <td>{f.passkeys}</td>
              <td><button className="btn btn-s" onClick={() => void generar(f)} data-testid="generar-pin">{f.con_pin ? "Reiniciar PIN" : "Generar PIN"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
function Fichajes({ sedeId }: { sedeId: string }) {
  const { cliente } = useSesionLista();
  const { esAdmin } = useDatosConsola();
  const [filas, setFilas] = useState<FichajeConEvidencia[]>([]);
  const [error, setError] = useState("");
  const [firmas, setFirmas] = useState<Record<string, { url: string; integra: boolean } | "error">>({});
  const [fotos, setFotos] = useState<Record<string, { url: string; integra: boolean } | "error">>({});
  const [vencidas, setVencidas] = useState(0);
  const pedidas = useRef(new Set<string>());
  useEffect(() => {
    const ahora = Date.now();
    fichajesConEvidencia(cliente, new Date(ahora - 7 * 86_400_000).toISOString(), new Date(ahora + 86_400_000).toISOString(), sedeId).then(setFilas).catch((e) => setError((e as Error).message));
    if (esAdmin) fotosVencidas(cliente).then((l) => setVencidas(l.length)).catch(() => {});
  }, [cliente, sedeId, esAdmin]);

  const cargarFirma = useCallback(async (f: FichajeConEvidencia) => {
    if (!f.firma || pedidas.current.has(`f-${f.event_id}`)) return;
    pedidas.current.add(`f-${f.event_id}`);
    const cfg = configuracionSupabase();
    try {
      const token = (await cliente.auth.getSession()).data.session?.access_token;
      const r = await fetch(`${cfg!.url}/storage/v1/object/authenticated/fichaje-fotos/${f.firma.ruta}`, { headers: { apikey: cfg!.claveAnonima, authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.arrayBuffer();
      const integra = (await sha256Hex(new Uint8Array(b))) === f.firma.sha256;
      setFirmas((a) => ({ ...a, [f.event_id]: { url: URL.createObjectURL(new Blob([b], { type: "image/png" })), integra } }));
    } catch { setFirmas((a) => ({ ...a, [f.event_id]: "error" })); }
  }, [cliente]);

  const cargarFoto = useCallback(async (f: FichajeConEvidencia) => {
    if (!f.foto || pedidas.current.has(f.event_id)) return;
    pedidas.current.add(f.event_id);
    const cfg = configuracionSupabase();
    try {
      const token = (await cliente.auth.getSession()).data.session?.access_token;
      const r = await fetch(`${cfg!.url}/storage/v1/object/authenticated/fichaje-fotos/${f.foto.ruta}`, { headers: { apikey: cfg!.claveAnonima, authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.arrayBuffer();
      // La huella guardada en la base se recomprueba aquí: si alguien cambió el archivo, se ve.
      const integra = (await sha256Hex(new Uint8Array(b))) === f.foto.sha256;
      setFotos((a) => ({ ...a, [f.event_id]: { url: URL.createObjectURL(new Blob([b], { type: "image/jpeg" })), integra } }));
    } catch { setFotos((a) => ({ ...a, [f.event_id]: "error" })); }
  }, [cliente]);
  useEffect(() => { filas.forEach((f) => { void cargarFoto(f); void cargarFirma(f); }); }, [filas, cargarFoto, cargarFirma]);

  return (
    <section className="pila" aria-label="Fichajes con su evidencia" data-testid="fichajes-evidencia">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {vencidas > 0 ? <Aviso tipo="aviso">{vencidas} foto(s) pasaron el plazo de conservación y se borrarán en la próxima purga programada (cada noche).</Aviso> : null}
      <table className="tabla">
        <thead><tr><th>Hora</th><th>Persona</th><th>Fichaje</th><th>Método</th><th>Grado</th><th>Ubicación</th><th>Avisos</th><th>Foto</th><th>Firma</th></tr></thead>
        <tbody data-testid="filas-fichajes">
          {filas.length === 0 ? <tr><td colSpan={9} className="suave">Sin fichajes en los últimos 7 días.</td></tr> : null}
          {filas.map((f) => {
            const ft = fotos[f.event_id];
            const fm = firmas[f.event_id];
            return (
              <tr key={f.event_id} data-metodo={f.metodo ?? f.metodo_declarado} data-testid="fila-fichaje">
                <td>{new Date(f.t_wall).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                <td>{f.nombre ?? "—"}</td>
                <td>{f.tipo === "entrada" ? "Entrada" : "Salida"}</td>
                <td>{TEXTO_METODO[f.metodo ?? f.metodo_declarado] ?? f.metodo_declarado}{f.refuerzo ? ` + ${TEXTO_METODO[f.refuerzo] ?? f.refuerzo}` : ""}</td>
                <td><span className="insignia neutra" title={`El teléfono declaró ${f.g_declarado}`}>{f.g_verificado ?? f.g_declarado}</span></td>
                <td>{f.geocerca ? <span className={`insignia ${f.geocerca === "dentro" ? "ok" : "aviso"}`}>{f.geocerca}{f.distancia_m !== null ? ` · ${f.distancia_m} m` : ""}</span> : "—"}</td>
                <td>{f.avisos.length ? f.avisos.map((a) => <span key={a} className="insignia aviso">{a.replace(/_/g, " ")}</span>) : "—"}</td>
                <td>{f.foto ? (ft && ft !== "error" ? <a href={ft.url} target="_blank" rel="noreferrer" title={ft.integra ? "La huella coincide" : "La huella NO coincide"}><img src={ft.url} alt="Foto del fichaje" width={56} height={42} style={{ objectFit: "cover", borderRadius: 6 }} data-testid="miniatura-foto" /> {ft.integra ? "✓" : "⚠"}</a> : ft === "error" ? "no disponible" : "cargando…") : f.foto_requerida ? <span className="insignia aviso">falta</span> : "—"}</td>
                <td>{f.firma ? (fm && fm !== "error" ? <a href={fm.url} target="_blank" rel="noreferrer" title={fm.integra ? "La huella de la firma coincide" : "La huella de la firma NO coincide"}><img src={fm.url} alt="Firma del fichaje" width={64} height={32} style={{ objectFit: "contain", background: "#fff", borderRadius: 6, border: "1px solid var(--linea)" }} data-testid="miniatura-firma" /> {fm.integra ? "✓" : "⚠"}</a> : fm === "error" ? "no disponible" : "cargando…") : f.firma_requerida ? <span className="insignia aviso">falta</span> : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
