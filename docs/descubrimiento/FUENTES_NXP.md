# Fuentes de NXP del chip NTAG 424 DNA

Fecha de lectura: 2026-11-21. Este archivo registra los documentos oficiales de NXP que sirven de base a los datos del chip en el paquete del modelo C, en `docs/MODELO_REPORTE_ACCESO_SEGURO.md` y en `docs/descubrimiento/B_offline_nfc_ledger.md`. Los PDF no se copian al repositorio: se descargan de nxp.com y se comprueba su huella. Los números de página que citan los demás documentos son los del PDF, que coinciden con los impresos en el pie.

## Documentos

| Sigla en el plan de pruebas | Documento | Revisión y fecha | Páginas | URL de nxp.com | SHA-256 |
|---|---|---|---|---|---|
| F1 | NTAG 424 DNA, Secure NFC T4T compliant IC (NT4H2421Gx), hoja técnica, doc. 465430 | Rev. 3.0, 31-01-2019 | 97 | https://www.nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf | `c7287d7d5a609d584ad3b801c360c5daabf30431b2390bbf18de27bb5cdab3f6` |
| F6 | AN12196, NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints, nota de aplicación, doc. 507220 | Rev. 2.0, 04-03-2025 | 59 | https://www.nxp.com/docs/en/application-note/AN12196.pdf | `23b79cdf0a7a68bcf80e5386a6cc49893169456c988d7d61328cbf7b1e390691` |
| F8 | NTAG 424 DNA TT, Secure NFC T4T compliant IC with Tag Tamper feature (NT4H2421Tx), hoja técnica, doc. 465530 | Rev. 3.0, 31-01-2019 | 102 | https://www.nxp.com/docs/en/data-sheet/NT4H2421Tx.pdf | `b1f929a4244c0f4db3508683cc5396d0672328b17912c65c87124e699feb0efb` |
| F15 | AN10922, Symmetric key diversifications, nota de aplicación | Rev. 2.2, 02-07-2019 | 26 | https://www.nxp.com/docs/en/application-note/AN10922.pdf | `e34562bd734b77d012bc02722b46fc026ee40dc8f90ab879f192c9499b3dc2aa` |
| F16 | AN12321, NTAG 424 DNA (TagTamper) features and hints, modo LRP, nota de aplicación | Rev. 1.0, 15-01-2019 | 15 | https://www.nxp.com/docs/en/application-note/AN12321.pdf | `b08e06654946fc7c3e3be294d09dc51edc085a909b788e0f1aef0c5b515ad81b` |

## Cómo se obtuvieron y cómo se comprueban

Los cinco PDF se descargaron el 2026-11-21 desde las URL de la tabla con `curl`, que devolvió HTTP 200 en todos. Las huellas y el número de páginas se calcularon sobre los archivos descargados (`sha256sum` y `pdfinfo`). Para comprobar una copia, se descarga de la misma URL y se compara la huella. Si NXP publica una revisión nueva, la huella cambia y hay que releer los datos que dependen de ese documento antes de actualizar este archivo.

## Qué se usa de cada documento

* **F1.** Funciones del circuito, claves, derechos de acceso, SDM y SUN, contador SDMReadCtr y su límite, ciclos de escritura, comandos nativos, firma de originalidad y límites de temperatura. No contiene vectores de prueba numéricos.
* **F6.** Personalización, configuración de SDM, cálculos del servidor y vectores de prueba de claves de sesión, PICCData cifrado, MAC y dato de fichero cifrado. Incluye el vector de la herramienta de alta (autenticación y ChangeFileSettings) y la clave pública de la firma de originalidad.
* **F8.** Variante TagTamper: pedido solo en oblea, lazo en dos pads, estado reflejado en el mensaje y activación irreversible. La hoja de la variante estándar (F1) no contiene la palabra "tamper".
* **F15.** Algoritmo de diversificación de claves AES-128 con CMAC y su vector de prueba (p.7 y 8).
* **F16.** Autenticación y mensajería en modo LRP. No contiene vectores de SDM, y no hay vectores oficiales de SDM en modo LRP en ninguno de los cinco documentos.

## Observaciones

* La hoja de la variante TagTamper (F8) indica 50 años de retención de datos en su p.2 y p.5, y 20 años en la Tabla 100 de la p.92. Es una incoherencia interna de ese documento.
* Los ejemplos de AN12196 tienen erratas corregidas en versiones anteriores (Tablas 15, 17, 18 y 21, ver el historial de la p.55). Hay dos valores del documento que no se reproducen y no deben usarse como vectores: la URL de ejemplo de la p.10 (`c=54A45B2C3A558765`) y el resultado de diversificación de la p.37.
