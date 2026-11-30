"use client";

// Maqueta interactiva del fichaje de un toque. Todo es ficticio y local: no hay red real,
// no se guarda nada en el dispositivo y el estado se pierde al recargar la página.
import { useEffect, useState } from "react";
import { Icono } from "./Iconos";

type Fichaje = { tipo: "entrada" | "salida"; hora: string; codigo: string; enviadoA: string | null };

export type TextosMaqueta = {
  rotulo: string;
  saludo: string;
  sede: string;
  conRed: string;
  sinRed: string;
  fuera: string;
  dentro: string;
  ficharEntrada: string;
  ficharSalida: string;
  posicion: string;
  sinFichajes: string;
  recibo: string;
  guardado: string;
  enviado: string;
  pendiente: string;
  simularSinRed: string;
  reiniciar: string;
  entrada: string;
  salida: string;
  anuncioEntrada: string;
  anuncioSalida: string;
};

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function codigoCorto() {
  const v = new Uint32Array(6);
  crypto.getRandomValues(v);
  const c = Array.from(v, (n) => ALFABETO[n % ALFABETO.length]).join("");
  return `${c.slice(0, 2)}-${c.slice(2)}`;
}
const horaMinuto = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const dosCifras = (n: number) => String(n).padStart(2, "0");
function duracion(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${dosCifras(Math.floor(s / 3600))}:${dosCifras(Math.floor((s % 3600) / 60))}:${dosCifras(s % 60)}`;
}

export default function MaquetaFichaje({ t }: { t: TextosMaqueta }) {
  const [inicio, setInicio] = useState<number | null>(null);
  const [ahora, setAhora] = useState<number>(0);
  const [sinRed, setSinRed] = useState(false);
  const [fichajes, setFichajes] = useState<Fichaje[]>([]);
  const [anuncio, setAnuncio] = useState("");
  const [reloj, setReloj] = useState("--:--");

  // Reloj de la barra del teléfono y temporizador del turno.
  useEffect(() => {
    const tic = () => {
      const d = new Date();
      setAhora(d.getTime());
      setReloj(horaMinuto(d));
    };
    tic();
    const id = window.setInterval(tic, 1000);
    return () => window.clearInterval(id);
  }, []);

  const dentro = inicio !== null;

  function fichar() {
    const d = new Date();
    const hora = horaMinuto(d);
    const nuevo: Fichaje = { tipo: dentro ? "salida" : "entrada", hora, codigo: codigoCorto(), enviadoA: sinRed ? null : hora };
    setFichajes((f) => [nuevo, ...f].slice(0, 3));
    setInicio(dentro ? null : d.getTime());
    const base = dentro ? t.anuncioSalida : t.anuncioEntrada;
    setAnuncio(`${base} ${hora}. ${sinRed ? t.guardado : `${t.enviado} ${hora}`}. ${nuevo.codigo}`);
  }

  function conmutarRed() {
    const vuelve = sinRed;
    setSinRed(!sinRed);
    if (vuelve) {
      // Al volver la red, los fichajes pendientes se envían y el recibo muestra la hora de envío.
      const hora = horaMinuto(new Date());
      setFichajes((f) => f.map((x) => (x.enviadoA ? x : { ...x, enviadoA: hora })));
      setAnuncio(`${t.conRed}. ${t.enviado} ${hora}`);
    } else {
      setAnuncio(t.sinRed);
    }
  }

  function reiniciar() {
    setInicio(null);
    setFichajes([]);
    setSinRed(false);
    setAnuncio("");
  }

  const ultimo = fichajes[0];

  return (
    <div className="maqueta-zona">
      <span className="rotulo-maqueta">
        <Icono nombre="info" width={14} height={14} />
        {t.rotulo}
      </span>
      <div className="telefono" role="group" aria-label={t.rotulo}>
        <div className="telefono-pantalla">
          <div className="telefono-isla" aria-hidden="true" />
          <div className="app-barra" aria-hidden="true">
            <span>{reloj}</span>
            <span>
              <Icono nombre={sinRed ? "sinRed" : "red"} width={15} height={15} />
            </span>
          </div>
          <div className="app-cabecera">
            <p className="saludo">{t.saludo}</p>
            <p className="sede">{t.sede}</p>
            <span className={`chip-red ${sinRed ? "sin" : "con"}`}>{sinRed ? t.sinRed : t.conRed}</span>
          </div>
          <div className="app-cuerpo">
            <p className="app-estado">{dentro ? t.dentro : t.fuera}</p>
            <p className="app-tiempo" aria-hidden="true">
              {dentro && inicio !== null ? duracion(ahora - inicio) : "00:00:00"}
            </p>
            <button type="button" className={`boton-fichar${dentro ? " salida" : ""}`} onClick={fichar}>
              <Icono nombre={dentro ? "salida" : "entrada"} />
              {dentro ? t.ficharSalida : t.ficharEntrada}
            </button>
            <p className="app-nota">
              <Icono nombre="ubicacion" />
              {t.posicion}
            </p>
          </div>
          <div className="recibo">
            {ultimo ? (
              <>
                <div className="recibo-titulo">
                  <span>
                    {t.recibo} · {ultimo.tipo === "entrada" ? t.entrada : t.salida} {ultimo.hora}
                  </span>
                  <span className="recibo-codigo">{ultimo.codigo}</span>
                </div>
                <p>
                  {t.guardado}
                  {", "}
                  {ultimo.enviadoA ? (
                    <span className="enviado">
                      {t.enviado} {ultimo.enviadoA}
                    </span>
                  ) : (
                    <span className="pendiente">{t.pendiente}</span>
                  )}
                </p>
              </>
            ) : (
              <p>{t.sinFichajes}</p>
            )}
          </div>
        </div>
      </div>
      <div className="controles-maqueta">
        <button type="button" role="switch" aria-checked={sinRed} className="interruptor" onClick={conmutarRed}>
          <span className="pista" aria-hidden="true" />
          {t.simularSinRed}
        </button>
        <button type="button" className="boton-texto" onClick={reiniciar}>
          {t.reiniciar}
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}
