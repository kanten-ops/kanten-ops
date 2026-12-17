"use client";
/* eslint-disable @next/next/no-img-element -- fotos del informe (data URL) */

// Informe de rondas de solo lectura para el cliente final: lo abre un enlace no adivinable, sin entrar en la aplicación. Enseña el
// resumen, cada ronda con sus puntos y la verificación contra el libro; no enseña nombres salvo que la empresa lo haya decidido.
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { estilos } from "@/componentes/activos/comun";
import { fechaCorta, fechaHora, hora, huellaCorta } from "@/activos/formato";
import { archivoPublicoRondas, informePublicoRondas } from "@/rondas/api";
import { ROTULO_ESTADO, ROTULO_INCIDENCIA, ROTULO_MARCA, ROTULO_METODO, ROTULO_URGENCIA, motivoTexto } from "@/rondas/textos";
import type { InformePublico } from "@/rondas/tipos";

function Informe({ token }: { token: string }) {
  const [inf, setInf] = useState<InformePublico | null | "no">(null);
  const [error, setError] = useState("");
  const [fotos, setFotos] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    informePublicoRondas(token).then(async (i) => {
      if (!vivo) return;
      setInf(i ?? "no");
      if (i?.fotos) {
        const ids = [...new Set(i.contenido.rondas.flatMap((r) => r.incidencias.map((x) => x.foto)).filter((v): v is string => !!v))];
        const pares = await Promise.all(ids.map(async (f) => [f, await archivoPublicoRondas(token, f).catch(() => null)] as const));
        if (vivo) setFotos(Object.fromEntries(pares.filter(([, v]) => v)) as Record<string, string>);
      }
    }).catch((e: Error) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [token]);
  if (error) return <p role="alert" className="alerta error">No se pudo abrir el informe: {error}</p>;
  if (inf === null) return <p role="status" className="suave">Abriendo informe…</p>;
  if (inf === "no") return <div className="vacio" data-testid="informe-no-existe"><h1>Este enlace no abre ningún informe</h1><p>Puede estar mal copiado o haber dejado de valer. Pide un enlace nuevo a quien te lo envió.</p></div>;
  const c = inf.contenido;
  const r = c.resumen;
  const color = c.empresa.color || "#0B7A6F";
  return (
    <article className={estilos.publicoHoja} data-testid="informe-publico-rondas">
      <header className={estilos.publicoMarca}>
        <span className={estilos.publicoLogo} style={{ background: color }} aria-hidden="true">{c.empresa.nombre.slice(0, 1).toUpperCase()}</span>
        <div><strong style={{ fontSize: 18 }}>{c.empresa.nombre}</strong><div className="suave">Informe de rondas de vigilancia</div></div>
      </header>
      <h1 style={{ marginBottom: 2 }}>{inf.titulo}</h1>
      <p className="suave" style={{ marginTop: 0 }}>{c.sede ?? "Todas las sedes"} · del {fechaCorta(c.periodo.desde)} al {fechaCorta(c.periodo.hasta)}</p>
      <div className="fila-envuelta" data-testid="resumen-publico">
        {[["Cumplimiento", r.cumplimiento_pct === null ? "—" : `${r.cumplimiento_pct} %`], ["Rondas", r.rondas], ["Completadas", r.completadas], ["Incompletas", r.incompletas], ["Omitidas", r.omitidas], ["Puntos leídos", `${r.puntos_leidos}/${r.puntos_esperados}`], ["Incidencias", r.incidencias]].map(([t, v]) => (
          <div key={String(t)} className={estilos.item} style={{ flexDirection: "column", alignItems: "flex-start", gap: 2, minWidth: 110, width: "auto" }}><span className="suave" style={{ fontSize: 11, textTransform: "uppercase" }}>{t}</span><strong style={{ fontSize: 20 }}>{v}</strong></div>))}
      </div>
      <p role="status" className={`alerta ${inf.verificacion.integro ? "ok" : "error"}`} data-testid="verificacion-publica">
        {inf.verificacion.integro ? `Verificado: este informe coincide con el libro inalterable de la empresa (registro nº ${inf.verificacion.ancla_seq}) y con ${inf.verificacion.lecturas_verificadas} lecturas. Huella ${huellaCorta(inf.verificacion.hash)}.` : "Este informe no coincide con el libro de la empresa."}
      </p>
      {c.rondas.map((q) => (
        <section key={q.id} className="pila-s" style={{ marginTop: 16 }} data-testid="ronda-publica">
          <h2 style={{ margin: 0, fontSize: 17 }}>{q.nombre} · {fechaHora(q.inicio_previsto)} <span className="insignia neutra">{ROTULO_ESTADO[q.estado]}</span></h2>
          {q.trabajador ? <div className="suave">{q.trabajador}</div> : null}
          <table className="tabla"><thead><tr><th>Punto</th><th>Hora</th><th>Método</th><th>Observaciones</th></tr></thead>
            <tbody>{q.puntos.map((p) => (
              <tr key={p.punto}><td>{p.orden}. {p.nombre}</td><td>{p.leido ? hora(p.leida_en) : <span className="insignia error">No leído</span>}</td><td>{p.metodo ? ROTULO_METODO[p.metodo] : ""}</td>
                <td>{p.marcas.map((m) => ROTULO_MARCA[m] ?? m).join(", ")}{p.saltado ? `Saltado: ${p.salto_motivo ?? ""}` : ""}{p.nota ? ` ${p.nota}` : ""}</td></tr>))}
            </tbody></table>
          {q.rechazadas.map((x, i) => <div key={i} className="suave" style={{ fontSize: 13 }}>Lectura rechazada a las {hora(x.leida_en)}: {motivoTexto(x.motivo)}</div>)}
          {q.incidencias.map((i) => (
            <div key={i.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
              {i.foto && fotos[i.foto] ? <img src={fotos[i.foto]} alt="Foto de la incidencia" className={estilos.fotoMini} /> : null}
              <div><span className="insignia error">{ROTULO_URGENCIA[i.urgencia]}</span> {ROTULO_INCIDENCIA[i.tipo]}: {i.descripcion}<div className="suave" style={{ fontSize: 12 }}>{fechaHora(i.declarada_en)}</div></div></div>))}
        </section>))}
      <p className="suave" style={{ fontSize: 12, marginTop: 24 }}>Generado por Kanten Ops el {fechaHora(inf.generado_en)}. Cada lectura queda en un libro cuyo encadenamiento no se puede reescribir sin que se note.</p>
    </article>
  );
}

function Contenido() {
  const t = useSearchParams().get("t") ?? "";
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return <div className="vacio" data-testid="informe-no-existe"><h1>Este enlace no abre ningún informe</h1></div>;
  return <main className={estilos.publico}><Informe token={t} /><p className="suave" style={{ textAlign: "center", marginTop: 18, fontSize: 12 }}>Generado con Kanten Ops</p></main>;
}

export default function InformePublicoRondas() {
  return <Suspense fallback={<p role="status" className="suave">Abriendo informe…</p>}><Contenido /></Suspense>;
}
