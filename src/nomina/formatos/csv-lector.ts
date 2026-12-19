// Lector de CSV estricto (RFC 4180) con el separador que se le diga. Sirve para dos cosas: analizar un archivo de ejemplo que entrega
// una gestoría y, en las pruebas, leer de vuelta lo que escribe el exportador con un lector independiente del escritor. Si el archivo
// no cierra una comilla o hay texto detrás de unas comillas de cierre, falla en lugar de adivinar.
export function leerCsv(texto: string, separador: string): string[][] {
  if (separador.length !== 1) throw new Error("El separador debe ser un solo carácter");
  const t = texto.startsWith("\uFEFF") ? texto.slice(1) : texto;
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let entre = false;
  let tocado = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (entre) {
      if (c === '"') {
        if (t[i + 1] === '"') { campo += '"'; i++; } else {
          entre = false;
          const sig = t[i + 1];
          if (sig !== undefined && sig !== separador && sig !== "\r" && sig !== "\n") throw new Error(`Texto después de unas comillas de cierre (posición ${i + 1})`);
        }
      } else campo += c;
      continue;
    }
    if (c === '"' && campo === "") { entre = true; tocado = true; continue; }
    if (c === separador) { fila.push(campo); campo = ""; tocado = true; continue; }
    if (c === "\r" || c === "\n") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = []; campo = ""; tocado = false;
      continue;
    }
    campo += c; tocado = true;
  }
  if (entre) throw new Error("Comillas sin cerrar al final del archivo");
  if (tocado || campo !== "" || fila.length > 0) { fila.push(campo); filas.push(fila); }
  return filas;
}
