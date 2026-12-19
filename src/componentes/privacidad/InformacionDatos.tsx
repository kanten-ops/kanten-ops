"use client";

// «Cómo se usan tus datos»: la pantalla que ve la persona trabajadora antes de su primer fichaje y cuando quiera volver a verla.
// Dice lo que el producto hace de verdad (posición solo en el instante de fichar, foto opcional, cola cifrada sin red, derechos y a quién
// dirigirse: la empresa) y registra en el servidor que la persona la ha leído. Es una lectura, no un consentimiento: la base jurídica es de
// la empresa y la pantalla lo dice. No se guarda nada en el navegador.
import { useCallback, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida, useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { esContenedor } from "@/plataforma/contenedor";
import { privacidadApi } from "@/privacidad/api";
import { fechaLarga, type Lectura } from "@/privacidad/logica";
import { ENLACES, PANTALLA_TRABAJADOR as P, PUNTOS_TRABAJADOR, VERSION_INFORMACION, rellenar } from "@/privacidad/textos";

export default function InformacionDatos({ modo, onConfirmada }: { modo: "puerta" | "consulta"; onConfirmada?: () => void }) {
  const { cliente, perfil, cerrarSesion } = useSesionLista();
  const conRed = useConRed();
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    if (modo !== "consulta") return;
    try { setLectura(await privacidadApi.lectura(cliente, VERSION_INFORMACION)); } catch { setLectura(null); }
  }, [cliente, modo]);
  useCargaDiferida(cargar);

  async function confirmar() {
    setOcupado(true);
    setError("");
    try {
      const r = await privacidadApi.confirmarLectura(cliente, VERSION_INFORMACION, esContenedor() ? "app" : "pwa");
      setLectura(r);
      onConfirmada?.();
    } catch (e) {
      setError(aErrorApi(e).sinRed ? P.sinConexion : P.errorConfirmar);
    } finally {
      setOcupado(false);
    }
  }

  const datos = { empresa: perfil.tenant.nombre };
  const yaLeida = lectura?.leida === true;
  return (
    <section className="tarjeta pila" aria-labelledby="t-datos" data-testid="informacion-datos" data-modo={modo}>
      <h1 id="t-datos" style={{ margin: 0 }}>{P.titulo}</h1>
      <p className="suave" style={{ margin: 0 }}>{modo === "puerta" ? P.introPuerta : P.introConsulta}</p>
      <dl className="pila" style={{ margin: 0 }}>
        {PUNTOS_TRABAJADOR.map((p) => (
          <div key={p.id} className="pila-s" data-testid={`punto-${p.id}`}>
            <dt className="negrita">{p.titulo}</dt>
            <dd style={{ margin: 0 }}>{rellenar(p.texto, datos)}</dd>
          </div>
        ))}
      </dl>
      <p className="pequeno fila-envuelta" style={{ margin: 0 }}>
        <Link href={ENLACES.capaCompleta}>{P.capaCompleta}</Link>
        <a href={ENLACES.politica} target="_blank" rel="noreferrer">{P.politica}</a>
        {modo === "consulta" ? <Link href={ENLACES.misDerechos} data-testid="ir-mis-derechos">{P.misDerechos}</Link> : null}
      </p>
      {yaLeida && lectura?.leida_en ? <Aviso tipo="ok" rol="status">{rellenar(P.confirmada, { fecha: fechaLarga(lectura.leida_en) })}</Aviso> : null}
      {!conRed && !yaLeida ? <Aviso tipo="info">{P.sinConexion}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!yaLeida ? (
        <button className="btn btn-primario" style={{ minHeight: 52 }} type="button" onClick={() => void confirmar()} disabled={ocupado} data-testid="confirmar-lectura">
          {ocupado ? P.confirmando : P.confirmar}
        </button>
      ) : null}
      {modo === "puerta" ? <button className="btn btn-s" type="button" onClick={() => void cerrarSesion()}>{P.salir}</button> : null}
    </section>
  );
}
