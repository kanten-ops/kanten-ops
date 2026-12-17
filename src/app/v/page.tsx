"use client";

// Superficie pública de solo lectura: el informe de una visita (?t=) y el historial de un cliente final (?p=).
// No pide sesión: el enlace no adivinable es la credencial, y solo abre ese informe o ese historial.
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import InformeVista from "@/componentes/visitas/InformeVista";
import { estilos } from "@/componentes/activos/comun";
import { fechaLarga } from "@/activos/formato";
import type { InformePublico, PortalPublico } from "@/activos/tipos";
import { archivoPublico, informePublico, logoPortal, portalPublico } from "@/visitas/publico";

function Informe({ token }: { token: string }) {
  const [informe, setInforme] = useState<InformePublico | null | "no">(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    informePublico(token).then((i) => vivo && setInforme(i ?? "no")).catch((e: Error) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [token]);
  if (error) return <p role="alert" className="alerta error">No se pudo abrir el informe: {error}</p>;
  if (informe === null) return <p role="status" className="suave">Abriendo informe…</p>;
  if (informe === "no") return <div className="vacio" data-testid="informe-no-existe"><h1>Este enlace no abre ningún informe</h1><p>Puede estar mal copiado o haber dejado de valer. Pide un enlace nuevo a quien te lo envió.</p></div>;
  return <InformeVista informe={informe} token={token} cargarArchivo={(id) => archivoPublico(token, id)} urlPublica={`${window.location.origin}/v/?t=${token}`} />;
}

function Portal({ token }: { token: string }) {
  const [p, setP] = useState<PortalPublico | null | "no">(null);
  const [logo, setLogo] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    portalPublico(token).then(async (x) => {
      if (!vivo) return;
      setP(x ?? "no");
      if (x?.empresa.logo) setLogo(await logoPortal(token, x.empresa.logo).catch(() => null));
    }).catch(() => vivo && setP("no"));
    return () => { vivo = false; };
  }, [token]);
  if (p === null) return <p role="status" className="suave">Abriendo…</p>;
  if (p === "no") return <div className="vacio"><h1>Este enlace no abre ningún historial</h1></div>;
  const color = p.empresa.color || "#0B7A6F";
  const realizadas = p.visitas.filter((v) => v.estado === "cerrada");
  const proximas = p.visitas.filter((v) => v.estado === "programada").reverse();
  return (
    <article className={estilos.publicoHoja} data-testid="portal-cliente">
      <header className={estilos.publicoMarca}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="" className={estilos.publicoLogo} /> : <span className={estilos.publicoLogo} style={{ background: color }} aria-hidden="true">{p.empresa.nombre.slice(0, 1).toUpperCase()}</span>}
        <div><strong style={{ fontSize: 18 }}>{p.empresa.nombre}</strong><div className="suave">{[p.empresa.telefono, p.empresa.web].filter(Boolean).join("  |  ")}</div></div>
      </header>
      <h1 style={{ marginBottom: 2 }}>Historial de visitas de {p.cliente}</h1>
      <p className="suave" style={{ marginTop: 0 }}>{p.inmuebles.map((i) => i.nombre).join(" · ")}</p>
      {proximas.length > 0 ? <section className="pila-s"><h2 className="etiqueta">PRÓXIMAS VISITAS</h2>{proximas.slice(0, 5).map((v, i) => <div key={i} className={estilos.item}><span><strong>{fechaLarga(v.fecha)}</strong> · {v.inmueble} · {v.servicio}</span></div>)}</section> : null}
      <section className="pila-s" style={{ marginTop: 16 }}>
        <h2 className="etiqueta">VISITAS REALIZADAS ({realizadas.length})</h2>
        {realizadas.length === 0 ? <p className="suave">Todavía no hay visitas realizadas.</p> : realizadas.map((v, i) => (
          <a key={i} className={`${estilos.item} ${estilos.itemLink}`} href={v.token ? `/v/?t=${v.token}` : undefined} data-alerta={v.incidencias > 0 ? "1" : "0"}>
            <span><strong>{fechaLarga(v.fecha)}</strong> · {v.inmueble} · {v.servicio}<br /><span className="suave">{v.tareas_hechas} de {v.tareas_total} tareas{v.incidencias > 0 ? ` · ${v.incidencias} incidencia(s)` : ""}</span></span>
            <span className="insignia">Ver informe</span>
          </a>
        ))}
      </section>
    </article>
  );
}

function Contenido() {
  const q = useSearchParams();
  const t = q.get("t");
  const p = q.get("p");
  return (
    <main className={estilos.publico}>
      {t ? <Informe token={t} /> : p ? <Portal token={p} /> : <div className="vacio"><h1>Falta el enlace</h1><p>Abre el enlace completo que te enviaron para ver el informe de la visita.</p></div>}
      <p className="suave" style={{ textAlign: "center", marginTop: 18, fontSize: 12 }}>Generado con Kanten Ops</p>
    </main>
  );
}

export default function PaginaPublica() {
  return <Suspense fallback={<p role="status" className="suave">Abriendo…</p>}><Contenido /></Suspense>;
}
