"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useApp } from "@/lib/app-trabajador";
import { useSesionLista } from "@/lib/sesion";
import { fechaCorta, fechaHora } from "@/activos/formato";
import { ROTULO_RESERVA } from "@/activos/tipos";
import { FormAlta, type Ejecutar } from "./Formularios";
import EscanerQr from "./EscanerQr";
import { useBandeja } from "./ProveedorBandeja";
import { Estado, estilos, useDatosActivos } from "./comun";

/** Almacén en el móvil: escanear la etiqueta, mis préstamos, el inventario de la sede y el alta de un elemento. */
export default function AppActivos() {
  const { perfil } = useSesionLista();
  const { ficha, sede } = useApp();
  const bandeja = useBandeja();
  const router = useRouter();
  const d = useDatosActivos(ficha?.sede_id ?? null, bandeja.version);
  const [escaneando, setEscaneando] = useState(false);
  const [alta, setAlta] = useState(false);
  const [busca, setBusca] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const ejecutar: Ejecutar = useCallback(async (fn, args, etiqueta, ambito) => { await bandeja.encolar({ ambito, fn, args, etiqueta }); }, [bandeja]);
  const filtrados = useMemo(() => d.activos.filter((a) => !busca || `${a.codigo} ${a.nombre} ${a.marca ?? ""}`.toLowerCase().includes(busca.toLowerCase())), [d.activos, busca]);

  if (!perfil.modulos.includes("activos")) return <Aviso tipo="info">El almacén no está contratado en tu empresa.</Aviso>;
  const mios = d.prestamos.filter((p) => p.mio && p.estado === "abierto");
  const misReservas = d.reservas.filter((r) => r.estado === "reservada");
  const abrir = (codigo: string) => { setEscaneando(false); router.push(`/app/activos/ver?c=${encodeURIComponent(codigo)}`); };

  return (
    <div className="pila" data-testid="app-activos">
      <div className="cabecera-pagina"><h1 style={{ margin: 0 }}>Almacén</h1><span className="suave">{sede?.nombre}</span></div>
      {d.desdeCopia ? <Aviso tipo="aviso">Sin conexión: lista guardada en el móvil el {fechaHora(new Date(d.copiaDe ?? 0).toISOString())}. Puedes registrar movimientos y se enviarán al volver la red.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {d.error ? <Aviso tipo="error">{d.error}</Aviso> : null}
      <button className="boton-fichar" style={{ minHeight: 92 }} onClick={() => setEscaneando(true)} data-testid="boton-escanear">Escanear etiqueta<small>Con la cámara o tecleando el código</small></button>
      <button className="btn" onClick={() => setAlta(true)}>Nuevo elemento (entrada de almacén)</button>

      {mios.length > 0 ? (
        <section className="pila-s" aria-labelledby="h-mios">
          <h2 id="h-mios" style={{ margin: 0 }}>Lo que tengo prestado</h2>
          {mios.map((p) => (
            <Link key={p.id} href={`/app/activos/ver?c=${p.codigo}`} className={`${estilos.item} ${estilos.itemLink}`} data-alerta={p.vencido ? "1" : "0"}>
              <div><strong>{p.cantidad} × {p.activo}</strong><div className="suave">{p.destino ?? "Sin destino"} · {p.prevista ? `devolver el ${fechaCorta(p.prevista)}` : "sin fecha de devolución"}</div>
                {p.vencido ? <span className="insignia error">Vencido hace {p.dias_retraso} día(s): devuélvelo</span> : null}</div>
            </Link>
          ))}
        </section>
      ) : null}

      {misReservas.length > 0 ? (
        <section className="pila-s" aria-labelledby="h-res" data-testid="mis-reservas">
          <h2 id="h-res" style={{ margin: 0 }}>Mis reservas</h2>
          {misReservas.map((r) => (
            <Link key={r.id} href={`/app/activos/ver?c=${r.codigo}`} className={`${estilos.item} ${estilos.itemLink}`}>
              <div><strong>{r.cantidad} × {r.activo}</strong><div className="suave">{fechaHora(r.desde)} a {fechaHora(r.hasta)}{r.destino ? ` · ${r.destino}` : ""}</div></div>
              <span className="insignia neutra">{ROTULO_RESERVA[r.estado_efectivo]}</span>
            </Link>
          ))}
        </section>
      ) : null}

      <section className="pila-s" aria-labelledby="h-inv">
        <h2 id="h-inv" style={{ margin: 0 }}>Inventario de la sede</h2>
        <div className="campo"><label htmlFor="busca-activo" className="solo-lector">Buscar</label><input id="busca-activo" type="search" placeholder="Buscar por nombre o código" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {d.cargando ? <p role="status" className="suave">Cargando…</p> : filtrados.length === 0 ? <div className="vacio">No hay elementos.</div> : filtrados.map((a) => (
          <Link key={a.id} href={`/app/activos/ver?c=${a.codigo}`} className={`${estilos.item} ${estilos.itemLink}`}>
            <div><strong>{a.nombre}</strong><div className="suave">{a.codigo} · {a.ubicacion ?? "sin ubicación"} · {a.disponible}/{a.cantidad}</div></div>
            <Estado e={a.estado} />
          </Link>
        ))}
      </section>

      {escaneando ? <Dialogo titulo="Escanear etiqueta" onCerrar={() => setEscaneando(false)}><EscanerQr alLeer={abrir} alCancelar={() => setEscaneando(false)} /></Dialogo> : null}
      {alta && ficha ? <FormAlta sedeId={ficha.sede_id} categorias={d.categorias} ubicaciones={d.ubicaciones} miNombre={ficha.nombre ?? ""} exigirFirmas={d.ajuste.exigir_firmas} ejecutar={ejecutar} onCerrar={() => setAlta(false)}
        onHecho={() => { setAlta(false); setAviso(bandeja.conRed ? "Elemento dado de alta." : "Alta guardada en el móvil: se enviará al volver la red."); setTimeout(() => void d.recargar(), 700); }} /> : null}
    </div>
  );
}
