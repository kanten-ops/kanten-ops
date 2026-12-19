// Lógica pura de las animaciones en bucle del sitio. No toca el DOM: la usa el componente Animaciones y la
// prueban los tests de Node con un temporizador simulado. No guarda nada en el navegador y no usa librerías.
//
// Estados globales de las animaciones:
//   marcha  las animaciones corren (valor por defecto);
//   pausa   la persona las ha pausado con el botón: quedan congeladas donde estaban;
//   quieta  la persona prefiere menos movimiento (prefers-reduced-motion): no se arma ninguna animación y se
//           ve el estado final de cada una hasta que pulse «Reanudar animaciones».

export type EstadoAnimacion = "marcha" | "pausa" | "quieta";

/** Estado con el que arranca el sitio. Con movimiento reducido no hay avance automático. */
export const estadoInicial = (movimientoReducido: boolean): EstadoAnimacion => (movimientoReducido ? "quieta" : "marcha");

/** Lo que hace el botón: de «marcha» a «pausa», y de «pausa» o «quieta» a «marcha». */
export const alternar = (e: EstadoAnimacion): EstadoAnimacion => (e === "marcha" ? "pausa" : "marcha");

/** Con «quieta» las animaciones ni siquiera existen: el CSS solo las declara si están armadas. */
export const armadas = (e: EstadoAnimacion): boolean => e !== "quieta";

/** Una demostración solo consume tiempo de ejecución cuando corre, está en pantalla y la pestaña es visible. */
export const debeCorrer = (e: EstadoAnimacion, enPantalla: boolean, pestanaVisible: boolean): boolean => e === "marcha" && enPantalla && pestanaVisible;

/** Texto del botón según el estado. */
export const etiquetaBoton = (e: EstadoAnimacion, textos: { pausar: string; reanudar: string }): string => (e === "marcha" ? textos.pausar : textos.reanudar);

export type Etapa = { ms: number; accion: () => void };
export type Temporizador = {
  poner: (fn: () => void, ms: number) => unknown;
  quitar: (id: unknown) => void;
  ahora: () => number;
};

/**
 * Reloj de un bucle. Repite sin fin una lista de etapas: espera `ms` de la etapa, ejecuta su acción y pasa a la
 * siguiente; tras la última vuelve a la primera y vuelve a leer la lista (así un cambio de duración vale desde el
 * ciclo siguiente). Al pausar cancela su temporizador y recuerda cuánto faltaba, de modo que en pausa no hay ningún
 * temporizador vivo y no se gasta nada; al reanudar espera solo lo que faltaba.
 */
export function crearReloj(leerEtapas: () => Etapa[], t: Temporizador) {
  let etapas: Etapa[] = [];
  let k = 0;
  let id: unknown;
  let hayId = false;
  let desde = 0;
  let restante = 0;
  let activo = false;
  let iniciado = false;

  const programar = (ms: number) => {
    restante = ms;
    desde = t.ahora();
    hayId = true;
    id = t.poner(disparar, ms);
  };
  function disparar() {
    hayId = false;
    const etapa = etapas[k]!;
    k += 1;
    if (k >= etapas.length) {
      k = 0;
      etapas = leerEtapas();
    }
    etapa.accion();
    if (activo) programar(etapas[k]!.ms);
  }
  return {
    iniciar() {
      if (hayId) t.quitar(id);
      hayId = false;
      etapas = leerEtapas();
      k = 0;
      iniciado = true;
      activo = true;
      programar(etapas[0]!.ms);
    },
    pausar() {
      if (!activo) return;
      activo = false;
      if (hayId) {
        t.quitar(id);
        hayId = false;
        restante = Math.max(0, restante - (t.ahora() - desde));
      }
    },
    reanudar() {
      if (activo) return;
      if (!iniciado) {
        this.iniciar();
        return;
      }
      activo = true;
      programar(restante);
    },
    detener() {
      activo = false;
      iniciado = false;
      if (hayId) t.quitar(id);
      hayId = false;
    },
    get activo() {
      return activo;
    },
    get pendiente() {
      return hayId;
    },
  };
}

/** Milisegundos del ciclo de una demostración: el atributo data-ciclo-ms, con un valor por defecto y un mínimo. */
export function duracionCiclo(valor: string | undefined | null, porDefecto = 10000, minimo = 600): number {
  const n = Number(valor);
  return Number.isFinite(n) && n >= minimo ? n : porDefecto;
}

/** Cuánto antes del final del ciclo empieza el desvanecido de salida. */
export const FUNDIDO_MS = 450;

/** Etapas de un ciclo: se mantiene la escena, se desvanece y se reinicia. */
export function etapasCiclo(cicloMs: number, desvanecer: () => void, reiniciar: () => void): Etapa[] {
  const total = Math.max(cicloMs, FUNDIDO_MS + 200);
  return [
    { ms: total - FUNDIDO_MS, accion: desvanecer },
    { ms: FUNDIDO_MS, accion: reiniciar },
  ];
}
