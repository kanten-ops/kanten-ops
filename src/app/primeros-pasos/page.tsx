"use client";

// Primer día guiado tras el alta: segundo factor, primera sede, primera persona, su invitación y el primer fichaje. Qué pasos
// están hechos lo calcula la base de datos (api.primeros_pasos); esta pantalla solo ofrece cada acción con las funciones que ya
// existen en la consola (crear_sede, crear_trabajador, crear_invitaciones). Con el plan Gratis rigen sus límites (1 centro y 5
// personas): si se superan, la base lo dice y aquí se muestra tal cual.
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { crearInvitaciones } from "@/altas/cliente-altas";
import { consultaIntencion, leerIntencionGuardada, progreso, siguientePaso, type IdPaso, type PrimerDia } from "@/altas/alta-publica";
import { enlaceInvitacion } from "@/altas/codigos";
import { qrSvg } from "@/altas/qr";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";

const ZONAS_HORARIAS = ["Europe/Madrid", "Atlantic/Canary", "Europe/Lisbon", "Europe/Paris", "Europe/London", "America/Mexico_City", "America/Bogota", "America/Argentina/Buenos_Aires", "America/Santiago", "America/Lima", "UTC"];

const TITULOS: Record<IdPaso, string> = {
  segundo_factor: "Proteger tu cuenta con un segundo factor",
  sede: "Crear tu primera sede",
  personas: "Añadir a tu primera persona",
  invitar: "Invitarla con un código",
  fichar: "Hacer un fichaje de prueba",
};

interface Entrega { nombre: string; codigo: string; enlace: string; caduca: string }

export default function PrimerosPasos() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, trabajadores, recargar } = useDatosConsola();
  const router = useRouter();
  const [guia, setGuia] = useState<PrimerDia | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [entregas, setEntregas] = useState<Entrega[]>([]);
  const [nombreSede, setNombreSede] = useState(perfil.tenant.nombre);
  const [zona, setZona] = useState("Europe/Madrid");
  const [nombrePersona, setNombrePersona] = useState("");
  const intencion = useMemo(() => leerIntencionGuardada(), []);

  const cargar = useCallback(async () => {
    try {
      setGuia(await llamar<PrimerDia>(cliente, "primeros_pasos"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      await accion();
      await recargar();
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const crearSede = (e: FormEvent) => { e.preventDefault(); void hacer(async () => { await llamar(cliente, "crear_sede", { p_nombre: nombreSede, p_zona_horaria: zona }); }); };
  const crearPersona = (e: FormEvent) => {
    e.preventDefault();
    const sede = sedes[0]?.id;
    if (!sede) return;
    void hacer(async () => { await llamar(cliente, "crear_trabajador", { p_nombre: nombrePersona, p_sede: sede }); setNombrePersona(""); });
  };
  const invitar = (id: string, nombre: string) => void hacer(async () => {
    const r = await crearInvitaciones(cliente, [id], 14, "operario");
    const i = r.invitaciones[0];
    if (!i?.codigo) { setError("No se pudo crear la invitación: la persona ya tiene cuenta o está de baja."); return; }
    setEntregas((x) => [{ nombre, codigo: i.codigo!, enlace: enlaceInvitacion(window.location.origin, i.codigo!), caduca: i.caduca_en ?? "" }, ...x.filter((y) => y.codigo !== i.codigo)]);
  });
  const copiar = async (texto: string) => {
    try { await navigator.clipboard.writeText(texto); setAviso("Copiado."); } catch { setAviso("No se pudo copiar: selecciona el texto y cópialo a mano."); }
  };
  const cerrar = () => void hacer(async () => { await llamar(cliente, "primeros_pasos_cerrar"); router.push("/consola/planificacion"); });

  if (!guia) return error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>;
  const paso = (id: IdPaso) => guia.pasos.find((p) => p.id === id)!;
  const { hechos, total } = progreso(guia);
  const siguiente = siguientePaso(guia);
  const sinCuenta = trabajadores.filter((t) => t.estado !== "baja" && !t.con_cuenta);
  const planDePago = guia.plan !== "gratis";

  return (
    <>
      <section className="tarjeta pila" aria-labelledby="t-resumen">
        <h2 id="t-resumen">{guia.empresa}</h2>
        <div className="fila">
          <div role="progressbar" aria-label="Progreso de la guía" aria-valuenow={hechos} aria-valuemin={0} aria-valuemax={total}
            style={{ flex: 1, height: 8, borderRadius: 4, background: "var(--linea)", overflow: "hidden" }}>
            <div style={{ width: `${(hechos / total) * 100}%`, height: "100%", background: "var(--acento)" }} />
          </div>
          <span className="negrita" data-testid="progreso">{hechos} de {total}</span>
        </div>
        <p className="suave">
          {siguiente ? `Siguiente: ${TITULOS[siguiente.id].toLowerCase()}.` : "Has hecho todo lo de tu primer día."}{" "}
          Empiezas en el plan {planDePago ? guia.plan : "Gratis (hasta 5 personas y 1 centro, sin tarjeta)"}.
        </p>
        {intencion && !planDePago ? (
          <Aviso tipo="info">Elegiste el plan <strong>{intencion.plan}</strong> al darte de alta. <Link href={`/facturacion?${consultaIntencion(intencion)}`} data-testid="contratar-elegido">Contratarlo ahora</Link> o hacerlo más tarde desde Facturación.</Aviso>
        ) : null}
      </section>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="info" rol="status">{aviso}</Aviso> : null}

      <ol className="pila" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        <Tarjeta id="segundo_factor" hecho={paso("segundo_factor").hecho}>
          <p className="suave">{paso("segundo_factor").hecho ? "Tu cuenta de administrador ya pide segundo factor al entrar." : "Para administrar la empresa tu cuenta necesita un segundo factor. Vuelve a entrar para configurarlo."}</p>
        </Tarjeta>

        <Tarjeta id="sede" hecho={paso("sede").hecho}>
          {paso("sede").hecho ? <p className="suave">Sede: {sedes[0]?.nombre ?? "creada"}. Con el plan Gratis cabe un centro; en los planes de pago, todos los que necesites.</p> : (
            <form className="pila" onSubmit={crearSede}>
              <p className="suave">La sede es el lugar donde se ficha: una oficina, una obra, un edificio de clientes.</p>
              <div className="campo"><label htmlFor="pp-sede">Nombre de la sede</label><input id="pp-sede" required maxLength={80} value={nombreSede} onChange={(e) => setNombreSede(e.target.value)} /></div>
              <div className="campo"><label htmlFor="pp-zona">Zona horaria</label>
                <select id="pp-zona" value={zona} onChange={(e) => setZona(e.target.value)}>{ZONAS_HORARIAS.map((z) => <option key={z} value={z}>{z}</option>)}</select>
              </div>
              <button className="btn btn-primario" type="submit" disabled={ocupado}>Crear sede</button>
            </form>
          )}
        </Tarjeta>

        <Tarjeta id="personas" hecho={paso("personas").hecho} bloqueado={!paso("sede").hecho}>
          {paso("sede").hecho ? (
            <form className="pila" onSubmit={crearPersona}>
              <p className="suave">{paso("personas").hecho ? `${paso("personas").cantidad} persona(s) dadas de alta. Puedes añadir más.` : "Escribe el nombre de alguien de tu equipo. Se guarda cifrado."}</p>
              <div className="fila-envuelta">
                <label className="solo-lector" htmlFor="pp-persona">Nombre de la persona</label>
                <input id="pp-persona" required maxLength={120} placeholder="Nombre y apellidos" value={nombrePersona} onChange={(e) => setNombrePersona(e.target.value)} style={{ maxWidth: 320 }} />
                <button className="btn btn-primario" type="submit" disabled={ocupado}>Añadir persona</button>
              </div>
              <p className="pequeno suave">¿Muchas personas a la vez? <Link href="/consola/altas/importar">Importa un Excel o un CSV</Link>.</p>
            </form>
          ) : <p className="suave">Primero crea la sede.</p>}
        </Tarjeta>

        <Tarjeta id="invitar" hecho={paso("invitar").hecho} bloqueado={!paso("personas").hecho}>
          {paso("personas").hecho ? (
            <div className="pila">
              <p className="suave">Cada persona recibe un código de 12 caracteres, crea su acceso con él y fichará desde su móvil. No paga nada: el cobro es por trabajador activo de tu cuenta. Antes de su primer fichaje verá cómo se usan sus datos y podrá pedirte, desde la app, el acceso o la corrección de sus datos; esas solicitudes te llegan en Privacidad y derechos.</p>
              {sinCuenta.length === 0 ? <p className="suave">Todas las personas ya tienen cuenta o invitación vigente.</p> : (
                <ul className="pila-s" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {sinCuenta.map((t) => (
                    <li key={t.id} className="fila-envuelta">
                      <span className="negrita">{t.nombre ?? "Sin nombre"}</span>
                      <button className="btn btn-s btn-primario" type="button" disabled={ocupado} onClick={() => invitar(t.id, t.nombre ?? "Sin nombre")}>Crear invitación</button>
                    </li>
                  ))}
                </ul>
              )}
              {entregas.map((en) => (
                <div key={en.codigo} className="tarjeta pila-s" data-testid="entrega-invitacion">
                  <span className="negrita">{en.nombre}</span>
                  <span style={{ fontSize: 24, letterSpacing: 3 }} data-testid="codigo-invitacion">{en.codigo}</span>
                  <span className="pequeno suave">Caduca el {en.caduca.slice(0, 10)}. Se canjea una sola vez.</span>
                  <div className="fila-envuelta">
                    <button className="btn btn-s" type="button" onClick={() => void copiar(en.codigo)}>Copiar código</button>
                    <button className="btn btn-s" type="button" onClick={() => void copiar(en.enlace)}>Copiar enlace</button>
                  </div>
                  <div style={{ width: 140 }} dangerouslySetInnerHTML={{ __html: qrSvg(en.enlace, { titulo: `QR de la invitación de ${en.nombre}` }) }} />
                </div>
              ))}
            </div>
          ) : <p className="suave">Primero añade a una persona.</p>}
        </Tarjeta>

        <Tarjeta id="fichar" hecho={paso("fichar").hecho} bloqueado={!paso("invitar").hecho}>
          <div className="pila">
            <p className="suave">
              {paso("fichar").hecho ? "Ya hay un fichaje en el libro de tu empresa. Lo ves en Informes y en el panel en vivo." : "La persona invitada abre su enlace, crea su acceso y ficha desde su móvil. En cuanto llegue el primer fichaje, este paso se marca solo."}
            </p>
            {perfil.trabajadores.length > 0 ? <Link className="btn btn-s" href="/app/fichaje">Fichar yo ahora</Link> : null}
            <div><button className="btn btn-s" type="button" onClick={() => void cargar()}>Comprobar de nuevo</button></div>
          </div>
        </Tarjeta>
      </ol>

      <div className="fila-envuelta">
        <button className="btn btn-primario" type="button" disabled={ocupado} onClick={cerrar} data-testid="cerrar-guia">{hechos === total ? "Terminar la guía" : "Cerrar la guía e ir a la consola"}</button>
        <Link className="btn" href="/consola/planificacion">Seguir más tarde</Link>
        {!planDePago ? <Link className="btn" href={intencion ? `/facturacion?${consultaIntencion(intencion)}` : "/facturacion"}>Ver planes de pago</Link> : null}
      </div>
    </>
  );
}

function Tarjeta({ id, hecho, bloqueado, children }: { id: IdPaso; hecho: boolean; bloqueado?: boolean; children: ReactNode }) {
  return (
    <li className="tarjeta pila" data-testid={`paso-${id}`} data-hecho={hecho ? "si" : "no"} style={bloqueado ? { opacity: 0.7 } : undefined}>
      <div className="fila-envuelta">
        <span className={`insignia ${hecho ? "info" : "neutra"}`}>{hecho ? "Hecho" : bloqueado ? "Pendiente" : "Ahora"}</span>
        <h2 style={{ fontSize: 16, margin: 0 }}>{TITULOS[id]}</h2>
      </div>
      {children}
    </li>
  );
}
