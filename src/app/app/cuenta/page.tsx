"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CambiarRol from "@/componentes/altas/CambiarRol";
import Aviso from "@/componentes/ui/Aviso";
import EnlacePruebasMovil from "@/componentes/EnlacePruebasMovil";
import { useApp } from "@/lib/app-trabajador";
import { ENLACES } from "@/privacidad/textos";
import { useSesionLista } from "@/lib/sesion";

const ROL = { operario: "Operario", supervisor: "Supervisor", dispatcher: "Dispatcher", admin_tenant: "Administrador", superadmin: "Plataforma", admin_grupo: "Administrador de grupo" } as const;

export default function Cuenta() {
  const { perfil, cliente, cerrarSesion } = useSesionLista();
  const { ficha, sede, turnos, recibos, contadores, conRed, sincronizar } = useApp();
  const [correo, setCorreo] = useState("");
  useEffect(() => { cliente.auth.getUser().then(({ data }) => setCorreo(data.user?.email ?? "")).catch(() => {}); }, [cliente]);

  // «Descargar mi copia»: lo que esta cuenta tiene en este móvil, en un archivo que se guarda donde la persona quiera.
  function descargar() {
    const copia = { generada_en: new Date().toISOString(), cuenta: correo, ficha: ficha?.worker_ref, turnos, fichajes_en_este_movil: recibos };
    const url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mi-copia-ops.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <h1>Cuenta</h1>
      <EnlacePruebasMovil />
      <section className="tarjeta pila" aria-labelledby="h-yo">
        <h2 id="h-yo">{ficha?.nombre ?? "Mi cuenta"}</h2>
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px" }}>
          <dt className="suave">Correo</dt><dd style={{ margin: 0 }} data-testid="cuenta-correo">{correo || "—"}</dd>
          <dt className="suave">Empresa</dt><dd style={{ margin: 0 }}>{perfil.tenant.nombre}</dd>
          <dt className="suave">Sede</dt><dd style={{ margin: 0 }}>{sede?.nombre ?? "—"}</dd>
          <dt className="suave">Perfil</dt><dd style={{ margin: 0 }}>{ROL[perfil.rol]}</dd>
        </dl>
        <CambiarRol id="cambiar-rol-app" />
      </section>
      <section className="tarjeta pila" aria-labelledby="h-movil">
        <h2 id="h-movil">Mi móvil</h2>
        <p>Los fichajes se guardan cifrados en este móvil y se envían al servidor cuando hay conexión.</p>
        <p data-testid="estado-cola">{conRed ? "Con conexión." : "Sin conexión."} Pendientes de envío: <strong>{contadores?.pendientes ?? 0}</strong> · Enviados: {contadores?.enviados ?? 0}</p>
        <button className="btn" onClick={() => void sincronizar(true)}>Enviar ahora</button>
        <button className="btn" onClick={descargar}>Descargar mi copia</button>
      </section>
      <section className="tarjeta pila" aria-labelledby="h-datos" data-testid="seccion-mis-datos">
        <h2 id="h-datos">Mis datos y mis derechos</h2>
        <p>Tu empresa es la responsable de los datos de tu trabajo. Aquí ves cómo se usan y puedes pedirle acceso, corrección o borrado.</p>
        <div className="fila-envuelta">
          <Link className="btn" href={ENLACES.misDatos} data-testid="ir-mis-datos">Cómo se usan mis datos</Link>
          <Link className="btn" href={ENLACES.misDerechos} data-testid="ir-ejercer-derechos">Mis derechos</Link>
          <a className="btn" href={ENLACES.politica} target="_blank" rel="noreferrer" data-testid="ir-politica">Política de privacidad</a>
        </div>
      </section>
      <section className="tarjeta pila" aria-labelledby="h-acc">
        <h2 id="h-acc">Acceso</h2>
        <p>Los móviles vinculados a tu cuenta y la llave del teléfono.</p>
        <Link className="btn" href="/app/cuenta/dispositivos" data-testid="ir-mis-dispositivos">Mis dispositivos</Link>
      </section>
      {perfil.trabajadores.length === 0 ? <Aviso tipo="info">Esta cuenta no tiene ficha de trabajador.</Aviso> : null}
      <button className="btn btn-peligro" style={{ minHeight: 52 }} onClick={() => void cerrarSesion()} data-testid="cerrar-sesion">Cerrar sesión</button>
    </>
  );
}
