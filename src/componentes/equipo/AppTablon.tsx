"use client";

// Tablón de avisos de la persona: lo fijado arriba, lo urgente marcado, adjuntos y el acuse de lectura cuando el aviso lo pide.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { equipoApi } from "@/equipo/api";
import type { AvisoMio, DetalleAviso } from "@/equipo/tipos";
import { useSesionLista } from "@/lib/sesion";
import { Adjunto, estilos, fechaHora, useDatos } from "./comun";
import { useEquipo } from "./ProveedorEquipo";

export default function AppTablon() {
  const { cliente } = useSesionLista();
  const eq = useEquipo();
  const [abierto, setAbierto] = useState<string | null>(null);
  const { datos, error } = useDatos(async () => {
    try {
      const a = await equipoApi.miTablon(cliente);
      await eq.guardarCache("tablon", a);
      return { lista: a, copia: false };
    } catch (e) {
      const c = await eq.leerCache<AvisoMio[]>("tablon");
      if (c) return { lista: c.valor, copia: true };
      throw e;
    }
  }, [eq.version, eq.conRed]);
  if (!eq.activo) return <Aviso tipo="info">El tablón no está contratado en tu empresa.</Aviso>;
  const acusados = new Set(eq.ops.filter((o) => o.fn === "equipo_aviso_acusar").map((o) => o.args.p_aviso));
  const lista = [...(datos?.lista ?? [])].sort((a, b) => Number(b.fijado) - Number(a.fijado) || (b.publicado_en ?? "").localeCompare(a.publicado_en ?? ""));
  return (
    <>
      <h1>Tablón</h1>
      {datos?.copia ? <Aviso tipo="aviso">Sin conexión: avisos guardados en el móvil. Tus acuses se enviarán al volver la red.</Aviso> : null}
      {error && !datos ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && lista.length === 0 ? <div className="vacio" data-testid="sin-avisos">No hay avisos.</div> : null}
      <div className="pila" data-testid="lista-avisos">
        {lista.map((a) => <TarjetaAviso key={a.id} a={a} acusadoLocal={acusados.has(a.id)} abierto={abierto === a.id} onAbrir={() => { setAbierto(abierto === a.id ? null : a.id); if (!a.leido_en && abierto !== a.id) void eq.encolar({ fn: "equipo_aviso_leer", args: { p_aviso: a.id } }, "Aviso leído"); }} />)}
      </div>
    </>
  );
}

function TarjetaAviso({ a, acusadoLocal, abierto, onAbrir }: { a: AvisoMio; acusadoLocal: boolean; abierto: boolean; onAbrir: () => void }) {
  const { cliente } = useSesionLista();
  const eq = useEquipo();
  const [det, setDet] = useState<DetalleAviso | null>(null);
  const acuse = a.acuse_en || acusadoLocal;
  const falta = a.acuse_obligatorio && !acuse;
  async function abrir() {
    onAbrir();
    if (!abierto && a.n_adjuntos > 0 && !det) { try { setDet(await equipoApi.detalleAviso(cliente, a.id)); } catch { /* sin red: sin adjuntos */ } }
  }
  return (
    <article className={estilos.aviso} data-n={a.nivel} data-nuevo={!a.leido_en} data-testid={`aviso-${a.titulo}`}>
      <div className={estilos.cabecera}>
        <button type="button" className={estilos.titulo} onClick={() => void abrir()} aria-expanded={abierto} style={{ textAlign: "left", background: "none", border: 0, font: "inherit", fontWeight: 700, padding: 0, cursor: "pointer" }}>
          {a.fijado ? "📌 " : ""}{a.titulo}
        </button>
        {a.nivel !== "info" ? <span className={estilos.chip} data-p={a.nivel === "urgente" ? "urgente" : "alta"}>{a.nivel === "urgente" ? "Urgente" : "Importante"}</span> : null}
        {falta ? <span className={estilos.chip} data-p="alta">Pide acuse</span> : null}
      </div>
      <div className="pequeno suave">{a.autor} · {fechaHora(a.publicado_en)}</div>
      {abierto ? (
        <>
          <p className={estilos.cuerpo}>{a.cuerpo}</p>
          {det?.adjuntos.map((x) => <Adjunto key={x.id} id={x.id} nombre={x.nombre} mime={x.mime} />)}
          {a.acuse_obligatorio ? (acuse ? <Aviso tipo="ok">Has confirmado la lectura.</Aviso>
            : <button className="btn btn-primario" data-testid="acusar-aviso" onClick={() => void eq.encolar({ fn: "equipo_aviso_acusar", args: { p_aviso: a.id } }, "Acuse de lectura")}>He leído y entendido</button>) : null}
        </>
      ) : <div className={estilos.cuerpo} style={{ overflow: "hidden", maxHeight: 44 }}>{a.cuerpo}</div>}
    </article>
  );
}
