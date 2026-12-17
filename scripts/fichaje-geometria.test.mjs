// Contrasta la geometría de la base (fich.en_anillo, fich.dist_m, fich.dist_borde_m) con Turf.js
// (booleanPointInPolygon, distance, pointToLineDistance) sobre puntos aleatorios. Necesita una base con la
// migración 20261221 (por defecto fich_app en localhost:55432, que crea scripts/e2e-fichaje/preparar.sh);
// si no está, la prueba se omite.
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import distance from "@turf/distance";
import pointToLineDistance from "@turf/point-to-line-distance";
import { lineString, point, polygon } from "@turf/helpers";

const DB = process.env.FICH_GEO_DB ?? "fich_app";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const consulta = (q) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", DB, "-c", q], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
let disponible = true;
try { consulta("select fich.dist_m(0,0,0,0)"); } catch { disponible = false; }

const ANILLO = [[-3.7040, 40.4165], [-3.7020, 40.4168], [-3.7022, 40.4180], [-3.7045, 40.4176], [-3.7040, 40.4165]];

test("la geometría de la base coincide con Turf", { skip: !disponible && "no hay base con la migración 20261221" }, () => {
  let semilla = 12345;
  const alea = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
  const puntos = Array.from({ length: 150 }, () => [-3.7060 + alea() * 0.0060, 40.4155 + alea() * 0.0035]);
  const json = JSON.stringify(ANILLO);
  const filas = consulta(`select p ->> 0, p ->> 1, fich.en_anillo((p ->> 1)::float8, (p ->> 0)::float8, '${json}'::jsonb), fich.dist_borde_m((p ->> 1)::float8, (p ->> 0)::float8, '${json}'::jsonb), fich.dist_m(40.4165, -3.7040, (p ->> 1)::float8, (p ->> 0)::float8) from jsonb_array_elements('${JSON.stringify(puntos)}'::jsonb) p`).split("\n").map((l) => l.split("|"));
  const poli = polygon([ANILLO]);
  let dentro = 0;
  for (const [lon, lat, enBase, dBorde, dBase] of filas) {
    const p = point([Number(lon), Number(lat)]);
    const esperado = booleanPointInPolygon(p, poli);
    assert.equal(enBase === "t", esperado, `dentro/fuera en ${lon},${lat}`);
    if (esperado) dentro++;
    assert.ok(Math.abs(Number(dBorde) - pointToLineDistance(p, lineString(ANILLO), { units: "meters" })) < 0.5, `distancia al borde en ${lon},${lat}`);
    assert.ok(Math.abs(Number(dBase) - distance(point([-3.7040, 40.4165]), p, { units: "meters" })) < 0.001, "distancia entre puntos");
  }
  assert.ok(dentro > 20 && dentro < 130, `la muestra tiene puntos dentro y fuera (${dentro} de 150)`);
});
