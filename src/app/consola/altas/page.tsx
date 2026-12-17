"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { IcoPersonas } from "@/componentes/Iconos";
import { leer } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes } from "@/lib/tiempo";

interface Imp { id: string; archivo: string; total: number; creadas: number; rechazadas: number; duplicadas: number; creada_en: string }

export default function Altas() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<Imp[] | null>(null);
  const cargar = useCallback(async () => {
    if (perfil.rol !== "admin_tenant" || !perfil.mfa) { setLista([]); return; }
    try { setLista(await leer<Imp>(cliente.from("importaciones").select("*").order("creada_en", { ascending: false }).limit(20))); } catch { setLista([]); }
  }, [cliente, perfil]);
  useCargaDiferida(cargar);
  return (
    <>
      <div className="cabecera-pagina"><h1>Altas de personas</h1></div>
      <div className="cuadricula-2">
        <section className="tarjeta pila" aria-labelledby="h-imp">
          <h2 id="h-imp">Importar desde un archivo</h2>
          <p className="suave">Sube un CSV o un Excel, asigna las columnas, revisa las filas y entran todas de una vez. Detecta duplicados y te devuelve las filas rechazadas.</p>
          <Link className="btn btn-primario" href="/consola/altas/importar" data-testid="ir-importar"><IcoPersonas width={16} height={16} /> Importar personas</Link>
        </section>
        <section className="tarjeta pila" aria-labelledby="h-inv">
          <h2 id="h-inv">Invitaciones y recuperación</h2>
          <p className="suave">Genera códigos (uno por persona o en lote) con QR para imprimir. Cada persona crea su cuenta con su código. También sirven para recuperar un acceso perdido.</p>
          <Link className="btn btn-primario" href="/consola/altas/invitaciones" data-testid="ir-invitaciones">Invitar a personas</Link>
        </section>
      </div>
      <section className="pila" aria-labelledby="h-hist">
        <h2 id="h-hist">Últimas importaciones</h2>
        {lista === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">Todavía no se ha importado nada.</div> : (
          <table className="tabla" data-testid="tabla-importaciones">
            <thead><tr><th>Archivo</th><th>Fecha</th><th>Filas</th><th>Creadas</th><th>Duplicadas</th><th>Rechazadas</th></tr></thead>
            <tbody>{lista.map((i) => <tr key={i.id}><td><strong>{i.archivo}</strong></td><td>{diaMes(i.creada_en.slice(0, 10))}</td><td>{i.total}</td><td>{i.creadas}</td><td>{i.duplicadas}</td><td>{i.rechazadas}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
