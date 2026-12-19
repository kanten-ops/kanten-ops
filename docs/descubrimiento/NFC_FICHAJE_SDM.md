# Descubrimiento del fichaje con placa y tarjeta NFC (NTAG 424 DNA con SDM)

Fecha: 2026-12-19. Cumple la regla «Descubrimiento antes de construir» (CLAUDE.md, sección 9) para el bloque que añade el fichaje con placa fija de la sede y con tarjeta personal. Marcas: **V** leído en la fuente o ejecutado en esta sesión, **R** fuente secundaria o recordado sin releer, **NV** sin verificar.

## 1. Qué había ya y se reutilizó sin cambios

El bloque no parte de cero. La subetapa 1.3 y el bloque de rondas ya dejaron construido lo más difícil, y esta entrega se apoya en ello en lugar de duplicarlo [V, leído en el repositorio].

| Pieza existente | Dónde | Papel en este bloque |
|---|---|---|
| Verificador SDM en Postgres | `dispositivos.verificar_sdm(tenant, sdm)` | Descifra el PICCData, comprueba el MAC y devuelve el resultado; bloquea la fila de la etiqueta con `for update`. Se usa tal cual. |
| Registro de etiquetas, época y contador | `dispositivos.placa`, `dispositivos.lectura_placa` | La tabla ya guarda estado, época de claves, contador máximo y un registro de lecturas de solo inserción. Se amplía con tipo, persona y revocación. |
| Provisión de claves con diversificación | `dispositivos.borde_provision_claves`, `borde_provision_confirmar`, `supabase/functions/_shared/provision.ts` | El esquema de claves y el alta física de la etiqueta. Se reutilizan. |
| Verificador en TypeScript y oráculo independiente | `supabase/functions/_shared/sdm.ts`, `scripts/sdm_oraculo.py`, `supabase/tests/vectors/sdm_v1.json` | Vectores publicados de NXP y de `sdm-backend`, y una implementación de AES-CMAC distinta, en Python. |
| Libro inmutable y cola cifrada | `ledger.ingerir`, `src/cola` | El evento de fichaje entra en la cadena SHA-256 y viaja por la cola sin red. |
| Política de métodos | `fich.politica`, módulos `metodos_fichaje` y `placas_nfc` | Los métodos `nfc_sdm` y `tarjeta_terminal` ya figuraban entre los permitidos. |

## 2. Licencias leídas y decisión

| Candidato | Licencia (leída del LICENSE) | Decisión |
|---|---|---|
| `nfc-developer/sdm-backend` | MIT [V] | Solo contraste: sus vectores de prueba se usan para comprobar el verificador, sin copiar su código. |
| NXP AN12196 y AN10922 (notas de aplicación) | Documentación técnica [V en `FUENTES_NXP.md`] | Construir: el verificador y la diversificación son implementación propia a partir de la especificación. El vector `sun1` de AN12196 (UID 04de5f1eacc040, contador 61, PICCData `ef963ff7…`, MAC `94eed9ee65337086`) está en los vectores del repositorio y lo pasan el verificador de TypeScript, el de PL/pgSQL y el simulador. |
| `ntag424` (npm) | AGPL-3.0 [R] | No se incorpora ni se estudia su código. Se descarta. |
| `ntag424-pcsc` | MIT [R] | Adoptable para la herramienta de provisión con lector USB que hará el propietario; este bloque no la necesita porque la provisión se ejercita con una placa simulada. |
| Plugin NFC de Capgo | MPL-2.0 [R] | Se usa sin modificar en la app nativa (lectura de etiquetas y número de serie). Sin cambios en este bloque. |
| `GoogleChrome/web-nfc` | Apache-2.0 [R] | Solo estudiado para el comportamiento de `NDEFReader` (el evento `reading` entrega `serialNumber` y los registros). La capa `src/plataforma/nfc.ts` es propia. |

Decisión global: **construir** la lógica de fichaje sobre el verificador existente, **adaptar** el simulador de etiquetas a partir de la nota de NXP y **adoptar** únicamente las librerías ya admitidas. Ningún código AGPL, GPL ni BSL entra en el repositorio.

## 3. Esquema de claves (ops-sdm-v1)

Una clave maestra AES-128 por cliente, guardada envuelta en `secure.clave_maestra_sdm` y abierta solo con una clave de envoltura (KEK) que el servicio de borde fija en la transacción. Ningún rol de aplicación puede leerla. De ella se derivan, con el CMAC de la nota AN10922 sobre el UID y una etiqueta de dominio:

* `k_meta`, común a todas las etiquetas de un cliente: `AN10922(maestra, 'OPS-SDM-META1')`. Descifra el PICCData.
* `k_placa(uid, época, n)`: `AN10922(maestra, uid ‖ época (4 bytes, big endian) ‖ n ‖ 'OPS-SDM')`. Es la clave de archivo con la que se calcula el MAC por lectura. Cambiar la época (por reprovisión) invalida las lecturas de la época anterior.

Por tanto la clave de una etiqueta no sirve para otra etiqueta ni para otro cliente, y un teléfono o una tableta nunca ven una clave. La lectura lleva el PICCData cifrado (indicador, UID de 7 bytes, contador de lectura de 3 bytes y relleno aleatorio) y un MAC truncado; el servidor descifra, deriva la clave de esa etiqueta y compara.

## 4. Cómo se comprueba cada propiedad

* **Autenticidad.** MAC por lectura verificado en Postgres. Se probaron la alteración de cada dígito del mensaje, otra época, otro UID, otra clave maestra y otro cliente [V, `scripts/nfc-simulador.test.mjs` y `27_fichaje_nfc.test.sql`].
* **Anti repetición.** El contador de la etiqueta es monótono. Una lectura con un contador ya usado en la misma época no entra en el libro: queda retenida en `fich.nfc_retenido`, enlazada a la lectura original, anotada en la cadena de rechazos y pendiente de revisión por una persona administradora distinta. No se borra nunca.
* **Anti clonado.** Una etiqueta clonada que emite contadores ya vistos choca con el mismo mecanismo. Un contador por debajo del máximo pero nunca visto se admite con el aviso `contador_fuera_de_orden` (es lo que pasa al sincronizar lecturas hechas sin red en otro orden); un salto de más de 50 genera el aviso `salto_de_contador` y una alerta.
* **Sin red.** La lectura viaja dentro del evento, cifrada en la cola. El servidor valida el MAC y el contador al sincronizar. El contador solo se consume cuando el libro acepta el evento.
* **Mapeo de tarjeta a persona sin red.** La URL de la tarjeta lleva el identificador de la etiqueta, que no es de confianza: la tableta lo usa solo para saber a qué persona anunciar, y el servidor decide con el UID que va dentro del PICCData. Una tarjeta presentada con el identificador de otra persona se rechaza con `tarjeta_de_otra_persona`.

## 5. Qué se comprobó y con qué

* Vectores: AN12196 `sun1`, los de `sdm-backend` y 120 mensajes generados contrastados con el oráculo de Python en cada ejecución [V].
* Base de datos: 194 comprobaciones pgTAP en `27_fichaje_nfc.test.sql`, con aislamiento entre dos clientes y rechazos por etiqueta revocada, contador repetido, MAC inválido, etiqueta de otra sede y de otro cliente [V].
* Navegador: recorrido `scripts/e2e-nfc/recorrido.mjs` con Chromium real, la app, PostgREST real y la base real; etiquetas simuladas a nivel de protocolo y un doble de `NDEFReader` [V, 68 comprobaciones].
* Límites de esta verificación, para quien consulte: la función de borde `fichaje-nfc` se ejecutó con su misma lógica en el servidor simulado del recorrido, no bajo Deno; el chip físico, la provisión por APDU con un lector y el lector NFC del navegador en un Android real quedan fuera de este entorno. Son comprobaciones del proyecto de hardware, que decide y paga el propietario.

## 6. Qué sigue abierto

* Retención y uso de `fich.nfc_retenido` frente al derecho de supresión: lo decide el abogado en la ronda de consultas posterior a la construcción.
* Umbral del salto de contador (50) y antigüedad máxima de una lectura (12 horas): son constantes de la función `fich.fichar_interno`; moverlas a la política de cada cliente es trabajo pendiente del equipo.
