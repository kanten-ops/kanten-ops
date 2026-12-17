"use client";

import { useCallback, useEffect, useState } from "react";
import { descargar, nombreSeguro } from "@/activos/descarga";
import { duracionTexto, fechaLarga, hora, huellaCorta } from "@/activos/formato";
import { docInforme, generarPdf } from "@/activos/pdf";
import type { InformePublico } from "@/activos/tipos";
import { estilos } from "@/componentes/activos/comun";
import { fueraDeRango } from "@/visitas/local";

/**
 * Informe de una visita: la página pública (sin sesión) y la vista de la consola son la misma. Pinta el contenido
 * congelado al cerrar la visita, su sello de integridad y permite bajar el PDF con la misma marca.
 */
export default function InformeVista({ informe, token, cargarArchivo, urlPublica }: {
  informe: InformePublico; token: string; cargarArchivo: (id: string) => Promise<string | null>; urlPublica: string;
}) {
  const [imagenes, setImagenes] = useState<Record<string, string>>({});
  const [pdf, setPdf] = useState<"" | "generando" | "error">("");
  const z = informe.zona_horaria;
  const color = informe.empresa.color || "#0B7A6F";
  const ids = [...informe.fotos.map((f) => f.archivo), ...informe.incidencias.map((i) => i.foto), informe.firma_cliente?.archivo ?? null, informe.empresa.logo].filter((x): x is string => !!x);

  useEffect(() => {
    let vivo = true;
    void Promise.all(ids.map(async (id) => [id, await cargarArchivo(id).catch(() => null)] as const)).then((pares) => {
      if (vivo) setImagenes(Object.fromEntries(pares.filter(([, v]) => v) as [string, string][]));
    });
    return () => { vivo = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const bajarPdf = useCallback(async () => {
    setPdf("generando");
    try {
      const faltan = ids.filter((i) => !imagenes[i]);
      const extra = Object.fromEntries(await Promise.all(faltan.map(async (i) => [i, await cargarArchivo(i).catch(() => null)] as const)));
      const todas = { ...imagenes, ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v)) } as Record<string, string>;
      const blob = await generarPdf(docInforme(informe, { urlVerificacion: urlPublica, imagenes: todas, logo: informe.empresa.logo ? todas[informe.empresa.logo] ?? null : null }));
      descargar(blob, `informe_visita_${nombreSeguro(informe.inmueble.nombre)}_${informe.fecha}.pdf`);
      setPdf("");
    } catch { setPdf("error"); }
  }, [informe, imagenes, urlPublica]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = informe.verificacion;
  const hechas = informe.tareas.filter((t) => t.hecha).length;
  const principales = informe.fotos.filter((f) => f.momento !== "incidencia");
  const logo = informe.empresa.logo ? imagenes[informe.empresa.logo] : null;

  return (
    <article className={estilos.publicoHoja} data-testid="informe-visita">
      <header className="fila" style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
        <div className={estilos.publicoMarca}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" className={estilos.publicoLogo} /> : <span className={estilos.publicoLogo} style={{ background: color }} aria-hidden="true">{informe.empresa.nombre.slice(0, 1).toUpperCase()}</span>}
          <div><strong style={{ fontSize: 18 }} data-testid="informe-empresa">{informe.empresa.nombre}</strong><div className="suave" style={{ fontSize: 13 }}>{[informe.empresa.telefono, informe.empresa.web].filter(Boolean).join("  |  ")}</div></div>
        </div>
        <span className="insignia" style={{ borderColor: color, color }}>Visita completada</span>
      </header>
      <hr style={{ border: 0, borderTop: "1.5px solid var(--linea)", margin: "16px 0" }} />
      <h1 style={{ margin: 0, fontSize: 28 }}>{informe.inmueble.nombre}</h1>
      <p className="suave" style={{ margin: "2px 0 0" }}>{[informe.inmueble.direccion, informe.cliente !== informe.inmueble.nombre ? `Cliente: ${informe.cliente}` : null].filter(Boolean).join(" · ")}</p>
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14, margin: "16px 0" }}>
        <div><dt className="etiqueta">FECHA</dt><dd style={{ margin: 0, fontWeight: 700 }}>{fechaLarga(informe.fecha, z)}</dd></div>
        <div><dt className="etiqueta">EN OBRA</dt><dd style={{ margin: 0, fontWeight: 700 }}>{informe.llegada && informe.salida ? `${hora(informe.llegada, z)} – ${hora(informe.salida, z)}` : "—"}</dd></div>
        <div><dt className="etiqueta">TÉCNICO</dt><dd style={{ margin: 0, fontWeight: 700 }}>{informe.tecnico ?? "—"}</dd></div>
        <div><dt className="etiqueta">SERVICIO</dt><dd style={{ margin: 0, fontWeight: 700 }}>{informe.servicio}</dd></div>
      </dl>

      <h2 className="etiqueta" style={{ display: "flex", justifyContent: "space-between" }}><span>REGISTRO FOTOGRÁFICO</span><span>{informe.fotos.length} {informe.fotos.length === 1 ? "foto" : "fotos"}</span></h2>
      {principales.length === 0 ? <p className="suave">Sin fotos.</p> : (
        <div className={estilos.parFotos}>
          {principales.map((f) => (
            <figure key={f.archivo} style={{ margin: 0 }}>
              <span className={estilos.etq} data-m={f.momento}>{f.momento === "antes" ? "ANTES" : "DESPUÉS"}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {imagenes[f.archivo] ? <img src={imagenes[f.archivo]} alt={`Foto de ${f.momento === "antes" ? "antes" : "después"}`} /> : <div className="vacio">Cargando foto…</div>}
              <figcaption className="suave" style={{ fontSize: 12 }}>{f.geocerca === "dentro" ? "En el inmueble" : f.geocerca === "fuera" ? "Fuera del inmueble" : "Ubicación no comprobada"} · {hora(f.hora, z)}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <h2 className="etiqueta" style={{ display: "flex", justifyContent: "space-between", marginTop: 22 }}><span>TAREAS COMPLETADAS</span><span>{hechas} de {informe.tareas.length} tareas</span></h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, columns: "2 240px" }} data-testid="informe-tareas">
        {informe.tareas.map((t, i) => <li key={i} style={{ padding: "4px 0", breakInside: "avoid" }}><span aria-hidden="true" style={{ color: t.hecha ? "#0f7b55" : "#9ca3af", fontWeight: 800 }}>{t.hecha ? "✓" : "○"}</span> <span style={{ color: t.hecha ? undefined : "var(--tinta-2)" }}>{t.texto}</span><span className="solo-lector">{t.hecha ? " (hecha)" : " (no hecha)"}</span></li>)}
      </ul>

      {informe.mediciones.length > 0 ? (
        <>
          <h2 className="etiqueta" style={{ marginTop: 22 }}>LECTURAS Y MEDICIONES</h2>
          <table className="tabla"><thead><tr><th>Lectura</th><th>Valor</th><th>Rango</th><th>Resultado</th></tr></thead>
            <tbody>{informe.mediciones.map((m, i) => { const f = fueraDeRango(m.valor, m.min, m.max); return <tr key={i}><td>{m.etiqueta}</td><td><strong>{m.valor}{m.unidad ? ` ${m.unidad}` : ""}</strong></td><td>{m.min !== null || m.max !== null ? `${m.min ?? "—"} a ${m.max ?? "—"}` : "—"}</td><td style={{ color: f ? "#b45309" : "#0f7b55", fontWeight: 700 }}>{f ? "Fuera de rango" : "En rango"}</td></tr>; })}</tbody></table>
        </>
      ) : null}

      {informe.incidencias.length > 0 ? (
        <>
          <h2 className="etiqueta" style={{ marginTop: 22 }}>INCIDENCIAS</h2>
          {informe.incidencias.map((x, i) => (
            <div key={i} className={estilos.item} data-alerta={x.urgente ? "1" : "0"} style={{ marginBottom: 8 }}>
              <span>{x.urgente ? <strong>URGENTE · </strong> : null}{x.descripcion}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {x.foto && imagenes[x.foto] ? <img src={imagenes[x.foto]} alt="Foto de la incidencia" className={estilos.fotoMini} /> : null}
            </div>
          ))}
        </>
      ) : null}

      {informe.nota_tecnico || informe.nota_cliente || informe.firma_cliente ? (
        <>
          <h2 className="etiqueta" style={{ marginTop: 22 }}>NOTAS Y CONFORMIDAD</h2>
          {informe.nota_tecnico ? <p><strong>Técnico:</strong> {informe.nota_tecnico}</p> : null}
          {informe.nota_cliente ? <p><strong>Cliente:</strong> {informe.nota_cliente}</p> : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {informe.firma_cliente && imagenes[informe.firma_cliente.archivo] ? <figure style={{ margin: 0 }}><img src={imagenes[informe.firma_cliente.archivo]} alt="Firma del cliente" style={{ maxWidth: 220, border: "1px solid var(--linea)", borderRadius: 8 }} /><figcaption className="suave">Firma del cliente{informe.firma_cliente.nombre ? `: ${informe.firma_cliente.nombre}` : ""}</figcaption></figure> : null}
        </>
      ) : null}

      <h2 className="etiqueta" style={{ marginTop: 22 }}>VERIFICACIÓN</h2>
      <div className="pila-s" data-testid="verificacion">
        <div className={estilos.sello} data-ok={v.integro ? "1" : "0"} role="status">{v.integro ? `✓ Integridad del documento · ${huellaCorta(v.hash)}` : `✗ Documento alterado: ${v.motivos.join(", ")}`}</div>
        <div>{informe.duracion_min !== null ? `En obra ${duracionTexto(informe.duracion_min)} · ` : ""}{informe.geocerca === "dentro" ? "llegada comprobada dentro del inmueble" : informe.geocerca === "fuera" ? "llegada fuera de la zona del inmueble" : "llegada sin ubicación comprobada"}</div>
        <div className="suave" style={{ fontSize: 13 }}>Huella SHA-256 anotada en el libro inalterable del proveedor (registro nº {v.ancla_seq}). Se recalcula cada vez que se abre esta página: si alguien cambiara una foto, una tarea o una hora después de cerrar la visita, aquí aparecería «alterado».</div>
        <div className={estilos.hash} data-testid="huella">{v.hash}</div>
      </div>
      <div className={`${estilos.acciones} ${estilos.noImprimir}`} style={{ marginTop: 18 }}>
        <button className="btn btn-primario" onClick={() => void bajarPdf()} disabled={pdf === "generando"} data-testid="boton-pdf">{pdf === "generando" ? "Generando PDF…" : "Descargar PDF"}</button>
        <button className="btn" onClick={() => window.print()}>Imprimir</button>
        {pdf === "error" ? <span role="alert" className="insignia error">No se pudo generar el PDF</span> : null}
      </div>
    </article>
  );
}
