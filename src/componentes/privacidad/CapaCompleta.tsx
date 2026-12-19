"use client";

// Capa completa de la información sobre protección de datos. Es pública (no pide sesión) y viaja dentro de la app, de modo que se puede
// leer también sin red. El texto es el mismo en la PWA y en las apps porque sale de un único archivo (src/privacidad/textos.ts).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CAPA_COMPLETA, ENLACES, SECCIONES } from "@/privacidad/textos";

export default function CapaCompleta() {
  const router = useRouter();
  return (
    <main className="acceso">
      <div className="acceso-caja" style={{ maxWidth: 720 }}>
        <article className="tarjeta pila" aria-labelledby="t-capa-completa" data-testid="capa-completa">
          <header className="pila-s">
            <h1 id="t-capa-completa" style={{ margin: 0 }}>{CAPA_COMPLETA.titulo}</h1>
            <p className="suave" style={{ margin: 0 }}>{CAPA_COMPLETA.subtitulo}</p>
            <p className="pequeno suave" style={{ margin: 0 }} data-testid="version-informacion">{CAPA_COMPLETA.version}</p>
          </header>
          <p className="pequeno">{CAPA_COMPLETA.aviso}</p>
          <nav aria-label="Secciones">
            <ol className="pila-s pequeno" style={{ margin: 0, paddingLeft: 20 }}>
              {SECCIONES.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.titulo}</a></li>)}
            </ol>
          </nav>
          {SECCIONES.map((s) => (
            <section key={s.id} id={s.id} className="pila-s" aria-labelledby={`h-${s.id}`}>
              <h2 id={`h-${s.id}`} style={{ fontSize: 17, margin: "8px 0 0" }}>{s.titulo}</h2>
              {s.parrafos.map((p) => <p key={p} style={{ margin: 0 }}>{p}</p>)}
              {s.lista ? <ul className="pila-s" style={{ margin: 0, paddingLeft: 20 }}>{s.lista.map((l) => <li key={l}>{l}</li>)}</ul> : null}
            </section>
          ))}
          <p className="pequeno" style={{ marginBottom: 0 }}>
            <a href={ENLACES.politica} target="_blank" rel="noreferrer">Política de privacidad del sitio</a>
            {" · "}
            <a href={ENLACES.encargo} target="_blank" rel="noreferrer">Contrato de encargo del tratamiento</a>
          </p>
        </article>
        <div className="fila-envuelta">
          <button className="btn" type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/acceso"))} data-testid="volver">Volver</button>
          <Link className="btn btn-s" href="/acceso">Ir a entrar</Link>
        </div>
      </div>
    </main>
  );
}
