"use client";

// «Pruebas del móvil»: una pantalla para que el propietario compruebe cada capacidad nativa del teléfono, una por una,
// con datos ficticios y sin enviar nada a ningún servidor. Cada prueba dice con una frase si funcionó y, si falló, por qué.
// Solo se ve en la app (compilación del contenedor). Guía: docs/PROTOCOLO_PRUEBA_MOVILES.md.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Capacitor } from "@capacitor/core";
import EscanerQr from "@/componentes/fichaje/EscanerQr";
import { anularCapacidad, capacidadActiva, NOMBRES_CAPACIDAD, type Capacidad } from "@/plataforma/capacidades";
import { soporteAtestacion } from "@/plataforma/atestacion";
import { entrarEnKiosco, estadoKiosco, salirDelKiosco } from "@/plataforma/kiosco";
import { escucharPlacas } from "@/plataforma/nfc";
import { notificarLocal } from "@/plataforma/notificaciones";
import { crearAlmacenLocal, usaSqliteNativo } from "@/plataforma/seleccion";
import { posicionPuntual } from "@/plataforma/ubicacion";
import { guardarConexion, leerConexionGuardada, olvidarConexion } from "@/lib/conexion-local";
import { configuracionSupabase } from "@/lib/supabase";

const ETIQUETA: Record<Capacidad, string> = {
  almacenSqlite: "Base de datos cifrada (SQLite)",
  nfc: "Lectura de placas NFC",
  geolocalizacion: "Ubicación al fichar",
  notificacionesLocales: "Avisos en el teléfono",
  notificacionesPush: "Avisos desde el servidor (sin configurar)",
  atestacion: "Atestación del aparato (sin configurar)",
  kiosco: "Modo kiosco (solo Android)",
};

function Prueba({ id, titulo, texto, children }: { id: string; titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid var(--borde, #d6dde0)", borderRadius: 12, padding: 14, margin: "12px 0", background: "var(--superficie, #fff)" }} data-testid={`prueba-${id}`}>
      <h2 style={{ fontSize: 17, margin: "0 0 4px" }}>{titulo}</h2>
      <p className="suave pequeno" style={{ margin: "0 0 10px" }}>{texto}</p>
      {children}
    </section>
  );
}

const Resultado = ({ id, texto }: { id: string; texto: string }) =>
  texto ? <p role="status" data-testid={`resultado-${id}`} style={{ margin: "10px 0 0", fontWeight: 600 }}>{texto}</p> : null;

export default function PanelPruebasMovil() {
  const [res, setRes] = useState<Record<string, string>>({});
  const poner = (k: string, v: string) => setRes((r) => ({ ...r, [k]: v }));
  const [escaneando, setEscaneando] = useState(false);
  const [leyendoNfc, setLeyendoNfc] = useState(false);
  const pararNfc = useRef<(() => void) | null>(null);
  const [, refrescar] = useState(0);

  // La plataforma no cambia mientras la app está abierta; en el servidor (exportación) no se conoce.
  const plataforma = useSyncExternalStore(() => () => {}, () => Capacitor.getPlatform(), () => "");
  const nativa = plataforma ? { plataforma, nativa: Capacitor.isNativePlatform() } : null;

  useEffect(() => () => pararNfc.current?.(), []);

  const conf = configuracionSupabase();
  const [urlCon, setUrlCon] = useState(() => conf?.url ?? "");
  const [claveCon, setClaveCon] = useState(() => leerConexionGuardada().claveAnonima ?? "");
  function guardarCon() {
    const e = guardarConexion(urlCon, claveCon);
    poner("conexion", e ?? "Guardada en este teléfono. Cierra la app del todo y ábrela otra vez para usarla.");
  }
  function olvidarCon() {
    olvidarConexion();
    setClaveCon("");
    poner("conexion", "Olvidada. Se usará lo que traiga la compilación, si trae algo.");
  }

  async function probarAlmacen() {
    poner("almacen", "Probando…");
    try {
      const a = crearAlmacenLocal({ nombre: "kanten-prueba-movil" });
      const marca = `prueba-${Date.now()}`;
      await a.aplicar([{ tipo: "poner", coleccion: "prueba", id: "1", valor: { marca }, indice: "p" }]);
      const leido = await a.obtener<{ marca: string }>("prueba", "1");
      const n = await a.contar("prueba", "p");
      await a.borrar("prueba", "1");
      await a.cerrar();
      poner("almacen", leido?.marca === marca ? `Funciona: guardó y leyó un dato (${usaSqliteNativo() ? "base SQLite cifrada del teléfono" : "almacenamiento del navegador, sin cifrado de base"}). Registros contados: ${n}.` : "No funciona: lo leído no coincide con lo guardado.");
    } catch (e) {
      poner("almacen", `No funciona: ${(e as Error).message}`);
    }
  }

  async function probarUbicacion() {
    poner("ubicacion", "Pidiendo la posición… (el teléfono puede preguntarte si lo permites)");
    const p = await posicionPuntual(10_000, 0);
    poner("ubicacion", p ? `Funciona: precisión de unos ${p.precisionM} m, cerca de ${p.latitud.toFixed(3)}, ${p.longitud.toFixed(3)}. No se ha enviado a ningún sitio.` : "Sin posición: no diste el permiso, no hay señal o tardó demasiado. Con esto, el fichaje sigue siendo posible, marcado «sin posición».");
  }

  async function empezarNfc() {
    poner("nfc", "Acerca la parte de arriba del teléfono a una placa…");
    try {
      pararNfc.current = await escucharPlacas(
        (textos) => poner("nfc", `Leída: ${textos.map((t) => (t.length > 120 ? `${t.slice(0, 120)}…` : t)).join("  |  ")}`),
        (m) => poner("nfc", m),
      );
      setLeyendoNfc(true);
    } catch (e) {
      poner("nfc", (e as Error).message);
    }
  }
  function detenerNfc() {
    pararNfc.current?.();
    pararNfc.current = null;
    setLeyendoNfc(false);
  }

  async function probarAviso() {
    const r = await notificarLocal({ titulo: "Kanten Dev", cuerpo: "Prueba de aviso: si lo lees, las notificaciones locales funcionan.", enSegundos: 5 });
    poner("aviso", r === "programada" ? "Programado. Sal de la app o bloquea la pantalla: debería llegar en unos 5 segundos." : r === "sin_permiso" ? "No diste permiso para notificaciones. Se cambia en los ajustes del teléfono." : "No disponible aquí (solo funciona dentro de la app instalada).");
  }

  async function verKiosco() {
    const e = await estadoKiosco();
    poner("kiosco", !e.disponible ? "Apagado o no disponible: es solo de Android y hay que encender el interruptor «Modo kiosco» más abajo." : `Disponible. Modo kiosco ahora: ${e.activo ? "activo" : "no activo"}.`);
  }
  async function conKiosco(f: () => Promise<boolean>, ok: string) {
    try { poner("kiosco", (await f()) ? ok : "No disponible: enciende antes el interruptor «Modo kiosco» (solo Android)."); } catch (e) { poner("kiosco", `Falló: ${(e as Error).message}`); }
  }

  async function verAtestacion() {
    const s = await soporteAtestacion();
    poner("atestacion", !s.activa ? "Apagada (interruptor «Atestación del aparato»). Falta la función del servidor que la verifica." : s.soportada ? `Este aparato la admite (${s.formato}). No se ha enviado nada.` : "Este aparato no la admite.");
  }

  return (
    <div style={{ textAlign: "left" }} data-testid="panel-pruebas-movil">
      <p style={{ margin: "0 0 8px" }}><Link href="/" className="pequeno">Volver</Link></p>
      <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>Pruebas del móvil</h1>
      <p className="suave" style={{ margin: "0 0 8px" }}>
        Comprueba una por una las capacidades de la app. Todo es de prueba: no se envía nada a ningún servidor ni se guarda nada que no borres tú.
      </p>
      <p data-testid="plataforma" style={{ fontWeight: 600 }}>
        {nativa === null ? "…" : nativa.nativa ? `Estás dentro de la app (${nativa.plataforma === "ios" ? "iPhone" : "Android"}).` : "Estás en un navegador: lo nativo no se puede probar aquí."}
      </p>

      <Prueba id="conexion" titulo="Conexión con el servidor" texto={conf ? "Esta app ya tiene una dirección y una clave pública. Solo cámbialas si te lo piden." : "Falta la clave pública del servidor: sin ella no se puede entrar. Pégala aquí una vez (en Supabase: Project Settings, API, clave «anon» o «publishable»). Nunca pegues una clave secreta."}>
        <div className="campo">
          <label htmlFor="con-url">Dirección del servidor</label>
          <input id="con-url" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={urlCon} onChange={(e) => setUrlCon(e.target.value)} placeholder="https://xxxx.supabase.co" />
        </div>
        <div className="campo">
          <label htmlFor="con-clave">Clave pública</label>
          <input id="con-clave" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={claveCon} onChange={(e) => setClaveCon(e.target.value)} />
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button className="btn btn-primario" onClick={guardarCon}>Guardar</button>
          <button className="btn" onClick={olvidarCon}>Olvidar</button>
        </div>
        <Resultado id="conexion" texto={res.conexion ?? ""} />
      </Prueba>

      <Prueba id="almacen" titulo="Base de datos del teléfono" texto="Guarda y lee un dato de prueba. Es donde esperan los fichajes cuando no hay red.">
        <button className="btn" onClick={() => void probarAlmacen()}>Probar</button>
        <Resultado id="almacen" texto={res.almacen ?? ""} />
      </Prueba>

      <Prueba id="ubicacion" titulo="Ubicación" texto="Pide tu posición una sola vez, ahora. Kanten nunca te sigue por el mapa.">
        <button className="btn" onClick={() => void probarUbicacion()}>Probar ubicación</button>
        <Resultado id="ubicacion" texto={res.ubicacion ?? ""} />
      </Prueba>

      <Prueba id="nfc" titulo="Placa NFC" texto="Lee el mensaje de una placa. Acerca la parte de arriba del iPhone, o la zona de la cámara de la mayoría de los Android.">
        {leyendoNfc ? <button className="btn" onClick={detenerNfc}>Dejar de leer</button> : <button className="btn" onClick={() => void empezarNfc()}>Leer placa</button>}
        <Resultado id="nfc" texto={res.nfc ?? ""} />
      </Prueba>

      <Prueba id="qr" titulo="Código QR" texto="Abre la cámara y lee un código QR, por ejemplo uno que enseñes en otra pantalla.">
        {escaneando ? (
          <>
            <EscanerQr onLeido={(t) => { setEscaneando(false); poner("qr", `Leído: ${t.length > 120 ? `${t.slice(0, 120)}…` : t}`); }} onError={(m) => { setEscaneando(false); poner("qr", m); }} />
            <button className="btn btn-s" style={{ marginTop: 8 }} onClick={() => setEscaneando(false)}>Cancelar</button>
          </>
        ) : (
          <button className="btn" onClick={() => { poner("qr", ""); setEscaneando(true); }}>Escanear código</button>
        )}
        <Resultado id="qr" texto={res.qr ?? ""} />
      </Prueba>

      <Prueba id="aviso" titulo="Aviso en el teléfono" texto="Programa un aviso para dentro de 5 segundos. Sirve para recordar turnos y fichajes pendientes.">
        <button className="btn" onClick={() => void probarAviso()}>Avisarme en 5 segundos</button>
        <Resultado id="aviso" texto={res.aviso ?? ""} />
      </Prueba>

      <Prueba id="kiosco" titulo="Modo kiosco (Android)" texto="Pantalla completa y teclas bloqueadas para un terminal fijo. Es una barrera suave: no sustituye a la configuración de empresa del aparato.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn" onClick={() => void verKiosco()}>Ver estado</button>
          <button className="btn" onClick={() => void conKiosco(entrarEnKiosco, "Modo kiosco activado.")}>Activar</button>
          <button className="btn" onClick={() => void conKiosco(salirDelKiosco, "Modo kiosco desactivado.")}>Salir</button>
        </div>
        <Resultado id="kiosco" texto={res.kiosco ?? ""} />
      </Prueba>

      <Prueba id="atestacion" titulo="Atestación del aparato" texto="Solo comprueba si el teléfono la admite. No está conectada a ningún servidor todavía.">
        <button className="btn" onClick={() => void verAtestacion()}>Comprobar</button>
        <Resultado id="atestacion" texto={res.atestacion ?? ""} />
      </Prueba>

      <Prueba id="interruptores" titulo="Interruptores" texto="Cada capacidad se puede apagar o encender en este aparato. Tras cambiar uno, cierra la app del todo y ábrela de nuevo.">
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {NOMBRES_CAPACIDAD.map((n) => (
            <li key={n} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0" }}>
              <input id={`cap-${n}`} type="checkbox" checked={capacidadActiva(n)} onChange={(e) => { anularCapacidad(n, e.target.checked); refrescar((x) => x + 1); }} style={{ width: 22, height: 22 }} />
              <label htmlFor={`cap-${n}`}>{ETIQUETA[n]}</label>
            </li>
          ))}
        </ul>
      </Prueba>
    </div>
  );
}
