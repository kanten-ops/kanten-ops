# Avisos de terceros

Kanten Ops usa las piezas de software libre de abajo. Cada aviso conserva el titular que figura en el archivo LICENSE del proyecto. El inventario completo y automático está en `sbom.cdx.json` (`npm run sbom`) y la comprobación de licencias en `npm run licenses`.

## Bloque de altas y funcionamiento sin red

### PapaParse (papaparse 5.5.3), licencia MIT
Copyright (c) 2015 Matthew Holt. Usada para leer CSV y escribir el informe de filas rechazadas.

### ExcelJS (exceljs 4.4.0), licencia MIT
Copyright (c) 2014-2019 Guyon Roche. Usada para leer archivos Excel y generar el informe en Excel.

### qrcode-generator 2.0.4, licencia MIT
Copyright Kazuhiko Arase. Usada para dibujar los códigos QR de las invitaciones.

Texto de la licencia MIT, común a las tres: se concede permiso, sin cargo, para usar, copiar, modificar, fusionar, publicar, distribuir, sublicenciar o vender copias del software, siempre que se incluyan el aviso de copyright y este aviso de permiso en todas las copias o partes sustanciales. EL SOFTWARE SE ENTREGA «TAL CUAL», SIN GARANTÍA DE NINGÚN TIPO.

### Estudiados sin copiar código
RxDB (Apache-2.0) y Electric (Apache-2.0) sirvieron de modelo para la copia local y la cola de escrituras; Gauzy (AGPL-3.0), Horilla (LGPL-2.1) y solidtime (AGPL-3.0) para el diseño de la importación y de las invitaciones. No se incorporó ningún código de ellos.
