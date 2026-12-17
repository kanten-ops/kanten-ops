import entidad from "../datos/entidad.json" with { type: "json" };
import { CONTACTO, leerContacto } from "./modo";

export type Entidad = typeof entidad;
export const datosEntidad: Entidad = entidad;

/** Titular que se muestra en el pie y en los textos legales. */
export const titular = entidad.razonSocial || entidad.nombreComercial;

/** Correo de contacto del sitio: el de la compilación (KANTEN_CONTACTO) y, si falta, el de entidad.json. */
export const correoContacto: string | null = CONTACTO ?? leerContacto(entidad.correoContacto);
