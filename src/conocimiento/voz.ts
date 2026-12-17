// Lectura en voz alta con la API de voz del navegador (SpeechSynthesis). Decisión del propietario
// (CLAUDE.md, sección 11): la voz se usa para leer descripciones, pasos y valores. No se clona ninguna
// voz, no se identifica a nadie por la voz y no se envía ningún texto fuera del dispositivo: la
// síntesis la hace el navegador o el sistema del teléfono.
import type { Procedimiento } from "./tipos.ts";

const ROTULO_NIVEL = { critico: "Aviso crítico", atencion: "Atención", info: "Nota" } as const;

/** Trozos de texto a leer, uno por paso, para poder pausar y saltar entre ellos. */
export function trozosParaLeer(p: Procedimiento): string[] {
  const t: string[] = [p.titulo + "."];
  for (const a of p.avisos) t.push(`${ROTULO_NIVEL[a.nivel]}: ${a.texto}`);
  if (p.materiales.length) t.push(`Necesitas: ${p.materiales.join(", ")}.`);
  p.pasos.forEach((paso, i) => t.push(`Paso ${i + 1}. ${paso}`));
  return t.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** Parte un texto largo en frases de como máximo `max` caracteres: algunos motores se cortan con textos largos. */
export function partirTexto(texto: string, max = 220): string[] {
  const frases = texto.match(/[^.!?;:]+[.!?;:]?\s*/g) ?? [texto];
  const salida: string[] = [];
  let acc = "";
  for (const f of frases) {
    if ((acc + f).length > max && acc) { salida.push(acc.trim()); acc = ""; }
    if (f.length > max) {
      for (let i = 0; i < f.length; i += max) salida.push(f.slice(i, i + max).trim());
    } else acc += f;
  }
  if (acc.trim()) salida.push(acc.trim());
  return salida.filter(Boolean);
}

export interface MotorVoz {
  speak(u: { text: string; lang: string; rate: number; onend: () => void; onerror: () => void }): void;
  cancel(): void;
  pause(): void;
  resume(): void;
}

/** Motor real del navegador. Devuelve null si no existe la API (por ejemplo, en un servidor o un navegador antiguo). */
export function motorDelNavegador(): MotorVoz | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return null;
  const s = window.speechSynthesis;
  return {
    speak(u) {
      const x = new SpeechSynthesisUtterance(u.text);
      x.lang = u.lang;
      x.rate = u.rate;
      x.onend = u.onend;
      x.onerror = u.onerror;
      s.speak(x);
    },
    cancel: () => s.cancel(),
    pause: () => s.pause(),
    resume: () => s.resume(),
  };
}

export type EstadoLectura = "parada" | "leyendo" | "pausada";

/** Lector por trozos con pausa, reanudación y salto. El estado se notifica con `alCambiar`. */
export class LectorVoz {
  private i = 0;
  private estado: EstadoLectura = "parada";
  private cola: string[] = [];
  private ficha = 0;
  private readonly motor: MotorVoz;
  private readonly alCambiar: (estado: EstadoLectura, indice: number) => void;
  private readonly idioma: string;
  private readonly velocidad: number;

  constructor(motor: MotorVoz, alCambiar: (estado: EstadoLectura, indice: number) => void, idioma = "es-ES", velocidad = 0.95) {
    this.motor = motor;
    this.alCambiar = alCambiar;
    this.idioma = idioma;
    this.velocidad = velocidad;
  }

  leer(trozos: string[], desde = 0): void {
    this.motor.cancel();
    this.cola = trozos.flatMap((t) => partirTexto(t));
    this.i = Math.max(0, desde);
    this.ficha++;
    this.cambiar("leyendo");
    this.siguiente(this.ficha);
  }

  private siguiente(ficha: number): void {
    if (ficha !== this.ficha) return;
    const texto = this.cola[this.i];
    if (texto === undefined) { this.cambiar("parada"); return; }
    this.motor.speak({
      text: texto, lang: this.idioma, rate: this.velocidad,
      onend: () => { if (ficha === this.ficha && this.estado === "leyendo") { this.i++; this.siguiente(ficha); } },
      onerror: () => { if (ficha === this.ficha) this.cambiar("parada"); },
    });
  }

  pausar(): void { if (this.estado === "leyendo") { this.motor.pause(); this.cambiar("pausada"); } }
  reanudar(): void { if (this.estado === "pausada") { this.motor.resume(); this.cambiar("leyendo"); } }
  parar(): void { this.ficha++; this.motor.cancel(); this.cambiar("parada"); }
  private cambiar(e: EstadoLectura): void { this.estado = e; this.alCambiar(e, this.i); }
}
