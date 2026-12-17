// Asignación de columnas del archivo a los campos del trabajador, con propuesta automática por el
// nombre de la cabecera (en castellano e inglés, con o sin acentos).
import { clave } from "./normalizar.ts";

export type Campo = "nombre" | "apellido" | "nombre_completo" | "correo" | "correo2" | "telefono" | "puesto" | "equipo" | "sede";

export interface InfoCampo {
  campo: Campo;
  etiqueta: string;
  ayuda: string;
  /** Puede asignarse a varias columnas (los teléfonos: «Teléfono 1», «Teléfono 2»…). */
  multiple: boolean;
}

export const CAMPOS: readonly InfoCampo[] = [
  { campo: "nombre", etiqueta: "Nombre", ayuda: "Nombre de pila.", multiple: false },
  { campo: "apellido", etiqueta: "Apellido", ayuda: "Apellidos.", multiple: false },
  { campo: "nombre_completo", etiqueta: "Nombre completo", ayuda: "Si el archivo trae nombre y apellidos juntos.", multiple: false },
  { campo: "correo", etiqueta: "Correo", ayuda: "Correo principal. Sirve para detectar duplicados.", multiple: false },
  { campo: "correo2", etiqueta: "Correo secundario", ayuda: "Segundo correo, opcional.", multiple: false },
  { campo: "telefono", etiqueta: "Teléfono", ayuda: "Puedes asignar varias columnas de teléfono.", multiple: true },
  { campo: "puesto", etiqueta: "Puesto", ayuda: "Cargo o función.", multiple: false },
  { campo: "equipo", etiqueta: "Equipo", ayuda: "Uno o varios equipos separados por «;».", multiple: false },
  { campo: "sede", etiqueta: "Sede", ayuda: "Nombre de la sede donde trabaja.", multiple: false },
];

export type Mapeo = (Campo | null)[];

const SINONIMOS: [Campo, RegExp][] = [
  ["correo2", /^(e ?mail|correo|mail|correo electronico|email) (2|secundario|alternativo|adicional|personal)$/],
  ["correo", /^(e ?mail|correo|mail|correo electronico|direccion de correo|email|correo principal|email principal)( 1| principal)?$/],
  ["telefono", /^(telefono|tel|movil|celular|phone|mobile|telefono movil|numero de telefono|whatsapp)( \d)?$/],
  ["nombre_completo", /^(nombre completo|full name|nombre y apellidos?|apellidos? y nombre|empleado|trabajador|persona|name|nombre y apellido)$/],
  ["nombre", /^(nombre|nombres|first name|firstname|nombre de pila|primer nombre|given name)$/],
  ["apellido", /^(apellido|apellidos|last name|lastname|surname|family name)$/],
  ["puesto", /^(puesto|cargo|posicion|job title|funcion|categoria|puesto de trabajo|ocupacion)$/],
  ["equipo", /^(equipo|team|grupo|cuadrilla|departamento|seccion)$/],
  ["sede", /^(sede|centro|centro de trabajo|ubicacion|delegacion|oficina|sucursal|site|location|lugar de trabajo)$/],
];

/** Propone un campo por columna. Una columna que no se reconoce queda sin asignar. */
export function proponerMapeo(cabeceras: readonly string[]): Mapeo {
  const mapeo: Mapeo = cabeceras.map((cab) => {
    const k = clave(cab);
    for (const [campo, re] of SINONIMOS) if (re.test(k)) return campo;
    return null;
  });
  // Un campo de una sola columna no se repite: la primera gana.
  const vistos = new Set<Campo>();
  for (let i = 0; i < mapeo.length; i++) {
    const c = mapeo[i];
    if (!c) continue;
    const info = CAMPOS.find((x) => x.campo === c)!;
    if (!info.multiple && vistos.has(c)) mapeo[i] = null;
    vistos.add(c);
  }
  // Nombre completo y nombre/apellido a la vez: se queda con la pareja más precisa.
  if (mapeo.includes("nombre_completo") && mapeo.includes("nombre")) {
    const i = mapeo.indexOf("nombre_completo");
    mapeo[i] = null;
  }
  return mapeo;
}

/** Problemas del mapeo que impiden importar. */
export function problemasDeMapeo(mapeo: Mapeo, nombreDesdeCorreo = false): string[] {
  const p: string[] = [];
  if (!mapeo.includes("nombre") && !mapeo.includes("nombre_completo") && !(nombreDesdeCorreo && mapeo.includes("correo"))) {
    p.push("Asigna una columna de nombre (o de nombre completo), o activa «deducir el nombre del correo».");
  }
  for (const info of CAMPOS) {
    if (!info.multiple && mapeo.filter((c) => c === info.campo).length > 1) p.push(`«${info.etiqueta}» está asignado a más de una columna.`);
  }
  if (mapeo.includes("nombre_completo") && (mapeo.includes("nombre") || mapeo.includes("apellido"))) {
    p.push("Usa o «Nombre completo» o «Nombre» y «Apellido», no las dos formas a la vez.");
  }
  return p;
}
