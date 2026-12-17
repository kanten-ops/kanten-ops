// Empareja los PDF de nóminas subidos en bloque con las personas por el código de empleado que lleva el nombre
// del archivo («E-100_2026-11.pdf», «nomina E100 noviembre.pdf»). Solo acepta un emparejamiento sin duda: si el
// nombre contiene el código de dos personas, o de ninguna, se deja para elegir a mano.
export interface PersonaConCodigo { worker_ref: string; codigo: string | null }

function tokens(s: string): string[] {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function contiene(archivo: string[], codigo: string[]): boolean {
  if (codigo.length === 0) return false;
  for (let i = 0; i + codigo.length <= archivo.length; i++) {
    if (codigo.every((t, k) => archivo[i + k] === t)) return true;
  }
  // Códigos escritos sin separadores («E100») frente a «E-100» y al revés.
  const pegado = codigo.join("");
  if (pegado.length < 2) return false;
  for (let i = 0; i < archivo.length; i++) {
    let junto = "";
    for (let j = i; j < Math.min(archivo.length, i + 4); j++) {
      junto += archivo[j];
      if (junto === pegado) return true;
      if (junto.length >= pegado.length) break;
    }
  }
  return false;
}

export type Emparejamiento = { worker_ref: string } | { ambiguo: string[] } | null;

export function emparejarArchivo(nombreArchivo: string, personas: PersonaConCodigo[]): Emparejamiento {
  const base = nombreArchivo.replace(/\.[A-Za-z0-9]+$/, "");
  const t = tokens(base);
  const acierta = personas.filter((p) => p.codigo && contiene(t, tokens(p.codigo)));
  if (acierta.length === 0) return null;
  // El código más largo gana a otro que esté contenido en él (E-1 frente a E-10).
  const max = Math.max(...acierta.map((p) => tokens(p.codigo!).join("").length));
  const mejores = acierta.filter((p) => tokens(p.codigo!).join("").length === max);
  if (mejores.length === 1) return { worker_ref: mejores[0]!.worker_ref };
  return { ambiguo: mejores.map((p) => p.worker_ref) };
}
