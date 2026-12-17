"use client";

import { useCallback, useState } from "react";
import { aprobarDispositivo, borrarPolitica, configAcceso, dispositivosEmpresa, emitirCodigoDispositivo, guardarAjustes, guardarPolitica, rechazarDispositivo, revocarDispositivo, senalesDispositivo } from "@/acceso/api-acceso";
import { NIVELES, ROLES_POLITICA, type AjustesAcceso, type ConfigAcceso, type Modo, type PersonaDispositivos, type Senal } from "@/acceso/tipos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesion, useSesionLista } from "@/lib/sesion";
import { fechaHora, TEXTO_SENAL, TEXTO_VIA } from "./formato";

const MODOS: { modo: Modo; titulo: string; texto: string }[] = [
  { modo: "apagada", titulo: "Apagada", texto: "No se registra ningún dispositivo. Es como estaba antes." },
  { modo: "avisar", titulo: "Avisar", texto: "Cada móvil se vincula y los nuevos piden aprobación, pero nadie se queda sin entrar. Sirve para probar." },
  { modo: "exigir", titulo: "Exigir", texto: "Sin un dispositivo vinculado y aprobado no hay acceso. Un móvil nuevo espera la aprobación del anterior, de quien administra o de un código." },
];
const QR: { v: AjustesAcceso["qr_no_vinculado"]; titulo: string; texto: string }[] = [
  { v: "permitir", titulo: "Permitir", texto: "El fichaje entra igual que siempre." },
  { v: "marcar", titulo: "Marcar y bajar un grado", texto: "El fichaje entra, baja un grado de garantía y queda marcado." },
  { v: "rechazar", titulo: "Rechazar", texto: "El fichaje no entra hasta que el móvil se vincule." },
];

export default function PaginaAcceso() {
  const { perfil } = useSesionLista();
  const esAdmin = perfil.rol === "admin_tenant";
  return (
    <>
      <div className="cabecera-pagina"><h1>Acceso y dispositivos</h1></div>
      <p className="suave">Quién entra, desde qué móvil y con qué seguridad. El cambio de dispositivo se anota en el libro inalterable como una señal; no se guarda posición ni dirección, y no se puntúa a nadie.</p>
      {esAdmin ? <ConfiguracionAcceso /> : <Aviso tipo="info">La política de acceso la configura el administrador. Aquí puedes ver los dispositivos de tu sede y resolver las solicitudes.</Aviso>}
      <PersonasYDispositivos />
      <ListaSenales />
    </>
  );
}

function ConfiguracionAcceso() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const { acceso, refrescarAcceso, recargar } = useSesion();
  const [cfg, setCfg] = useState<ConfigAcceso | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [nuevaExc, setNuevaExc] = useState({ rol: "operario", nivel: "3", ambito: "" });

  const cargar = useCallback(async () => {
    try { setCfg(await configAcceso(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function guardar(p: Partial<Omit<AjustesAcceso, "guardados">>, texto: string) {
    setOcupado(true); setError(""); setMsg("");
    try { setCfg(await guardarAjustes(cliente, p)); setMsg(texto); await refrescarAcceso(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  async function ponerNivel(rol: string, nivel: number, sede: string | null, servicio: string | null) {
    setOcupado(true); setError(""); setMsg("");
    try { await guardarPolitica(cliente, rol, nivel, sede, servicio); await cargar(); setMsg("Política guardada."); await refrescarAcceso(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  async function quitar(id: string) {
    setOcupado(true); setError("");
    try { await borrarPolitica(cliente, id); await cargar(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  // Pasar a «exigir» pide que esta sesión ya esté vinculada: si no lo está, primero se pasa a «avisar» y se vincula este móvil.
  async function exigir() {
    setOcupado(true); setError(""); setMsg("");
    try {
      if (!acceso?.factores?.dispositivo) {
        await guardarAjustes(cliente, { vinculacion: "avisar" });
        await recargar();
      }
      setCfg(await guardarAjustes(cliente, { vinculacion: "exigir" }));
      setMsg("A partir de ahora, cada acceso necesita un dispositivo vinculado y aprobado.");
      await refrescarAcceso();
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }

  if (!cfg) return error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>;
  const a = cfg.ajustes;
  const nivelDe = (rol: string) => cfg.politicas.find((p) => p.rol === rol && !p.sede_id && !p.servicio_id)?.nivel_minimo ?? (rol === "admin_tenant" ? cfg.suelo.admin_tenant : 1);
  const excepciones = cfg.politicas.filter((p) => p.sede_id || p.servicio_id);
  const nombreAmbito = (sede: string | null, serv: string | null) => (sede ? `Sede ${sedes.find((s) => s.id === sede)?.nombre ?? ""}` : `Servicio ${cfg.servicios.find((s) => s.id === serv)?.nombre ?? ""}`);

  return (
    <>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {msg ? <Aviso tipo="ok">{msg}</Aviso> : null}

      <section className="tarjeta pila" aria-labelledby="h-vinc">
        <h2 id="h-vinc">Vinculación de dispositivos</h2>
        <p className="suave">Cada persona tiene una clave en su móvil, que no sale de él. El servidor guarda solo la parte pública. Un acceso desde un móvil nuevo no se prohíbe: queda pendiente hasta que alguien lo aprueba.</p>
        <div role="radiogroup" aria-label="Modo de la vinculación" className="pila-s">
          {MODOS.map((m) => (
            <label key={m.modo} className="fila" style={{ alignItems: "flex-start", gap: 8 }}>
              <input type="radio" name="modo" checked={a.vinculacion === m.modo} disabled={ocupado}
                     onChange={() => (m.modo === "exigir" ? void exigir() : void guardar({ vinculacion: m.modo }, "Modo guardado."))} data-testid={`modo-${m.modo}`} />
              <span><strong>{m.titulo}.</strong> {m.texto}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="tarjeta pila" aria-labelledby="h-niv">
        <h2 id="h-niv">Nivel de acceso por perfil</h2>
        <p className="suave">El nivel mínimo que debe alcanzar cada perfil para entrar. El administrador y la plataforma llevan siempre segundo factor: no se puede bajar del nivel 2. Para dar un paso sensible (cerrar la nómina, exportar datos personales, dar roles, cambiar esta política o revocar el móvil de otra persona) se vuelve a pedir el segundo factor.</p>
        <ul className="pila-s" style={{ margin: 0, paddingLeft: 18 }}>{NIVELES.map((n) => <li key={n.nivel}><strong>{n.titulo}.</strong> {n.texto}</li>)}</ul>
        <table className="tabla" data-testid="tabla-niveles">
          <thead><tr><th>Perfil</th><th>Nivel mínimo</th></tr></thead>
          <tbody>
            {ROLES_POLITICA.map((r) => (
              <tr key={r.rol}>
                <td>{r.texto}</td>
                <td>
                  <label className="solo-lector" htmlFor={`niv-${r.rol}`}>Nivel de {r.texto}</label>
                  <select id={`niv-${r.rol}`} value={nivelDe(r.rol)} disabled={ocupado} style={{ width: "auto" }} data-testid={`nivel-${r.rol}`}
                          onChange={(e) => void ponerNivel(r.rol, Number(e.target.value), null, null)}>
                    {NIVELES.filter((n) => r.rol !== "admin_tenant" || n.nivel >= 2).map((n) => <option key={n.nivel} value={n.nivel}>{n.titulo}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {cfg.personas_sin_llave > 0 ? <p className="pequeno suave">{cfg.personas_sin_llave} cuentas todavía no tienen una llave del teléfono. Si exiges el nivel 2 o más, las personas completarán el paso al entrar.</p> : null}
        <h3>Exigir más en una sede o en un servicio</h3>
        <p className="suave pequeno">Una excepción solo puede subir el nivel. Para bajarlo, cambia el nivel general.</p>
        {excepciones.length > 0 ? (
          <table className="tabla"><thead><tr><th>Dónde</th><th>Perfil</th><th>Nivel</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>{excepciones.map((p) => (
              <tr key={p.id}><td>{nombreAmbito(p.sede_id, p.servicio_id)}</td><td>{ROLES_POLITICA.find((r) => r.rol === p.rol)?.texto}</td><td>{p.nivel_minimo}</td>
                <td><button className="btn btn-s" disabled={ocupado} onClick={() => void quitar(p.id)}>Quitar</button></td></tr>))}</tbody></table>
        ) : <p className="suave pequeno">Sin excepciones.</p>}
        <form className="fila" style={{ flexWrap: "wrap", gap: 8, alignItems: "flex-end" }} onSubmit={(e) => {
          e.preventDefault();
          const [tipo, id] = nuevaExc.ambito.split(":");
          if (id) void ponerNivel(nuevaExc.rol, Number(nuevaExc.nivel), tipo === "sede" ? id : null, tipo === "servicio" ? id : null);
        }}>
          <div className="campo"><label htmlFor="exc-ambito">Dónde</label>
            <select id="exc-ambito" value={nuevaExc.ambito} onChange={(e) => setNuevaExc({ ...nuevaExc, ambito: e.target.value })}>
              <option value="">Elige…</option>
              {sedes.map((s) => <option key={s.id} value={`sede:${s.id}`}>Sede {s.nombre}</option>)}
              {cfg.servicios.map((s) => <option key={s.id} value={`servicio:${s.id}`}>Servicio {s.nombre}</option>)}
            </select></div>
          <div className="campo"><label htmlFor="exc-rol">Perfil</label>
            <select id="exc-rol" value={nuevaExc.rol} onChange={(e) => setNuevaExc({ ...nuevaExc, rol: e.target.value })}>
              {ROLES_POLITICA.map((r) => <option key={r.rol} value={r.rol}>{r.texto}</option>)}</select></div>
          <div className="campo"><label htmlFor="exc-niv">Nivel</label>
            <select id="exc-niv" value={nuevaExc.nivel} onChange={(e) => setNuevaExc({ ...nuevaExc, nivel: e.target.value })}>{NIVELES.map((n) => <option key={n.nivel} value={n.nivel}>{n.nivel}</option>)}</select></div>
          <button className="btn" type="submit" disabled={ocupado || !nuevaExc.ambito}>Añadir excepción</button>
        </form>
      </section>

      <section className="tarjeta pila" aria-labelledby="h-lim">
        <h2 id="h-lim">Límite de dispositivos por perfil</h2>
        <p className="suave">Cuántos móviles puede tener vinculados cada persona. Al aprobar uno nuevo por encima del límite, el más antiguo se retira.</p>
        <div className="cuadricula-2">
          {([["limite_operario", "Operario"], ["limite_supervisor", "Supervisor"], ["limite_dispatcher", "Dispatcher"], ["limite_admin", "Administrador"]] as const).map(([k, t]) => (
            <div className="campo" key={k}><label htmlFor={k}>{t}</label>
              <input id={k} type="number" min={1} max={10} defaultValue={a[k]} disabled={ocupado} data-testid={k}
                     onBlur={(e) => { const v = Number(e.target.value); if (v !== a[k] && v >= 1 && v <= 10) void guardar({ [k]: v }, "Límite guardado."); }} /></div>
          ))}
        </div>
      </section>

      <section className="tarjeta pila" aria-labelledby="h-qr">
        <h2 id="h-qr">Fichaje por QR o PIN desde un móvil sin vincular</h2>
        <div role="radiogroup" aria-label="Qué hacer con el fichaje" className="pila-s">
          {QR.map((q) => (
            <label key={q.v} className="fila" style={{ alignItems: "flex-start", gap: 8 }}>
              <input type="radio" name="qr" checked={a.qr_no_vinculado === q.v} disabled={ocupado} onChange={() => void guardar({ qr_no_vinculado: q.v }, "Política de fichaje guardada.")} data-testid={`qr-${q.v}`} />
              <span><strong>{q.titulo}.</strong> {q.texto}</span>
            </label>
          ))}
        </div>
        <div className="campo" style={{ maxWidth: 240 }}><label htmlFor="reauth">Minutos que vale la confirmación del segundo factor (1 a 15)</label>
          <input id="reauth" type="number" min={1} max={15} defaultValue={a.reauth_minutos} disabled={ocupado} data-testid="reauth-minutos"
                 onBlur={(e) => { const v = Number(e.target.value); if (v !== a.reauth_minutos && v >= 1 && v <= 15) void guardar({ reauth_minutos: v }, "Ventana guardada."); }} /></div>
      </section>
      <p className="pequeno suave">Perfil actual: {perfil.rol === "admin_tenant" ? "Administrador" : perfil.rol}. Nivel de esta sesión: {acceso?.nivel_actual ?? "—"}.</p>
    </>
  );
}

function PersonasYDispositivos() {
  const { cliente, perfil } = useSesionLista();
  const [personas, setPersonas] = useState<PersonaDispositivos[] | null>(null);
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState<{ nombre: string; codigo: string; caduca_en: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cargar = useCallback(async () => {
    try { setPersonas(await dispositivosEmpresa(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function accion(f: () => Promise<unknown>) {
    setOcupado(true); setError("");
    try { await f(); await cargar(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }

  return (
    <section className="tarjeta pila" aria-labelledby="h-per" data-testid="personas-dispositivos">
      <h2 id="h-per">Dispositivos por persona</h2>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!personas ? <p role="status" className="suave">Cargando…</p> : personas.length === 0 ? <div className="vacio">Todavía no hay personas.</div> : (
        <table className="tabla">
          <thead><tr><th>Persona</th><th>Dispositivos</th><th>Llaves</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>
            {personas.map((p) => (
              <tr key={p.usuario_id} data-testid="fila-persona">
                <td>{p.nombre}</td>
                <td>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0 }} className="pila-s">
                    {p.dispositivos.length === 0 && p.solicitudes.length === 0 ? <li className="suave">Ninguno</li> : null}
                    {p.dispositivos.map((d) => (
                      <li key={d.id} className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
                        <span>{d.nombre ?? "Móvil"}{d.plataforma && d.plataforma !== d.nombre ? ` (${d.plataforma})` : ""}</span>
                        <span className={`insignia ${d.estado === "activo" ? "" : "neutra"}`}>{d.estado === "activo" ? "Activo" : "Revocado"}</span>
                        <span className="pequeno suave">desde {fechaHora(d.alta_en)}</span>
                        {d.estado === "activo" ? <button className="btn btn-s btn-peligro" disabled={ocupado} data-testid="revocar" onClick={() => void accion(() => revocarDispositivo(cliente, d.id, "otro"))}>Revocar</button> : null}
                      </li>
                    ))}
                    {p.solicitudes.map((s) => (
                      <li key={s.id} className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
                        <span>{s.nombre}</span><span className="insignia aviso">Pendiente</span>
                        <button className="btn btn-s" disabled={ocupado} data-testid="aprobar" onClick={() => void accion(() => aprobarDispositivo(cliente, s.id))}>Aprobar</button>
                        <button className="btn btn-s btn-peligro" disabled={ocupado} onClick={() => void accion(() => rechazarDispositivo(cliente, s.id))}>Rechazar</button>
                      </li>
                    ))}
                  </ul>
                </td>
                <td>{p.llaves}</td>
                <td><button className="btn btn-s" disabled={ocupado} data-testid="dar-codigo"
                            onClick={() => void accion(async () => setCodigo({ nombre: p.nombre, ...(await emitirCodigoDispositivo(cliente, p.usuario_id)) }))}>Dar un código</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {perfil.rol === "supervisor" ? <p className="pequeno suave">Ves las personas de tus sedes. Revocar o aprobar el móvil de otra persona pide tu segundo factor.</p> : null}
      {codigo ? (
        <Dialogo titulo="Código de un solo uso" onCerrar={() => setCodigo(null)}>
          <div className="pila">
            <p>Díselo a {codigo.nombre}. Lo escribe en el móvil nuevo, en la pantalla «Este dispositivo es nuevo». Caduca en 15 minutos y sirve una sola vez.</p>
            <p style={{ fontSize: 26, letterSpacing: 3, textAlign: "center" }} data-testid="codigo-un-solo-uso">{codigo.codigo}</p>
            <div className="modal-pie"><button className="btn btn-primario" onClick={() => setCodigo(null)}>Hecho</button></div>
          </div>
        </Dialogo>
      ) : null}
    </section>
  );
}

function ListaSenales() {
  const { cliente } = useSesionLista();
  const [s, setS] = useState<Senal[] | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try { setS(await senalesDispositivo(cliente, 100)); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);
  return (
    <section className="tarjeta pila" aria-labelledby="h-sen" data-testid="senales">
      <h2 id="h-sen">Señales de cambio de dispositivo</h2>
      <p className="suave pequeno">Cada alta, cambio y revocación queda en el libro inalterable. Es información para entender qué pasó, no una valoración de nadie.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!s ? <p role="status" className="suave">Cargando…</p> : s.length === 0 ? <div className="vacio">Sin señales todavía.</div> : (
        <table className="tabla">
          <thead><tr><th>Cuándo</th><th>Qué</th><th>Persona</th><th>Dispositivo</th><th>Libro</th></tr></thead>
          <tbody>
            {s.map((x) => (
              <tr key={x.id}>
                <td>{fechaHora(x.creada_en)}</td>
                <td>{TEXTO_SENAL[x.tipo] ?? x.tipo}{x.via ? ` · ${TEXTO_VIA[x.via] ?? x.via}` : ""}{x.cambio ? <> <span className="insignia info">cambio de dispositivo</span></> : null}</td>
                <td>{x.persona}</td>
                <td>{x.dispositivo ?? "—"}</td>
                <td className="pequeno suave">n.º {x.libro_seq ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
