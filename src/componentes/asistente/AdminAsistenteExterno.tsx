"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import CampoSecreto from "../CampoSecreto";
import { aErrorApi, leer, llamar } from "../../lib/api";
import { useCargaDiferida } from "../../lib/efectos";
import type { ClienteOps } from "../../lib/supabase";
import { llamarExterno } from "../../ia-externa/cliente";
import { ETIQUETA_BORRADOR_ADVERTENCIA, MODELOS_PROPUESTOS, NOMBRE_PROVEEDOR, PLANTILLA_ADVERTENCIA, TX } from "../../ia-externa/textos";
import { CATEGORIAS_DEFECTO } from "../../../supabase/functions/_shared/ia_externa_riesgo";
import { PROVEEDORES, type TipoProveedor } from "../../../supabase/functions/_shared/ia_externa_texto";
import estilos from "../conocimiento/conocimiento.module.css";
import { dependenciasExterno } from "./puertos-externo";

interface FilaConfig {
  externa_activa: boolean; automatica: boolean; proveedor: TipoProveedor | null; modelo_grande: string | null; modelo_pequeno: string | null;
  base_url: string | null; busqueda_url: string | null; sector: string | null; riesgo_desactivadas: string[];
  riesgo_personalizadas: { id: string; nombre: string; palabras: string[] }[]; terminos_privados: string[]; advertencia: string | null;
  limite_dia_usuario: number; limite_dia_empresa: number; tope_mes: number; cache_dias: number; clave_configurada: boolean; clave_actualizada_en: string | null;
}
interface Consumo {
  mes: string; consultas: number; cache: number; bloqueadas_riesgo: number; limites_alcanzados: number; errores: number; tokens_entrada: number; tokens_salida: number;
  utiles: number; no_utiles: number; hoy_empresa: number; tope_mes: number; limite_dia_empresa: number; limite_dia_usuario: number;
  por_dia: { dia: string; consultas: number; cache: number; bloqueadas: number; tokens: number }[];
  por_categoria_riesgo: { categoria: string; n: number }[];
}
interface Sugerencia { id: string; tema: string; veces: number; estado: string; creada_en: string }
interface PropiaEditable { id: string; nombre: string; palabras: string }

const SECTORES = ["limpieza", "mantenimiento", "seguridad", "piscinas", "fincas", "oficinas"] as const;
const VACIA: FilaConfig = {
  externa_activa: false, automatica: false, proveedor: null, modelo_grande: null, modelo_pequeno: null, base_url: null, busqueda_url: null, sector: null,
  riesgo_desactivadas: [], riesgo_personalizadas: [], terminos_privados: [], advertencia: null, limite_dia_usuario: 10, limite_dia_empresa: 100,
  tope_mes: 1000, cache_dias: 14, clave_configurada: false, clave_actualizada_en: null,
};
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function AdminAsistenteExterno({ cliente, esAdmin }: { cliente: ClienteOps; esAdmin: boolean }) {
  const [c, setC] = useState<FilaConfig>(VACIA);
  const [propias, setPropias] = useState<PropiaEditable[]>([]);
  const [terminos, setTerminos] = useState("");
  const [advertencia, setAdvertencia] = useState(PLANTILLA_ADVERTENCIA);
  const [clave, setClave] = useState("");
  const [consumo, setConsumo] = useState<Consumo | null>(null);
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "info" | "aviso"; texto: string } | null>(null);
  const deps = useMemo(() => dependenciasExterno(cliente), [cliente]);

  const cargar = useCallback(async () => {
    try {
      const f = await leer<FilaConfig>(cliente.from("ia_externa_config").select("*").limit(1));
      if (f[0]) {
        setC({ ...VACIA, ...f[0] });
        setPropias((f[0].riesgo_personalizadas ?? []).map((p) => ({ id: p.id, nombre: p.nombre, palabras: p.palabras.join(", ") })));
        setTerminos((f[0].terminos_privados ?? []).join("\n"));
        setAdvertencia(f[0].advertencia ?? PLANTILLA_ADVERTENCIA);
      }
      setConsumo(await llamar<Consumo>(cliente, "ia_externa_consumo", { p_mes: null }));
      setSugerencias(await leer<Sugerencia>(cliente.from("ia_externa_sugerencias").select("id,tema,veces,estado,creada_en").eq("estado", "pendiente").order("veces", { ascending: false })));
    } catch (e) { setErrores([aErrorApi(e).message]); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const poner = <K extends keyof FilaConfig>(k: K, v: FilaConfig[K]) => { setC((x) => ({ ...x, [k]: v })); setMensaje(null); };

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const err: string[] = [];
    if (c.externa_activa && !c.proveedor) err.push("Elige un proveedor para activar la búsqueda externa.");
    if (c.proveedor === "openai_compatible" && !c.base_url) err.push("Indica la dirección del servicio compatible con OpenAI.");
    for (const p of propias) if (!/^[a-z][a-z0-9_]{1,40}$/.test(p.id) || p.nombre.trim().length < 2 || !p.palabras.split(",").some((w) => w.trim().length >= 3)) err.push(`Categoría propia «${p.id || "sin identificador"}» incompleta.`);
    setErrores(err);
    if (err.length) return;
    try {
      await llamar(cliente, "ia_externa_guardar_config", { p: {
        externa_activa: c.externa_activa, automatica: c.automatica, proveedor: c.proveedor ?? "", modelo_grande: c.modelo_grande ?? "", modelo_pequeno: c.modelo_pequeno ?? "",
        base_url: c.base_url ?? "", busqueda_url: c.busqueda_url ?? "", sector: c.sector ?? "", riesgo_desactivadas: c.riesgo_desactivadas,
        riesgo_personalizadas: propias.map((p) => ({ id: p.id, nombre: p.nombre.trim(), palabras: p.palabras.split(",").map((w) => w.trim()).filter(Boolean) })),
        terminos_privados: terminos.split("\n").map((t) => t.trim()).filter(Boolean),
        advertencia: advertencia.trim() === PLANTILLA_ADVERTENCIA ? "" : advertencia, limite_dia_usuario: c.limite_dia_usuario, limite_dia_empresa: c.limite_dia_empresa,
        tope_mes: c.tope_mes, cache_dias: c.cache_dias } });
      setMensaje({ tipo: "ok", texto: TX.guardado });
      await cargar();
    } catch (x) { setErrores([aErrorApi(x).message]); }
  }

  async function operarClave(accion: "guardar_clave" | "borrar_clave" | "probar") {
    setErrores([]);
    const r = await llamarExterno(deps, accion === "guardar_clave" ? { accion, clave } : { accion });
    if (accion === "guardar_clave" && r.ok) { setClave(""); setMensaje({ tipo: "ok", texto: TX.claveOk }); await cargar(); return; }
    if (accion === "borrar_clave" && r.ok) { setMensaje({ tipo: "info", texto: TX.claveBorrada }); await cargar(); return; }
    if (accion === "probar") { setMensaje({ tipo: r.ok ? "ok" : "aviso", texto: String(r.mensaje ?? (r.ok ? "La conexión funciona." : "No se pudo conectar.")) }); return; }
    setErrores([String(r.mensaje ?? "No se ha podido completar la operación.")]);
  }

  async function decidir(id: string, estado: "anadida" | "descartada") {
    try { await llamar(cliente, "ia_externa_decidir_sugerencia", { p_id: id, p_estado: estado, p_nota: null }); await cargar(); } catch (x) { setErrores([aErrorApi(x).message]); }
  }

  const apagada = (id: string) => c.riesgo_desactivadas.includes(id);
  const propuesto = c.proveedor ? MODELOS_PROPUESTOS[c.proveedor] : null;

  return (
    <div className="pila" data-testid="admin-asistente-externo">
      <h1>{TX.adminTitulo}</h1>
      <p className="suave">{TX.adminIntro}</p>
      <Aviso tipo="info">{TX.adminCoste}</Aviso>
      {!esAdmin ? <Aviso tipo="info">{TX.adminSoloAdmin}</Aviso> : null}
      {errores.length ? <Aviso tipo="error"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></Aviso> : null}
      {mensaje ? <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso> : null}

      <form className="pila" onSubmit={guardar}>
        <fieldset className="pila" disabled={!esAdmin} style={{ border: 0, padding: 0, margin: 0 }}>
          <label className={estilos.marcar}><input type="checkbox" checked={c.externa_activa} onChange={(e) => poner("externa_activa", e.target.checked)} />{TX.activar}</label>
          <label className={estilos.marcar}><input type="checkbox" checked={c.automatica} onChange={(e) => poner("automatica", e.target.checked)} />{TX.automatica}</label>
          <small className="suave">{TX.automaticaAyuda}</small>

          <h2>{TX.proveedor}</h2>
          <div className="campo"><label htmlFor="ie-prov">{TX.proveedor}</label>
            <select id="ie-prov" value={c.proveedor ?? ""} onChange={(e) => poner("proveedor", (e.target.value || null) as TipoProveedor | null)}>
              <option value="">{TX.elegir}</option>
              {PROVEEDORES.map((p) => <option key={p} value={p}>{NOMBRE_PROVEEDOR[p]}</option>)}
            </select></div>
          {c.proveedor === "gemini" ? <Aviso tipo="aviso">{TX.avisoGemini}</Aviso> : null}
          {c.proveedor === "openai_compatible" ? <Aviso tipo="info">{TX.avisoCompat}</Aviso> : null}
          {c.proveedor === "anthropic" ? <Aviso tipo="info">{TX.avisoAnthropic}</Aviso> : null}
          {c.proveedor ? (
            <div className={estilos.cuadriculaForm}>
              <div className="campo"><label htmlFor="ie-mg">{TX.modeloGrande}</label>
                <input id="ie-mg" value={c.modelo_grande ?? ""} placeholder={propuesto?.grande ?? ""} onChange={(e) => poner("modelo_grande", e.target.value)} /></div>
              <div className="campo"><label htmlFor="ie-mp">{TX.modeloPequeno}</label>
                <input id="ie-mp" value={c.modelo_pequeno ?? ""} placeholder={propuesto?.pequeno ?? ""} onChange={(e) => poner("modelo_pequeno", e.target.value)} /></div>
              {c.proveedor === "openai_compatible" ? (
                <>
                  <div className="campo"><label htmlFor="ie-url">{TX.baseUrl}</label>
                    <input id="ie-url" value={c.base_url ?? ""} autoComplete="off" onChange={(e) => poner("base_url", e.target.value.trim())} /></div>
                  <div className="campo"><label htmlFor="ie-bus">{TX.busquedaUrl}</label>
                    <input id="ie-bus" value={c.busqueda_url ?? ""} autoComplete="off" onChange={(e) => poner("busqueda_url", e.target.value.trim())} /></div>
                </>
              ) : null}
            </div>
          ) : null}

          <h2>{TX.sector}</h2>
          <div className="campo"><label htmlFor="ie-sec">{TX.sector}</label>
            <select id="ie-sec" value={c.sector ?? ""} onChange={(e) => poner("sector", e.target.value || null)}>
              <option value="">{TX.sinSector}</option>
              {SECTORES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select></div>

          <h2>{TX.riesgoTitulo2}</h2>
          <p className="suave">{TX.riesgoAyuda}</p>
          <div className="pila" role="group" aria-label={TX.riesgoTitulo2}>
            {CATEGORIAS_DEFECTO.map((k) => (
              <label key={k.id} className={estilos.marcar}><input type="checkbox" checked={!apagada(k.id)}
                onChange={(e) => poner("riesgo_desactivadas", e.target.checked ? c.riesgo_desactivadas.filter((x) => x !== k.id) : [...c.riesgo_desactivadas, k.id])} />{k.nombre}</label>
            ))}
          </div>
          <h3>{TX.riesgoPropias}</h3>
          {propias.map((p, i) => (
            <div key={i} className={estilos.cuadriculaForm}>
              <div className="campo"><label htmlFor={`ie-pi-${i}`}>{TX.riesgoId}</label><input id={`ie-pi-${i}`} value={p.id} onChange={(e) => setPropias((l) => l.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)))} /></div>
              <div className="campo"><label htmlFor={`ie-pn-${i}`}>{TX.riesgoNombre}</label><input id={`ie-pn-${i}`} value={p.nombre} onChange={(e) => setPropias((l) => l.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} /></div>
              <div className="campo"><label htmlFor={`ie-pp-${i}`}>{TX.riesgoPalabras}</label><input id={`ie-pp-${i}`} value={p.palabras} onChange={(e) => setPropias((l) => l.map((x, j) => (j === i ? { ...x, palabras: e.target.value } : x)))} /></div>
              <button type="button" className="btn btn-s" onClick={() => setPropias((l) => l.filter((_, j) => j !== i))}>Quitar</button>
            </div>
          ))}
          <div><button type="button" className="btn btn-s" onClick={() => setPropias((l) => [...l, { id: "", nombre: "", palabras: "" }])}>{TX.riesgoNueva}</button></div>

          <div className="campo"><label htmlFor="ie-term">{TX.terminos}</label>
            <textarea id="ie-term" rows={3} value={terminos} onChange={(e) => { setTerminos(e.target.value); setMensaje(null); }} /></div>

          <h2>{TX.advertencia}</h2>
          <Aviso tipo="aviso">{ETIQUETA_BORRADOR_ADVERTENCIA}</Aviso>
          <div className="campo"><label htmlFor="ie-adv">{TX.advertencia}</label>
            <textarea id="ie-adv" rows={6} maxLength={4000} value={advertencia} onChange={(e) => { setAdvertencia(e.target.value); setMensaje(null); }} />
            <small className="suave">{TX.advertenciaAyuda}</small></div>
          <div><button type="button" className="btn btn-s" onClick={() => setAdvertencia(PLANTILLA_ADVERTENCIA)}>{TX.restaurar}</button></div>

          <h2>{TX.limites}</h2>
          <div className={estilos.cuadriculaForm}>
            {([["limite_dia_usuario", TX.limiteUsuario], ["limite_dia_empresa", TX.limiteEmpresa], ["tope_mes", TX.topeMes], ["cache_dias", TX.cacheDias]] as const).map(([k, et]) => (
              <div className="campo" key={k}><label htmlFor={`ie-${k}`}>{et}</label>
                <input id={`ie-${k}`} type="number" inputMode="numeric" min={0} value={c[k]} onChange={(e) => poner(k, Math.max(0, Number(e.target.value)))} /></div>
            ))}
          </div>
          <button type="submit" className="btn btn-primario">{TX.guardar}</button>
        </fieldset>
      </form>

      <h2>{TX.clave}</h2>
      <div className="pila">
        <p className="suave" data-testid="estado-clave">{c.clave_configurada && c.clave_actualizada_en ? TX.claveGuardada(fecha(c.clave_actualizada_en)) : TX.claveFalta}</p>
        <div className="campo"><label htmlFor="ie-clave">{TX.clave}</label>
          <CampoSecreto id="ie-clave" objeto="clave" autoComplete="off" spellCheck={false} disabled={!esAdmin} value={clave} onChange={(e) => setClave(e.target.value)} />
          <small className="suave">{TX.claveAyuda}</small></div>
        <div className="fila-envuelta">
          <button className="btn btn-primario" disabled={!esAdmin || clave.trim().length < 8} onClick={() => void operarClave("guardar_clave")}>{TX.guardarClave}</button>
          <button className="btn" disabled={!esAdmin || !c.clave_configurada} onClick={() => void operarClave("probar")}>{TX.probar}</button>
          <button className="btn" disabled={!esAdmin || !c.clave_configurada} onClick={() => void operarClave("borrar_clave")}>{TX.borrarClave}</button>
        </div>
      </div>

      <h2>{TX.consumo}</h2>
      {consumo && (consumo.consultas + consumo.cache + consumo.bloqueadas_riesgo + consumo.limites_alcanzados + consumo.errores) > 0 ? (
        <div className="pila" data-testid="consumo-externo">
          <dl className={estilos.fuente}>
            <dt>{TX.consultas}</dt><dd>{consumo.consultas} de {consumo.tope_mes} (tope mensual)</dd>
            <dt>{TX.hoyEmpresa}</dt><dd>{consumo.hoy_empresa} de {consumo.limite_dia_empresa}</dd>
            <dt>{TX.deCache}</dt><dd>{consumo.cache}</dd>
            <dt>{TX.bloqueadas}</dt><dd>{consumo.bloqueadas_riesgo}</dd>
            <dt>{TX.limitesAlcanzados}</dt><dd>{consumo.limites_alcanzados}</dd>
            <dt>{TX.errores}</dt><dd>{consumo.errores}</dd>
            <dt>{TX.tokens}</dt><dd>{consumo.tokens_entrada + consumo.tokens_salida}</dd>
            <dt>{TX.utiles} / {TX.noUtiles}</dt><dd>{consumo.utiles} / {consumo.no_utiles}</dd>
          </dl>
          {consumo.por_dia.length ? (
            <table className="tabla"><caption>{TX.porDia}</caption>
              <thead><tr><th>{TX.dia}</th><th>{TX.consultas}</th><th>{TX.deCache}</th><th>{TX.bloqueadas}</th><th>{TX.tokens}</th></tr></thead>
              <tbody>{consumo.por_dia.map((d) => <tr key={d.dia}><td>{d.dia}</td><td>{d.consultas}</td><td>{d.cache}</td><td>{d.bloqueadas}</td><td>{d.tokens}</td></tr>)}</tbody></table>
          ) : null}
        </div>
      ) : <div className="vacio">{TX.sinConsumo}</div>}

      <h2>{TX.sugerencias}</h2>
      <p className="suave">{TX.sugerenciasAyuda}</p>
      {sugerencias.length === 0 ? <div className="vacio">{TX.sinSugerencias}</div> : (
        <ul className={estilos.lista} data-testid="sugerencias-externas">{sugerencias.map((s) => (
          <li key={s.id} className="tarjeta pila"><strong>{s.tema}</strong><span className="suave">{TX.veces(s.veces)}</span>
            {esAdmin ? <div className="fila-envuelta">
              <button className="btn btn-s" onClick={() => void decidir(s.id, "anadida")}>{TX.anadida}</button>
              <button className="btn btn-s" onClick={() => void decidir(s.id, "descartada")}>{TX.descartar}</button></div> : null}
          </li>
        ))}</ul>
      )}
    </div>
  );
}
