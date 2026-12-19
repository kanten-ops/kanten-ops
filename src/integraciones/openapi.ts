// Lectura del documento OpenAPI de la API de lectura (docs/integraciones/openapi.yaml) y validación de respuestas contra sus esquemas.
// Solo para pruebas y recorridos en Node: la aplicación no lo importa.
import Ajv2020 from "ajv/dist/2020.js";
import { load } from "js-yaml";
import { readFileSync } from "node:fs";

export interface DocumentoOpenApi {
  openapi: string;
  info: { title: string; version: string; description: string };
  paths: Record<string, { get: { operationId: string; description?: string; summary: string; parameters?: Parametro[]; responses: Record<string, unknown> } }>;
  webhooks: Record<string, { post: { summary: string; requestBody: unknown; responses: Record<string, unknown> } }>;
  components: { schemas: Record<string, unknown>; parameters: Record<string, Parametro>; responses: Record<string, unknown>; headers: Record<string, unknown>; requestBodies: Record<string, unknown>; securitySchemes: Record<string, unknown> };
  security: Record<string, unknown>[];
}
export interface Parametro { $ref?: string; name?: string; in?: string; required?: boolean; schema?: unknown }

export function leerOpenApi(): DocumentoOpenApi {
  return load(readFileSync(new URL("../../docs/integraciones/openapi.yaml", import.meta.url), "utf8")) as DocumentoOpenApi;
}

/** Validador de un esquema de components.schemas (con sus $ref resueltos dentro del documento). */
export function validadorDe(doc: DocumentoOpenApi, nombre: string): (v: unknown) => string | null {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  // Ajv no trae los formatos de cadena (ajv-formats no es dependencia): se comprueban aquí los tres que usa el documento.
  ajv.addFormat("uuid", /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  ajv.addFormat("date", /^\d{4}-\d{2}-\d{2}$/);
  ajv.addFormat("date-time", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  ajv.addSchema({ $id: "doc", components: doc.components });
  const v = ajv.compile({ $ref: `doc#/components/schemas/${nombre}` });
  return (valor) => (v(valor) ? null : ajv.errorsText(v.errors, { separator: "; " }));
}

/** Nombre y ubicación de los parámetros de una operación, con los $ref de components.parameters resueltos. */
export function parametrosDe(doc: DocumentoOpenApi, ruta: string): { name: string; in: string; required: boolean }[] {
  return (doc.paths[ruta]?.get.parameters ?? []).map((p) => {
    const r = p.$ref ? doc.components.parameters[p.$ref.split("/").pop()!]! : p;
    return { name: r.name!, in: r.in!, required: r.required === true };
  });
}
