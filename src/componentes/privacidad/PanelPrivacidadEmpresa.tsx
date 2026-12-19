"use client";

// Privacidad y derechos, vista de la empresa responsable. Quien administra (con segundo factor) ve cuántas personas han leído la
// información, recibe las solicitudes de derechos de su equipo con su plazo, y las tramita con una nota que la persona leerá. Cada
// recepción y cada decisión queda en el registro de auditoría de la empresa. La lista sale del servidor: no se recuerda nada en el navegador.
import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { aErrorApi } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { privacidadApi } from "@/privacidad/api";
import { decisionesPosibles, diasHastaVencer, esFinal, fechaLarga, NOTA_MAX, problemaDeResolucion, type EstadoSolicitud, type ResumenPrivacidad, type SolicitudEmpresa } from "@/privacidad/logica";
import { DERECHOS, ENLACES, ESTADO_SOLICITUD, TEXTOS_EMPRESA as T, VERSION_INFORMACION } from "@/privacidad/textos";

const ROTULO_ACCION: Record<string, string> = { en_tramite: "Marcar en trámite", prorrogada: "Ampliar el plazo", resuelta: "Resolver", denegada: "Denegar con motivo" };

export default function PanelPrivacidadEmpresa() {
  const { cliente, perfil } = useSesionLista();
  const ahora = useAhora() || 1;
  const [lista, setLista] = useState<SolicitudEmpresa[] | null>(null);
  const [resumen, setResumen] = useState<ResumenPrivacidad | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const actua = perfil.rol === "admin_tenant" && perfil.mfa;

  const cargar = useCallback(async () => {
    if (!actua) return;
    try {
      const [l, r] = await Promise.all([privacidadApi.solicitudes(cliente), privacidadApi.resumen(cliente, VERSION_INFORMACION)]);
      setLista(l);
      setResumen(r);
      setError("");
    } catch (x) {
      setError(aErrorApi(x).message);
      setLista((l) => l ?? []);
    }
  }, [cliente, actua]);
  useCargaDiferida(cargar);

  if (perfil.rol !== "admin_tenant") return <Aviso tipo="aviso">Las solicitudes de derechos las atiende quien administra la empresa.</Aviso>;
  if (!perfil.mfa) return <Aviso tipo="aviso">Para ver las solicitudes de derechos hace falta confirmar con el segundo factor.</Aviso>;

  return (
    <div className="pila" style={{ maxWidth: 880 }}>
      <header className="cabecera-pagina"><h1>{T.titulo}</h1></header>
      <p className="suave" style={{ margin: 0 }}>{T.intro}</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}

      <section className="tarjeta pila-s" aria-labelledby="t-lecturas" data-testid="resumen-lecturas">
        <h2 id="t-lecturas" style={{ fontSize: 17, margin: 0 }}>{T.lecturas}</h2>
        <p className="pequeno suave" style={{ margin: 0 }}>{T.lecturasAyuda}</p>
        {resumen ? (
          <p style={{ margin: 0 }}>
            <strong data-testid="han-leido">{resumen.han_leido}</strong> de <strong data-testid="con-cuenta">{resumen.personas_con_cuenta}</strong> personas con cuenta han leído la versión {VERSION_INFORMACION}.
          </p>
        ) : <p role="status" className="suave">Cargando…</p>}
        <p className="pequeno" style={{ margin: 0 }}>
          <Link href={ENLACES.capaCompleta}>Ver lo que ven tus personas</Link>
          {" · "}
          <a href={ENLACES.politica} target="_blank" rel="noreferrer">Política de privacidad</a>
          {" · "}
          <a href={ENLACES.encargo} target="_blank" rel="noreferrer">Contrato de encargo</a>
        </p>
      </section>

      <section className="pila" aria-labelledby="t-solicitudes">
        <h2 id="t-solicitudes" style={{ fontSize: 17, margin: 0 }}>{T.solicitudes}{resumen ? ` (${resumen.solicitudes_abiertas} abiertas)` : ""}</h2>
        <p className="pequeno suave" style={{ margin: 0 }}>{T.plazoAyuda}</p>
        {lista === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio" data-testid="sin-solicitudes">{T.sinSolicitudes}</div> : (
          <ul className="pila" style={{ listStyle: "none", padding: 0, margin: 0 }} data-testid="solicitudes-empresa">
            {lista.map((s) => <Fila key={s.id} s={s} ahora={ahora} onHecho={async (m) => { setAviso(m); await cargar(); }} onError={setError} cliente={cliente} />)}
          </ul>
        )}
      </section>

      <section className="tarjeta pila-s" aria-labelledby="t-modelos">
        <h2 id="t-modelos" style={{ fontSize: 17, margin: 0 }}>{T.documentos}</h2>
        <p className="pequeno suave" style={{ margin: 0 }}>{T.documentosTexto}</p>
      </section>
      <section className="tarjeta pila-s" aria-labelledby="t-tucuenta">
        <h2 id="t-tucuenta" style={{ fontSize: 17, margin: 0 }}>{T.tuCuenta}</h2>
        <p className="pequeno suave" style={{ margin: 0 }}>{T.tuCuentaTexto}</p>
      </section>
    </div>
  );
}

function Fila({ s, ahora, cliente, onHecho, onError }: { s: SolicitudEmpresa; ahora: number; cliente: ReturnType<typeof useSesionLista>["cliente"]; onHecho: (m: string) => Promise<void>; onError: (m: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [estado, setEstado] = useState<EstadoSolicitud>("resuelta");
  const [nota, setNota] = useState("");
  const [fallo, setFallo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const acciones = decisionesPosibles(s);
  const dias = diasHastaVencer(s.vence_en, ahora);
  const nombreDerecho = DERECHOS.find((d) => d.id === s.derecho)?.nombre ?? s.derecho;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const p = problemaDeResolucion(estado, nota);
    if (p) return setFallo(p);
    setOcupado(true);
    setFallo("");
    onError("");
    try {
      await privacidadApi.resolver(cliente, s.id, estado, nota);
      setAbierta(false);
      setNota("");
      await onHecho(`Solicitud de ${nombreDerecho.toLowerCase()}: ${ESTADO_SOLICITUD[estado]?.toLowerCase() ?? estado}.`);
    } catch (x) {
      setFallo(aErrorApi(x).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <li className="tarjeta pila-s" data-testid="solicitud-empresa" data-estado={s.estado} data-derecho={s.derecho}>
      <div className="fila-envuelta">
        <strong>{nombreDerecho}</strong>
        <span className={`insignia${esFinal(s.estado) ? " neutra" : s.vencida ? " error" : " info"}`}>{ESTADO_SOLICITUD[s.estado] ?? s.estado}</span>
        {s.vencida ? <span className="insignia error">{T.vencida}</span> : null}
        <div className="espacio" />
        <span className="pequeno suave">{s.persona ?? (s.con_ficha ? "Persona de la empresa" : "Cuenta sin ficha")}</span>
      </div>
      <p className="pequeno suave" style={{ margin: 0 }}>
        Recibida el {fechaLarga(s.recibida_en)}. Fecha límite: {fechaLarga(s.vence_en)}
        {esFinal(s.estado) ? "." : dias >= 0 ? `, quedan ${dias} día${dias === 1 ? "" : "s"}.` : `, venció hace ${-dias} día${dias === -1 ? "" : "s"}.`}
      </p>
      {s.detalle ? <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{s.detalle}</p> : null}
      {s.nota ? <p style={{ margin: 0 }}><span className="negrita">Respuesta enviada:</span> {s.nota}</p> : null}
      {acciones.length > 0 && !abierta ? <div><button className="btn btn-s" type="button" onClick={() => { setAbierta(true); setEstado(acciones.includes("resuelta") ? "resuelta" : acciones[0]!); }} data-testid="tramitar">Tramitar</button></div> : null}
      {abierta ? (
        <form className="pila-s" onSubmit={(e) => void enviar(e)} data-testid="form-resolver">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
            <legend className="etiqueta">Decisión</legend>
            {acciones.map((a) => (
              <label key={a} className="fila" style={{ gap: 8 }}>
                <input type="radio" name={`dec-${s.id}`} value={a} checked={estado === a} onChange={() => setEstado(a)} data-testid={`decision-${a}`} />
                <span>{ROTULO_ACCION[a]}</span>
              </label>
            ))}
          </fieldset>
          <div className="campo">
            <label htmlFor={`nota-${s.id}`}>{T.notaEtiqueta}</label>
            <textarea id={`nota-${s.id}`} maxLength={NOTA_MAX} value={nota} onChange={(e) => setNota(e.target.value)} data-testid="nota-resolucion" />
            <span className="ayuda">{T.notaAyuda}</span>
          </div>
          {fallo ? <Aviso tipo="error">{fallo}</Aviso> : null}
          <div className="fila-envuelta">
            <button className="btn btn-primario btn-s" type="submit" disabled={ocupado} data-testid="guardar-decision">{ocupado ? "Guardando…" : "Guardar"}</button>
            <button className="btn btn-s" type="button" onClick={() => { setAbierta(false); setFallo(""); }}>Cancelar</button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
