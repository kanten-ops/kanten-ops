# Avisos de terceros

Código y paquetes de terceros que entran en Kanten Ops, con su licencia y su aviso de copyright. Cada bloque de
trabajo añade su sección.

## Activos y partes de visita (D-ACT-*)

| Componente | Licencia | Uso | Aviso |
|---|---|---|---|
| pdfmake 0.3.16 | MIT | Dependencia (`package.json`). Genera los PDF del informe de visita, las hojas de almacén, el inventario y las etiquetas QR (`src/activos/pdf.ts`). | Copyright (c) 2014-2015 bpampuch, 2016-2026 liborm85 |
| qr.js (Kang Seonghoon, revisión 2011-01-19) | Dominio público / CC0 | Código copiado de `js/qrEnc.js` de pdfmake a `src/activos/qr/qrEnc.ts`; solo se quitó el envoltorio CommonJS y se añadió `export`. Genera la matriz del QR. | Kang Seonghoon <public+qrjs@mearie.org>. Sin obligación de atribución; se conserva la cabecera. |
| jsQR 1.4.0 | Apache-2.0 | Dependencia (`package.json`). Lee el QR de la cámara cuando el navegador no trae `BarcodeDetector` (`src/componentes/activos/EscanerQr.tsx`). | Copyright (c) Cosmo Wolfe |
| InvenTree (inventree/InvenTree) | MIT | Sin código copiado. Los códigos de estado de existencias y los tipos de historial de movimiento sirvieron de modelo para `act.estado` y `act.movimiento.tipo`, reescritos desde cero en SQL. | Copyright (c) 2017 - InvenTree Developers |

Proyectos estudiados y reimplementados sin copiar código (licencia AGPL o equivalente): Shelf.nu, Snipe-IT,
Fleetbase y Gauzy. Ver `docs/descubrimiento/CATALOGO_REUTILIZACION.md`.
