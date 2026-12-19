import entidad from "../datos/entidad.json" with { type: "json" };
import { pendiente } from "./legal";

export type Entidad = typeof entidad;
export const datosEntidad: Entidad = entidad;

/** Titular que se muestra en el pie y en los textos legales: la razón social si está completa y, si no, el nombre comercial. */
export const titular = pendiente(entidad.razonSocial) ? entidad.nombreComercial : entidad.razonSocial;
