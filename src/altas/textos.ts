// Textos de la importación y de las invitaciones (castellano, sin jerga).
export const MOTIVOS: Record<string, string> = {
  falta_nombre: "Falta el nombre.",
  correo_no_valido: "El correo no tiene un formato válido.",
  correo2_no_valido: "El segundo correo no tiene un formato válido.",
  duplicada_en_archivo: "El correo ya aparece antes en el archivo.",
  duplicada_existente: "Ya existe un trabajador con ese correo en la empresa.",
  sede_no_existe: "La sede indicada no existe en la empresa.",
  sin_sede: "No se indicó sede: elige una sede por defecto o mapea la columna de sede.",
  fila_vacia: "La fila está vacía.",
  sin_destino: "Sin destino en el reparto: no se importa.",
};

export const AVISOS: Record<string, string> = {
  sin_contacto: "Sin correo ni teléfono válidos.",
  telefono_no_valido: "Algún teléfono no es válido y se ignoró.",
  telefono_repetido_en_archivo: "Un teléfono ya aparece en otra fila del archivo.",
  telefono_ya_registrado: "Un teléfono ya está registrado en otro trabajador.",
  mismo_nombre: "Ya hay un trabajador con el mismo nombre.",
  mismo_nombre_archivo: "El mismo nombre aparece en otra fila del archivo.",
  nombre_desde_correo: "El nombre se dedujo del correo.",
  sede_creada: "Se creó la sede.",
  equipos_sin_modulo: "Los equipos no se asignaron: la empresa no tiene el módulo de cuadrantes.",
  equipo_no_existe: "Algún equipo no existe y no se asignó.",
};

export const motivoTexto = (c: string) => MOTIVOS[c] ?? c;
export const avisoTexto = (c: string) => AVISOS[c] ?? c;

export const ERRORES_CODIGO: Record<string, string> = {
  codigo_desconocido: "Ese código no existe. Revísalo o pide uno nuevo a tu empresa.",
  usada: "Ese código ya se usó.",
  caducada: "Ese código ha caducado. Pide uno nuevo a tu empresa.",
  revocada: "Ese código se anuló. Pide uno nuevo a tu empresa.",
  cuenta_con_rol: "Esa cuenta ya pertenece a una empresa.",
  trabajador_no_disponible: "Tu ficha ya no está disponible. Habla con tu empresa.",
  cuenta_inexistente: "No se pudo crear la cuenta. Inténtalo de nuevo.",
  demasiados_intentos: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
  correo_no_valido: "Escribe un correo válido.",
  correo_en_uso: "Ese correo ya tiene una cuenta. Si es tuya, entra desde la pantalla de acceso o pide un código de recuperación.",
  clave_corta: "La contraseña necesita al menos 10 caracteres.",
  clave_igual_correo: "La contraseña no puede ser tu correo.",
  clave_comun: "Esa contraseña es demasiado fácil de adivinar. Elige otra.",
  sin_servicio: "El alta por código no está disponible ahora mismo. Inténtalo más tarde.",
};
