"use client";

// Rellena un formulario (inspección, incidencia, checklist). Las preguntas, sus obligatorias y sus límites salen de la definición;
// el servidor los vuelve a comprobar. El envío se guarda en el teléfono y sale con su identificador, una sola vez.
import { useRef, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import FirmaTactil, { type ManejadorFirma } from "@/componentes/activos/FirmaTactil";
import type { ArchivoEnvio, Campo, FilaFormulario } from "@/equipo/tipos";
import { BotonFoto, estilos } from "./comun";
import { nuevoId, useEquipo } from "./ProveedorEquipo";

export function faltaFormulario(campos: Campo[], valores: Record<string, unknown>, archivos: ArchivoEnvio[], firmas: Set<string>): string | null {
  for (const c of campos) {
    if (!c.obligatorio) continue;
    if (c.tipo === "foto") { if (!archivos.some((a) => a.campo === c.id)) return `Falta la foto: ${c.etiqueta}`; continue; }
    if (c.tipo === "firma") { if (!firmas.has(c.id)) return `Falta la firma: ${c.etiqueta}`; continue; }
    const v = valores[c.id];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) return `Falta responder: ${c.etiqueta}`;
  }
  return null;
}

export default function FormularioRellenar({ f, vinculo = {}, onEnviado }: { f: FilaFormulario; vinculo?: Record<string, string>; onEnviado: () => void }) {
  const eq = useEquipo();
  const [v, setV] = useState<Record<string, unknown>>({});
  const [fotos, setFotos] = useState<{ a: ArchivoEnvio; vista: string }[]>([]);
  const firmasRef = useRef<Record<string, ManejadorFirma | null>>({});
  const [hayFirma, setHayFirma] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const set = (id: string, x: unknown) => setV((p) => ({ ...p, [id]: x }));
  async function enviar() {
    const arch: ArchivoEnvio[] = fotos.map((x) => x.a);
    for (const c of f.campos) if (c.tipo === "firma") { const s = firmasRef.current[c.id]?.exportar(); if (s) arch.push({ id: nuevoId(), b64: s.png, nombre: "firma.png", campo: c.id }); }
    const falta = faltaFormulario(f.campos, v, arch, new Set(arch.filter((a) => a.nombre === "firma.png").map((a) => a.campo!)));
    if (falta) { setMsg(falta); return; }
    await eq.encolar({ fn: "equipo_responder_formulario", args: { p_id: nuevoId(), p_formulario: f.id, p_valores: v, p_archivos: arch, p_sede: f.sede_id, p_vinculo: vinculo, p_hora_cliente: new Date().toISOString() } }, `Formulario «${f.nombre}»`);
    onEnviado();
  }
  return (
    <div className="pila" data-testid="formulario-rellenar">
      <h2>{f.nombre}</h2>
      {f.descripcion ? <p className="suave">{f.descripcion}</p> : null}
      {f.campos.map((c) => (
        <div className="campo" key={c.id}>
          <label htmlFor={`c-${c.id}`}>{c.etiqueta}{c.obligatorio ? " *" : ""}</label>
          {c.ayuda ? <span className="pequeno suave">{c.ayuda}</span> : null}
          {c.tipo === "texto" ? <input id={`c-${c.id}`} value={String(v[c.id] ?? "")} onChange={(e) => set(c.id, e.target.value)} /> : null}
          {c.tipo === "nota" ? <textarea id={`c-${c.id}`} value={String(v[c.id] ?? "")} onChange={(e) => set(c.id, e.target.value)} /> : null}
          {c.tipo === "numero" ? <input id={`c-${c.id}`} type="number" inputMode="decimal" value={String(v[c.id] ?? "")} min={c.min} max={c.max} onChange={(e) => set(c.id, e.target.value === "" ? "" : Number(e.target.value))} /> : null}
          {c.tipo === "fecha" ? <input id={`c-${c.id}`} type="date" value={String(v[c.id] ?? "")} onChange={(e) => set(c.id, e.target.value)} /> : null}
          {c.tipo === "si_no" ? <div className="fila"><label><input type="radio" name={c.id} checked={v[c.id] === true} onChange={() => set(c.id, true)} /> Sí</label><label><input type="radio" name={c.id} checked={v[c.id] === false} onChange={() => set(c.id, false)} /> No</label></div> : null}
          {c.tipo === "aprobado" ? <div className="fila-envuelta">{([["ok", "Correcto"], ["fallo", "Fallo"], ["na", "No aplica"]] as const).map(([k, t]) => <label key={k}><input type="radio" name={c.id} checked={v[c.id] === k} onChange={() => set(c.id, k)} /> {t}</label>)}</div> : null}
          {c.tipo === "opcion" ? <select id={`c-${c.id}`} value={String(v[c.id] ?? "")} onChange={(e) => set(c.id, e.target.value)}><option value="">—</option>{c.opciones?.map((o) => <option key={o}>{o}</option>)}</select> : null}
          {c.tipo === "multiple" ? <div className="pila-s">{c.opciones?.map((o) => { const sel = (v[c.id] as string[] | undefined) ?? []; return <label key={o}><input type="checkbox" checked={sel.includes(o)} onChange={(e) => set(c.id, e.target.checked ? [...sel, o] : sel.filter((x) => x !== o))} /> {o}</label>; })}</div> : null}
          {c.tipo === "foto" ? <div className={estilos.fotos}>{fotos.filter((x) => x.a.campo === c.id).map((x) => <img key={x.a.id} src={x.vista} alt="Foto" className={estilos.miniatura} />)}<BotonFoto campo={c.id} onFoto={(a, vista) => setFotos((p) => [...p, { a, vista }])} /></div> : null}
          {c.tipo === "firma" ? <FirmaTactil etiqueta={c.etiqueta} ref={(m) => { firmasRef.current[c.id] = m; }} alCambiar={(h) => setHayFirma((s) => { const n = new Set(s); if (h) n.add(c.id); else n.delete(c.id); return n; })} /> : null}
        </div>
      ))}
      {hayFirma.size < 0 ? null : null}
      {msg ? <Aviso tipo="aviso">{msg}</Aviso> : null}
      <div className="fila"><button className="btn btn-primario" data-testid="enviar-formulario" onClick={() => void enviar()}>Enviar</button><button className="btn" onClick={onEnviado}>Cancelar</button></div>
    </div>
  );
}
