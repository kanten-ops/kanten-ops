# Avisos de terceros

Kanten Ops usa las siguientes obras de terceros bajo licencias permisivas. Se conservan aquí sus avisos de copyright, como exigen esas licencias. El texto completo de cada licencia está en el archivo LICENSE del paquete (en `node_modules/<paquete>/LICENSE`) y en el inventario `sbom.cdx.json` que genera `npm run sbom`.

## Bloque de nómina y firma (17-12-2026)

| Obra | Licencia | Aviso de copyright | Uso en Kanten |
|---|---|---|---|
| exceljs 4.4.0 (`exceljs/exceljs`) | MIT | Copyright (c) 2014-2019 Guyon Roche | Dependencia: genera el Excel de variables de nómina en el navegador (`src/nomina/exportar.ts`). |
| pdfmake 0.3.16 (`bpampuch/pdfmake`) | MIT | Copyright (c) 2014-2015 bpampuch, 2016-2026 liborm85 | Dependencia: genera el PDF de la hoja de horas en el navegador (`src/nomina/hoja-pdf.ts`). Incluye las fuentes Roboto en su sistema de archivos virtual (Apache-2.0 según su distribución; licencia de las fuentes sin verificar en este repositorio). |
| signature_pad 5.1.9 (`szimek/signature_pad`) | MIT | Copyright (c) 2018 Szymon Nowak | Dependencia: captura de la firma manuscrita (`src/componentes/nomina/LienzoFirma.tsx`). |
| pako 1.0.11 (vía jszip, vía exceljs) | MIT AND Zlib | Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn; zlib Copyright (C) 1995-2013 Jean-loup Gailly y Mark Adler | Dependencia transitiva de exceljs. |
| bbalet/jorani (`legacy/application/models/Dayoffs_model.php`, `Overtime_model.php`, `Entitleddays_model.php`) | MIT | Copyright (c) 2012-2026, Benjamin BALET | Solo se adaptó el modelo de datos de festivos (día completo, mañana o tarde, por contrato) a `nomina.festivo` y la idea de aceptar o rechazar horas extra a `nomina.compensacion`. No se copió código PHP. |

`unzipper` (dependencia de exceljs) se sustituye por un paquete propio mínimo, `vendor/unzipper-stub`, porque solo lo usa el lector por flujos que Kanten no usa y arrastraba `buffers`, un paquete sin licencia declarada.

## Estudiadas y no copiadas

`documenso/documenso`, `docusealco/docuseal`, `LibreSign/libresign` y `opensignlabs/opensign` (AGPL-3.0) y `frappe/hrms` (GPL-3.0): solo se leyeron para entender el flujo de firma, los recordatorios y la compensación de horas extra. No se ha copiado ni adaptado ningún código suyo. `vbuch/node-signpdf` (MIT) y `MatthiasValvekens/pyHanko` (MIT): estudiados como diseño de la firma PAdES y del sello de tiempo RFC 3161; no se ha incorporado código.
