"use client";

// Piezas compartidas de las pantallas de equipo (consola y app).
import { useCallback, useEffect, useRef, useState } from "react";
import { comprimirFoto } from "@/activos/imagen";
import { equipoApi } from "@/equipo/api";
import { ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD } from "@/equipo/logica";
import type { ArchivoEnvio, Destino, TipoDestino } from "@/equipo/tipos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { nuevoId } from "./ProveedorEquipo";
import estilos from "./equipo.module.css";

export { estilos };

export const Estado = ({ e }: { e: string }) => <span className={estilos.chip} data-e={e}>{ETIQUETA_ESTADO[e] ?? e}</span>;
export const Prioridad = ({ p }: { p: string }) => (p === "normal" ? null : <span className={estilos.chip} data-p={p}>{ETIQUETA_PRIORIDAD[p] ?? p}</span>);

export const fechaHora = (iso: string | null, tz = "Europe/Madrid"): string => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: tz }) : "—");
export const hora = (iso: string): string => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/** Carga una vez y vuelve a cargar cuando cambia `clave`. */
export function useDatos<T>(cargar: () => Promise<T>, clave: unknown[]): { datos: T | null; error: string | null; recargar: () => Promise<void>; cargando: boolean } {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const ref = useRef(cargar);
  useEffect(() => { ref.current = cargar; });
  const recargar = useCallback(async () => {
    try { setDatos(await ref.current()); setError(null); } catch (e) { setError((e as Error).message); } finally { setCargando(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => void recargar(), 0); return () => clearTimeout(t); }, [recargar, ...clave]);
  return { datos, error, recargar, cargando };
}

/** Botón de foto: abre la cámara o la galería, reduce la imagen y la devuelve como archivo listo para enviar. */
export function BotonFoto({ etiqueta = "Añadir foto", onFoto, campo, testid }: { etiqueta?: string; onFoto: (a: ArchivoEnvio, vista: string) => void; campo?: string; testid?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <>
      <input ref={ref} type="file" accept="image/*" capture="environment" hidden data-testid={testid ?? "entrada-foto"}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const r = await comprimirFoto(f);
            onFoto({ id: nuevoId(), b64: r.b64, nombre: f.name.slice(0, 80) || "foto.jpg", ...(campo ? { campo } : {}) }, `data:image/jpeg;base64,${r.b64}`);
            setError("");
          } catch (x) { setError((x as Error).message); }
        }} />
      <button type="button" className="btn btn-s" onClick={() => ref.current?.click()}>{etiqueta}</button>
      {error ? <span className="pequeno" role="alert" style={{ color: "var(--peligro)" }}>{error}</span> : null}
    </>
  );
}

/** Elige a quién va algo: personas, equipos, puestos, sedes o toda la empresa. */
export function SelectorDestinos({ valor, onCambio, permitirTodos = true }: { valor: Destino[]; onCambio: (d: Destino[]) => void; permitirTodos?: boolean }) {
  const { sedes, trabajadores, equipos, puestos } = useDatosConsola();
  const marca = (tipo: TipoDestino, ref: string | null) => valor.some((d) => d.tipo === tipo && d.ref === ref);
  const alternar = (tipo: TipoDestino, ref: string | null) => onCambio(marca(tipo, ref) ? valor.filter((d) => !(d.tipo === tipo && d.ref === ref)) : [...valor, { tipo, ref }]);
  const grupo = (titulo: string, tipo: TipoDestino, filas: { id: string; texto: string }[]) => filas.length === 0 ? null : (
    <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="etiqueta">{titulo}</legend>
      <div className={estilos.destinos}>
        {filas.map((f) => <label key={f.id}><input type="checkbox" checked={marca(tipo, f.id)} onChange={() => alternar(tipo, f.id)} /> {f.texto}</label>)}
      </div>
    </fieldset>
  );
  return (
    <div className="pila-s" data-testid="selector-destinos">
      {permitirTodos ? <label className="fila"><input type="checkbox" checked={marca("todos", null)} onChange={() => alternar("todos", null)} /> Toda la empresa</label> : null}
      {grupo("Sedes", "sede", sedes.map((s) => ({ id: s.id, texto: s.nombre })))}
      {grupo("Equipos", "equipo", equipos.map((e) => ({ id: e.id, texto: e.nombre })))}
      {grupo("Puestos", "puesto", puestos.filter((p) => p.activo).map((p) => ({ id: p.id, texto: p.nombre })))}
      {grupo("Personas", "persona", trabajadores.filter((t) => t.estado !== "baja").map((t) => ({ id: t.worker_ref, texto: t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}` })))}
    </div>
  );
}

/** Nombre de una ficha para quien tiene derecho a verlo; si no, un rótulo corto. */
export function useNombres() {
  const { trabajadores, sedes } = useDatosConsola();
  return {
    persona: (w: string | null) => (w ? trabajadores.find((t) => t.worker_ref === w)?.nombre ?? `Ficha ${w.slice(0, 6)}` : "—"),
    sede: (s: string | null) => (s ? sedes.find((x) => x.id === s)?.nombre ?? "—" : "Toda la empresa"),
  };
}

/** Muestra una foto o un documento adjunto al pulsar. */
export function Adjunto({ id, nombre, mime }: { id: string; nombre: string | null; mime: string }) {
  const { cliente } = useSesionLista();
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function abrir() {
    try {
      const a = await equipoApi.archivo(cliente, id);
      if (!a) { setError("No se puede abrir este archivo."); return; }
      setSrc(a.datos);
    } catch (e) { setError((e as Error).message); }
  }
  if (src && mime.startsWith("image/")) return <img src={src} alt={nombre ?? "Foto adjunta"} className={estilos.miniatura} style={{ width: 160, height: 160 }} />;
  if (src) return <a className="btn btn-s" href={src} download={nombre ?? "documento.pdf"}>Descargar {nombre ?? "documento"}</a>;
  return <><button type="button" className="btn btn-s" onClick={() => void abrir()}>{mime.startsWith("image/") ? "Ver foto" : `Abrir ${nombre ?? "documento"}`}</button>{error ? <span className="pequeno" role="alert">{error}</span> : null}</>;
}

/** Descarga un archivo generado en el navegador. */
export function descargar(bytes: Uint8Array | string, nombre: string, mime: string): void {
  const blob = new Blob([typeof bytes === "string" ? bytes : (bytes as BlobPart)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Texto «dos mensajes» → ISO para el servidor a partir de un datetime-local (hora de Madrid del navegador). */
export const aIso = (local: string): string | null => (local ? new Date(local).toISOString() : null);
export const aLocal = (iso: string | null): string => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
