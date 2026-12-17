"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { IcoSinRed } from "../Iconos";
import Aviso from "../ui/Aviso";
import { useCargaDiferida } from "../../lib/efectos";
import type { BibliotecaLocal } from "../../conocimiento/almacen-local";
import type { Origen, ServicioConocimiento } from "../../conocimiento/servicio";
import { NOMBRE_SECTOR, SECTORES, type Resultado } from "../../conocimiento/tipos";
import { T } from "../../conocimiento/textos";
import estilos from "./conocimiento.module.css";
import BusquedaExterna from "../asistente/BusquedaExterna";
import type { PuertosExterno } from "../asistente/puertos-externo";

interface Props {
  servicio: ServicioConocimiento;
  biblioteca: BibliotecaLocal;
  conRed: boolean;
  /** Ruta base del visor, sin barra final: /app/conocimiento o /consola/conocimiento. */
  base: string;
  puesto?: string | null;
  /** Búsqueda fuera de la base (módulo asistente_ia). */
  externo?: PuertosExterno;
}

const ORIGEN: Record<Resultado["origen"], string> = { plataforma: T.origenPlataforma, propio: T.origenPropio, adaptado: T.origenAdaptado };

export default function BuscadorConocimiento({ servicio, biblioteca, conRed, base, puesto = null, externo }: Props) {
  const [pestana, setPestana] = useState<"biblioteca" | "asignados">("biblioteca");
  const [consulta, setConsulta] = useState("");
  const [sector, setSector] = useState<string | null>(null);
  const [res, setRes] = useState<Resultado[]>([]);
  const [origen, setOrigen] = useState<Origen>("local");
  const [asig, setAsig] = useState<{ resultados: Resultado[]; disponible: boolean }>({ resultados: [], disponible: true });
  const [listos, setListos] = useState<number | null>(null);
  const [errorDescarga, setErrorDescarga] = useState(false);
  const seq = useRef(0);

  // Prepara la biblioteca para usarla sin red (una sola descarga, ya incluida en la app).
  const preparar = useCallback(async () => {
    try {
      const e = await biblioteca.asegurarPlataforma();
      setListos(e.plataforma + e.propios);
    } catch {
      setErrorDescarga(true);
    }
  }, [biblioteca]);
  useCargaDiferida(preparar);

  const buscar = useCallback(async () => {
    const n = ++seq.current;
    const r = await servicio.buscar(consulta, sector, conRed);
    if (n !== seq.current) return;
    setRes(r.resultados);
    setOrigen(r.origen);
  }, [servicio, consulta, sector, conRed]);

  // La búsqueda espera un instante tras teclear y tras terminar de preparar la biblioteca.
  useEffect(() => {
    const t = setTimeout(() => void buscar(), consulta ? 200 : 0);
    return () => clearTimeout(t);
  }, [buscar, listos, consulta]);

  const cargarAsignados = useCallback(async () => {
    setAsig(await servicio.asignados(puesto, null, conRed));
  }, [servicio, puesto, conRed]);
  useEffect(() => {
    if (pestana !== "asignados") return;
    const t = setTimeout(() => void cargarAsignados(), 0);
    return () => clearTimeout(t);
  }, [pestana, cargarAsignados]);

  const lista = pestana === "biblioteca" ? res : asig.resultados;

  return (
    <div className="pila" data-testid="buscador-conocimiento">
      <header className="pila">
        <h1>{T.titulo}</h1>
        <p className="suave">{T.intro}</p>
      </header>

      <div role="tablist" aria-label={T.titulo} className="fila-envuelta">
        {(["biblioteca", "asignados"] as const).map((p) => (
          <button key={p} role="tab" aria-selected={pestana === p} className={`btn ${pestana === p ? "btn-primario" : ""}`} onClick={() => setPestana(p)}>
            {p === "biblioteca" ? T.pestanaBuscar : T.pestanaAsignados}
          </button>
        ))}
      </div>

      {pestana === "biblioteca" ? (
        <>
          <div className="campo">
            <label htmlFor="kb-q">{T.buscar}</label>
            <input id="kb-q" type="search" inputMode="search" enterKeyHint="search" autoComplete="off" placeholder={T.buscarAyuda}
              value={consulta} onChange={(e) => setConsulta(e.target.value)} />
          </div>
          <div className={estilos.sectores} role="group" aria-label="Sector">
            <button className={estilos.chip} aria-pressed={sector === null} onClick={() => setSector(null)}>{T.todosSectores}</button>
            {SECTORES.map((s) => (
              <button key={s} className={estilos.chip} aria-pressed={sector === s} onClick={() => setSector(sector === s ? null : s)}>{NOMBRE_SECTOR[s]}</button>
            ))}
          </div>
        </>
      ) : null}

      <div className={estilos.estadoRed} role="status">
        {!conRed || origen === "local" ? <IcoSinRed width={16} height={16} /> : null}
        <span>
          {!conRed ? T.sinRed : origen === "local" && pestana === "biblioteca" ? T.desdeLocal : T.conRed}
          {listos !== null ? ` ${T.listaParaSinRed(listos)}.` : ` ${T.descargando}`}
        </span>
      </div>
      {errorDescarga ? <Aviso tipo="aviso">{T.errorDescarga}</Aviso> : null}
      {pestana === "asignados" && !asig.disponible ? <Aviso tipo="info">{T.asignadosSinRed}</Aviso> : null}

      {lista.length === 0 ? (
        <>
          <div className="vacio">{pestana === "asignados" && asig.disponible ? T.asignadosVacio : T.sinResultados}</div>
          {pestana === "biblioteca" && externo && consulta.trim().length >= 5 ? (
            <BusquedaExterna key={consulta.trim()} pregunta={consulta.trim()} puertos={externo} baseConocimiento={base} conRed={conRed} />
          ) : null}
        </>
      ) : (
        <ul className={estilos.lista} data-testid="resultados-conocimiento">
          {lista.map((r) => (
            <li key={r.slug}>
              <Link href={`${base}/ver?p=${encodeURIComponent(r.slug)}`} className={`tarjeta ${estilos.tarjetaRes}`}>
                <h2>{r.titulo}</h2>
                <p className={estilos.resumen}>{r.resumen}</p>
                <span className="fila-envuelta">
                  {r.obligatorio ? <span className="insignia aviso">{T.obligatorio}</span> : null}
                  <span className="insignia neutra">{ORIGEN[r.origen]}</span>
                  {r.sectores.slice(0, 2).map((s) => <span key={s} className="insignia info">{NOMBRE_SECTOR[s as keyof typeof NOMBRE_SECTOR] ?? s}</span>)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
