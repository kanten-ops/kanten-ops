# Inventario completo de implantación: qué se necesita para una implementación completa

Versión 0.1, 19 de diciembre de 2026. Borrador para aprobación del propietario. Amplía `docs/guias/INVENTARIO_DE_COMPRA.md` (en adelante IC) con todo lo que hace falta para implantar OpskrOn de principio a fin: el puesto de trabajo y el almacén propios, el kit de instalación, los kits por modelo de captura, los consumibles y el stock, el material de formación y entrega, y lo que aporta cada cliente. **Hasta que el propietario lo apruebe por escrito no se compra ni se pide presupuesto a nadie** (D-024). La compra la hace el propietario y OpskrOn no maneja datos de pago (D-016).

**Marcas.** V: precio o dato leído en la fuente, con el origen indicado. R: precio de un revendedor, comparador o extracto de buscador, o dato del repositorio que no se pudo releer. NV: estimación del equipo sin contrastar con una tienda. Donde no hay fuente, la celda dice NV y el importe es una estimación de partida, no un precio de tienda.

**Relación con IC.** Este documento no sustituye ni contradice las cifras de IC: las reutiliza y cita su fila de origen con la forma `IC-1.n` (nivel 1, fila n), `IC-3.1.n`, `IC-3.2.n` y `IC-3.3.n` (tablas de la sección 3 del nivel 2) e `IC-4` (kit de una sede real). Cuando una cifra de IC parece desfasada o incoherente no se reescribe: se anota en la sección 9, «Correcciones propuestas».

**Cómo leer los precios.** Son de listado, sin gastos de envío y con el IVA por confirmar en el carrito (IC, preámbulo). Cuando una cifra de tienda lleva IVA se dice. Las tablas dan «mínimo» (la opción más barata que sirve para probar) y «recomendado». En los totales se añade, por cautela, una línea con IVA del 21 % por si el listado es sin IVA.

**Tamaños de sede** que usan las tablas (supuesto NV, a ajustar con clientes reales):

| Tamaño | Personas | Accesos de personal | Puntos de ronda | Placas (incluida reposición) | Tarjetas (incluida reserva) | Tabletas | PDA |
|---|---|---|---|---|---|---|---|
| Pequeña, S | 15 | 1 (entrada y salida) | 1 | 4 | 17 | 1 | 0 |
| Mediana, M | 50 | 2 | 6 | 12 | 55 | 1 | 1 |
| Grande, G | 150 | 4 | 20 | 32 | 165 | 2 | 3 |

La sede S es la de IC-4 (15 personas, un acceso, rondas por una zona). Las placas son los puntos de control más una reposición de entre el 14 % y el 25 %; las tarjetas, una por persona más una reserva de entre el 10 % y el 13 %.

## 1. Resumen

| Concepto | Mínimo | Recomendado | Dónde |
|---|---|---|---|
| Puesto de trabajo y almacén propio de OpskrOn | 665 € | 2.153 € | sección 2 |
| Kit del instalador, reutilizable entre sedes | 193 € (básico, solo adhesivo) | 814 € (completo, con taladro y detector) | sección 3 |
| Consumibles de instalación por sede | S 65 € | M 106 € | sección 3 |
| Paquete 1: arrancar a probar con personas reales | 1.094,49 € | 3.322,25 € | sección 8 |
| Paquete 2: primer cliente pequeño completo, compra de OpskrOn | 152,68 € (el cliente trae su tableta) | 497,68 € | sección 8 |
| Paquete 3: primer cliente con varias sedes, compra de OpskrOn | 654,30 € (los clientes traen sus tabletas) | 2.724,30 € | sección 8 |

**¿Hace falta comprar un Mac?** No. El propietario ya tiene uno (R, `docs/TRABAJO_MAC_Y_CODE.md` y `docs/ESTADO_Y_PENDIENTES.md`, línea 60) y la aplicación nativa se compila con Capacitor y Xcode (`docs/descubrimiento/T_apps_nativas.md`, V). Si dejara de servir, hay una opción en la nube de unos 26 euros al mes (sección 2.1).

## 2. Puesto de trabajo y almacén propio de OpskrOn

### 2.1 Ordenador de desarrollo y compilación para iOS

| Opción | Qué cuesta | Cuándo basta | Marca |
|---|---|---|---|
| Mac que ya tiene el propietario | 0 € | Compilar y firmar para iPhone con Xcode, depurar la lectura de placas en un iPhone real (`GUIA_APP_EN_TU_MOVIL.md`, parte B) | R |
| Mac mini M4, 16 GB y 256 GB, nuevo | 719 € (PVP de Apple en España; Rosselli) | Si el Mac actual no admite la versión de Xcode que exija Capacitor (Capacitor 9 pide Xcode 27, `T_apps_nativas.md`, V) | R |
| Mac mini M4 reacondicionado | de 698 a 749 € | Lo mismo, más barato | R |
| Compilar en la nube con Codemagic | 0,095 $ por minuto en M2 (unos 0,09 €); 500 minutos gratis al mes en cuentas personales; 30 compilaciones de 10 minutos, unos 26 € al mes | Publicar y repartir versiones sin Mac propio. La primera firma y la depuración con un iPhone conectado siguen necesitando un Mac | R |
| Expo EAS Build | 15 compilaciones iOS gratis; plan Starter 19 $ al mes | **No se contempla:** EAS es de Expo y React Native, no de Capacitor (NV: comprobar si acepta proyectos de Capacitor) | V el precio, NV el encaje |

La tienda de Apple mostraba hoy Mac mini con chip M6 sin precio (V, página de compra): el precio del modelo vigente es NV. La tableta de Apple del propietario no lee NFC (IC, sección 1, punto 6, NV) y no sirve para la prueba de placas.

### 2.2 Móviles, tabletas y PDA de prueba

Este bloque amplía IC-3.2. Las filas 6 a 8 y 10 de IC se mantienen; se añaden los precios que IC no traía (iPhone usado y PDA).

| Cód | Artículo | Mínimo | Recomendado | Fuente y marca | Dónde comprarlo |
|---|---|---|---|---|---|
| P-04a | iPhone usado, XR u 11 con iOS reciente: prueba del mínimo admitido (IC-3.2.9) | 177 € (iPhone 11 de 64 GB reacondicionado) | 199 € (iPhone XR de 64 GB reacondicionado) | R, Back Market España: de 90 a 200 € la mayoría de ofertas | Back Market |
| P-04b | Samsung Galaxy A16 5G 4/128 GB (IC-3.2.6) | 113 € si el propietario no tiene Android con NFC (IC-1.5) | 113 € | R, IC | Tiendas de electrónica; confirmar la variante con NFC |
| P-04c | Ulefone Armor X12 Pro (IC-3.2.7) | 0 | 158,99 € | R, PcComponentes | PcComponentes |
| P-04d | Samsung Galaxy XCover7 Enterprise Edition (IC-3.2.8) | 0 | 217 € | R, gomibo.lu; ficha oficial V (NFC y siete años de seguridad, IC) | Distribuidor mayorista |
| P-04e | Tableta Android con NFC para el quiosco (IC-3.2.10) | 0 | 300 € (cifra de ejemplo de D-106, NV) | NV; candidato con precio: Sunmi V3 MIX 532,40 € en ShopNFC (R) | ShopNFC, tras confirmar la ficha oficial |
| P-04f | PDA rugerizada con escáner, Zebra TC22 (IC-3.2.11, sin precio) | no entra en los paquetes de arranque | de 521,99 € sin IVA (TC22 SE4710, 6 GB) a 822,79 € con IVA (TC22 SE55, 64 GB) | R, Bechtle; NFC e IP68 en la ficha de Zebra (V, `2_terminales_y_pdas.md`). Pedir cotización con la versión de Android y el soporte, que la ficha no da | Distribuidor autorizado de Zebra o Bechtle |
| | **Total de P-04** | **177 €** | **987,99 €** (a a e) | | |

### 2.3 Lectores de provisión, etiquetado, almacén seguro y puesto

| Cód | Artículo | Cant. | Mínimo | Recomendado | Fuente y marca | Dónde comprarlo |
|---|---|---|---|---|---|---|
| P-05 | Lectores de provisión PC/SC: ACR1552U (IC-1.1) y D-Logic µFR Nano (IC-3.1.2) | 1 o 2 | 49,90 € | 99,90 € (el µFR Nano es la cifra de unos 50 € de la ficha 2, NV) | R, ShopNFC y ficha de ACS (V); ver la corrección 5 de la sección 9 | ShopNFC; aio.lv; fabricante |
| P-06 | Impresora de etiquetas Brother QL-820NWBc (rótulo de cada placa, etiquetas de envío) y 2 rollos | 1 | 129,99 € | 211 € (181 € en Codi-Tek más 2 rollos a 15 € cada uno, NV) | R: de 129,99 € (Bechtle) a 204,49 € (Brother Estonia) | Bechtle, Codi-Tek, PcComponentes |
| P-07 | Armario o cajonera con llave para las placas y control de acceso: llave y registro manual de entradas (mínimo), o cerradura electrónica (recomendado) | 1 | 60 € | 270 € (armario 150 € y cerradura con teclado o tarjeta 120 €) | NV | Ferretería o tienda de oficina |
| P-08 | Material antiestático: alfombrilla con muñequera (mínimo); más 100 bolsas antiestáticas (recomendado) | 1 juego | 15 € | 50 € | NV | Tienda de electrónica |
| P-09 | Soporte de las claves y de las copias: dos memorias USB cifradas y un sobre sellado (mínimo); caja fuerte de 10 litros más tres memorias cifradas (recomendado) | 1 juego | 40 € | 244 € (caja Master Lock de 10 l, 154,02 € sin IVA en RS, más 90 € de memorias) | R la caja; NV las memorias | RS Online, tienda de electrónica |
| P-10 | SAI de 700 VA para el puesto y la mesa de lectores | 1 | 100 € | 131 € (APC Back-UPS 700, PcComponentes, 130,99 €); Lambda-Tek, 98,39 $ (R) | R | PcComponentes |
| P-11 | Red: router 4G de respaldo TP-Link TL-MR6400 (57,90 € en Youget; 83,63 € con IVA en Bechtle) y regletas y cables | 1 juego | 73 € | 114 € | R el router; NV el resto | Bechtle, Youget, LDLC |
| P-12 | Cámara de documentación: el teléfono propio con trípode (mínimo); más luz (recomendado) | 1 | 20 € | 45 € | NV | Tienda de fotografía |
| | **Total de P-05 a P-12** | | **487,89 €** | **1.164,90 €** | | |

La mesa de trabajo se da por existente en el domicilio del propietario; una mesa nueva sería de 100 a 250 € (NV, fuera de los totales).

### 2.4 Total del puesto propio

Sin duplicar IC: P-04 más P-05 a P-12. Mínimo, **664,89 €**. Recomendado, **2.152,89 €**. Con IVA del 21 % por cautela, 804,52 € y 2.605,00 €.

### 2.5 Requisitos pendientes del almacén de placas y del segundo custodio

El propietario pidió dejar anotado como requisito pendiente lo que se necesita de un almacén propio de placas y del segundo custodio de las claves. Hoy no consta si hay oficina o almacén ni desde dónde trabaja (pendiente 44). Esta tabla fija lo que habrá que cumplir; son criterios del equipo (NV).

| Aspecto | Requisito propuesto | Limitación |
|---|---|---|
| Espacio | Un armario o sala con llave, seco, sin sol directo y con temperatura entre -25 y +70 °C, que es el rango del chip (V, `FUENTES_NXP.md`) | El almacén no debe ser un espacio compartido con terceros sin llave propia |
| Acceso | Dos llaves o una cerradura con registro; libro de entradas con fecha, persona y motivo | Quien tenga acceso al almacén no tiene a la vez acceso a las claves de provisión (separación de funciones) |
| Inventario | Lista de lotes con proveedor, referencia, fecha de entrega y UID de cada etiqueta, en fichero protegido (IC, sección 5) | El UID asocia la etiqueta a una sede: se trata como dato protegido |
| Seguro | Multirriesgo con existencias y equipos electrónicos desde unos 2.000 € de stock (NV; presupuesto, sección 5.4) | Un domicilio sin póliza de local puede excluir existencias de actividad |
| Segundo custodio de las claves | Persona de confianza, independiente del equipo de construcción, con acceso a su parte de la copia cifrada de `OPS_KEK_SDM` y con dos llaves de seguridad (pendientes 26 y 27) | Ninguna persona sola debe poder reconstruir la clave (diseño por decidir con el revisor humano, NV) |
| Sustituto del segundo custodio | Otra persona con el mismo perfil, para cubrir ausencias | Ídem |
| Segunda ubicación de las copias | Un sitio distinto del primero: casa del custodio o caja de seguridad bancaria, de 60 a 150 € al año (NV) | Nunca en el mismo lugar que el propietario |

## 3. Kit de instalación en sede

La instalación de IC y de `GUIA_DE_INSTALACION_Y_PRUEBAS.md` (apartado A.3) fija la placa con cinta de espuma acrílica y silicona, sin taladrar; solo el soporte antivandálico o una pared que lo exija piden taladro. Por eso se separa un kit básico, que basta para adhesivo, de uno completo.

### 3.1 Kit del instalador, reutilizable entre sedes

| Cód | Herramienta o equipo | Cant. | Mínimo (básico) | Recomendado (completo) | Fuente y marca | Qué pasa si se omite |
|---|---|---|---|---|---|---|
| K-01 | Taladro atornillador de 12 V con dos baterías: Bosch GSR 12V-15, 194,81 € con IVA (solo cuerpo, 102,85 €) | 1 | 0 | 194,81 € | R, tienda de Bosch España. Solo en el completo | No se pueden fijar soportes antivandálicos |
| K-02 | Set de brocas y tacos | 1 | 0 | 30 € | NV | Idem |
| K-03 | Nivel de burbuja (mínimo) o láser de líneas económico (recomendado). El Bosch GLL 3-80 cuesta 484 € con IVA y no se recomienda para esto | 1 | 15 € | 60 € | NV; R el Bosch | Las placas quedan torcidas |
| K-04 | Detector de cables, tuberías y metal: Bosch GMS 120, 119 € sin IVA o 143,99 € con IVA | 1 | 0 | 144 € | R, tienda de Bosch Bélgica y Eslovenia (de 143,99 a 145,18 €) | No se debe taladrar sin él (IC-3.3.21) |
| K-05 | Medidor láser de distancias o cinta métrica de 5 m | 1 | 33 € (25 € medidor y 8 € cinta) | 58 € (50 € medidor y 8 € cinta) | NV | No se respetan las alturas de 0,80 a 1,20 m |
| K-07 | Escalera plegable de 2 o 3 peldaños | 1 | 40 € | 90 € | NV | No se llega a los puntos altos con seguridad |
| K-08 | EPI y botiquín: gafas, guantes, mascarilla FFP2 para el polvo, tapones y botiquín pequeño | 1 | 35 € | 60 € | NV | Riesgo laboral del instalador |
| K-09 | Señalización: cinta de balizamiento y dos conos o carteles de aviso | 1 | 15 € | 35 € | NV | Zona de trabajo sin marcar |
| K-12 | Inyector PoE: TP-Link TL-POE150S, de 15,80 € con IVA (Ciudad Wireless) a 26,95 € (LDLC) | 1 | 0 | 26,95 € | R | No se alimenta un terminal fijo PoE |
| K-15 | Cargadores, alargadores y regletas | 1 juego | 15 € | 30 € | NV | Tableta sin alimentación continua (IC-3.3.16) |
| K-16 | Maletín o caja de herramientas | 1 | 20 € | 45 € | NV | |
| K-17 | Comprobador de tomas de corriente | 1 | 10 € | 25 € | NV | Se instala una tableta en una toma defectuosa |
| K-18 | Linterna frontal | 1 | 10 € | 15 € | NV | |
| | **Total del kit del instalador** | | **193 €** | **813,76 €** | | |

En el mínimo, pasar del kit básico al completo añade unos 300 € (taladro de gama baja 150 €, brocas 15 €, detector 119 € e inyector 15,80 €) y deja el total en 492,80 €. En el recomendado, el kit sin el taladro, las brocas, el detector y el inyector sería de 418 €. El router 4G de respaldo se lleva del puesto (P-11) y no se repite aquí. El instalador debe cumplir la normativa de prevención de riesgos laborales vigente sin necesidad de certificado (`CERTIFICACIONES_Y_NORMAS.md`, sección 7, NV). El detalle del procedimiento de instalador y de su contrato queda en la guía de logística (`ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, 5.3).

### 3.2 Consumibles de instalación por sede

Precios de partida, todos NV, que se sustituyen en el primer pedido real. Sin cifra de IC (IC-3.3.14 y 3.3.18 a 3.3.22 dicen «sin precio»), salvo la cinta VHB.

| Artículo | S | M | G |
|---|---|---|---|
| Alcohol isopropílico y paños sin pelusa | 8 € | 12 € | 18 € |
| Cinta de espuma acrílica de doble cara, en tiras precortadas | 10 € | 18 € | 35 € |
| Silicona o sellador | 6 € | 12 € | 24 € |
| Tornillería antivandálica y tacos | 8 € | 15 € | 30 € |
| Bridas y cableado | 5 € | 10 € | 20 € |
| Precintos de seguridad numerados | 8 € | 8 € | 16 € |
| Etiquetas rotuladas (ENTRADA, SALIDA, ZONA) | 10 € | 15 € | 25 € |
| Cartel A4 plastificado con las instrucciones de uso | 5 € | 8 € | 15 € |
| Embalaje interno (bolsas, burbuja) | 5 € | 8 € | 12 € |
| **Total por sede** | **65 €** | **106 €** | **195 €** |

Con autoinstalación del cliente (sin silicona ni tornillería) el coste baja a unos 40 € en una sede S (NV).

## 4. Kits por modelo de captura

Cada tabla da, por tamaño de sede, la lista de piezas con cantidad, el coste de compra de listado y el precio de venta de `sitio/src/datos/hardware.json` (V, leído hoy) cuando existe. Los precios de ShopNFC son los de IC (V del 29-11-2026): disco antimetal SC-N424-22, 1,35 € a 10 unidades; pegatina 3007218, 0,92 €; tarjeta 0501600702, 1,59 € a 10 y 1,49 € a 50.

### 4.1 Modelo 1, móvil personal

El trabajador ficha con su teléfono. Hay dos variantes. Sin placa, con QR de la sede: no hay hardware que vender (nivel 1, `CLAUDE.md`, sección 7) y el único coste es el cartel. Con placa, el teléfono toca una placa de pared.

| Pieza | S | M | G | Coste unitario | Venta unitaria | Dónde comprarlo |
|---|---|---|---|---|---|---|
| Cartel A4 plastificado con QR de la sede (variante sin placa) | 3 | 10 | 28 | 1 € (QR 0,40 € de IC-3.3.13 más papel y plastificado 0,60 €, NV) | No tiene precio en `hardware.json`: se entiende incluido en el nivel 1 | Imprenta local o impresora propia |
| Placa antimetal con soporte y QR de respaldo (variante con placa) | 4 | 12 | 32 | 4,25 € (disco 1,35 V, soporte 2,50 NV, QR 0,40 NV; IC-4) | 10,50 € | ShopNFC (disco), proveedor de soportes por determinar |
| Placa adhesiva con QR para pared que no sea metal (opcional, en lugar de algunas antimetal) | según plano | | | 1,32 € (pegatina 0,92 V y QR 0,40 NV; IC-4) | 3,50 € | ShopNFC |
| **Coste y venta, variante sin placa** | 3,00 € | 10,00 € | 28,00 € | | incluido | |
| **Coste y venta, variante con placa** | 17,00 € | 51,00 € | 136,00 € | | 42,00 € / 126,00 € / 336,00 € | |

### 4.2 Modelo 2, quiosco interior con NFC

Una tableta fija a 0,80 a 1,20 m del suelo, con PIN y lectura de tarjeta personal. Si el cliente trae su tableta con NFC, solo se compran las tarjetas.

| Pieza | S | M | G | Coste unitario | Venta unitaria | Dónde comprarlo |
|---|---|---|---|---|---|---|
| Tableta Android con NFC (IC-3.2.10) | 1 | 1 | 2 | 300 € (NV) | 390 €; alquiler de 26 € (24 meses) o 20,50 € (36 meses) | Por decidir tras la ficha oficial con NFC; ShopNFC (Sunmi V3 MIX, 532,40 €, R) |
| Soporte de sobremesa o de pared para la tableta (IC-3.3.15) | 1 | 1 | 2 | 25 € (NV) | Sin precio de venta propio | Tienda de oficina o de soportes |
| Cargador continuo USB-C de 20 W y cable de 2 m (IC-3.3.16) | 1 | 1 | 2 | 20 € (NV) | Sin precio de venta propio | Tienda de electrónica |
| Tarjeta personal NFC | 17 | 55 | 165 | 1,59 € (S) o 1,49 € (M y G) (V, ShopNFC) | 2,50 € | ShopNFC |
| Terminal fijo con lector, en lugar de la tableta (opcional) | | | | 350 € (NV, D-106) | 455 €; alquiler de 29,50 € o 23,50 € | Sin modelo verificado |
| **Coste de compra, con tableta** | 372,03 € | 426,95 € | 935,85 € | | | |
| **Precio de venta, con tableta** | 432,50 € | 527,50 € | 1.192,50 € | | | |
| **Coste y venta, solo tarjetas (el cliente trae la tableta)** | 27,03 € / 42,50 € | 81,95 € / 137,50 € | 245,85 € / 412,50 € | | | |

### 4.3 Modelo 3, exteriores con geocerca offline

Placas en el exterior y fichaje con geocerca descargada en el teléfono. **Ninguna etiqueta NTAG 424 DNA leída tiene IP68** (V, `3_placas_y_credenciales.md`, sección de cobertura): el disco antimetal es IP54 (V). La protección contra la intemperie se resuelve con una cubierta o caja estanca (cifra de 9 € por unidad, NV) y sellado, no con la etiqueta.

| Pieza | S | M | G | Coste unitario | Venta unitaria | Dónde comprarlo |
|---|---|---|---|---|---|---|
| Disco antimetal SC-N424-22, IP54 | 3 | 5 | 12 | 1,35 € (V) | 10,50 € (incluye soporte y QR) | ShopNFC |
| Soporte de pared y etiqueta QR | 3 | 5 | 12 | 2,90 € (2,50 y 0,40, NV; IC-4) | incluido | |
| Cubierta o caja estanca IP65 o IP66 | 3 | 5 | 12 | 9 € (NV) | Sin precio de venta en `hardware.json` | Ferretería eléctrica o de bricolaje |
| Silicona y precinto numerado | incluidos en los consumibles de la sección 3.2 | | | | | |
| **Coste de compra** | 39,75 € | 66,25 € | 159,00 € | | | |
| **Precio de venta por la placa de `hardware.json`** | 31,50 € | 52,50 € | 126,00 € | | | |

La venta por la placa antimetal a 10,50 € queda por debajo del coste de 13,25 € con la caja estanca: ver la corrección 4 de la sección 9. No se ofrece «IP68» mientras no haya una etiqueta 424 que lo declare.

### 4.4 Modelo 4, puente de cuadrilla

El supervisor recoge por Bluetooth o NFC local. Este modelo está sin construir (`PENDIENTES_INTERNOS_CON_ALERTAS.md`, sección «Capacidades que el sitio ya no lista»), por lo que **no se vende** y su lista es provisional. El teléfono del supervisor lo aporta el cliente.

| Pieza | S | M | G | Coste unitario | Venta unitaria | Dónde comprarlo |
|---|---|---|---|---|---|---|
| Batería externa de 10.000 mAh con cable | 0 | 1 | 3 | 20 € (NV) | Sin precio | Tienda de electrónica |
| Funda con asa para el teléfono | 0 | 1 | 3 | 10 € (NV) | Sin precio | Tienda de electrónica |
| Tarjetas de la cuadrilla | las del modelo 2 | | | | | |
| **Coste de compra** | 0 | 30 € | 90 € | | sin venta | |

### 4.5 Modelo 5, PDA rugerizada con escáner

| Pieza | S | M | G | Coste unitario | Venta unitaria | Dónde comprarlo |
|---|---|---|---|---|---|---|
| Zebra TC22 SE4710 6 GB (R, Bechtle; sin IVA; NFC e IP68 V) | 0 | 1 | 3 | 521,99 € | 520 €; alquiler de 33,50 € (24 meses) o 26,50 € (36) | Distribuidor de Zebra o Bechtle |
| Funda con correa | 0 | 1 | 3 | 25 € (NV) | sin precio de venta propio | Tienda de accesorios |
| Cargador o base de carga | 0 | 1 | 3 | 30 € (NV) | idem | Fabricante |
| Protector de pantalla | 0 | 1 | 3 | 8 € (NV) | idem | |
| **Coste de compra** | 0 | 584,99 € | 1.754,97 € | | | |
| **Precio de venta por la PDA de `hardware.json`** | 0 | 520 € | 1.560 € | | | |
| Alternativa de gama baja sin escáner dedicado: Ulefone Armor X12 Pro, 158,99 € (R) más las mismas piezas, 221,99 € | | | | | | |

La venta a 520 € no cubre el coste de la Zebra TC22 (584,99 € con accesorios): ver la corrección 3 de la sección 9.

## 5. Consumibles, repuestos y stock de seguridad

**Regla del stock de seguridad (propuesta NV).** Reposición del 10 % sobre lo vendido en el último trimestre, con mínimo propio por tipo, para cubrir un ciclo de pedido. El plazo de reposición de ShopNFC es de 6 a 10 días laborables (V, IC, preámbulo) y la impresión estándar de tarjetas de 7 a 20 días laborables, o de 2 a 10 en exprés (V, `3_placas_y_credenciales.md`). La tasa de fallo de placa se supone del 3 % (`HARDWARE_PROPIO_Y_FABRICANTE.md`, sección 9, NV) y se medirá con el lote piloto (pendiente 49).

| Artículo | Regla | Mínimo propio | Stock inicial recomendado del almacén propio, ejemplo para 5 clientes S (NV) | Coste de ese stock |
|---|---|---|---|---|
| Placas antimetal y pegatinas | 10 % de lo vendido en el trimestre | 5 unidades | 20 placas (5 por cliente) | 85,00 € (a 4,25 €) |
| Tarjetas personales | 10 % | 10 unidades | 20 tarjetas | 31,80 € (a 1,59 €) |
| Tabletas de recambio | 1 por cada 10 desplegadas, desde la tercera; antes, solo la garantía del fabricante | 0 | 1 | 345,00 € (tableta, soporte y cargador) |
| PDA de recambio | 1 por cada 5 desplegadas | 0 | 0 | 0 |
| Cargadores y cables | 20 % | 2 | 2 | 40,00 € |
| Soportes y cubiertas | 10 % | 4 | 4 | 10,00 € |
| Precintos numerados | 1 por placa más 1 por reposición | 20 | 30 | 12,00 € (NV) |
| Rollos de etiquetas | 2 en uso | 2 | 2 | 30,00 € |
| Alcohol, paños, cinta y silicona | para tres instalaciones de sede S | 3 juegos | 3 juegos | 72,00 € (3 × 24 €, NV) |
| Pilas del detector y linterna | 4 | 4 | 4 | 6,00 € (NV) |
| **Total del stock inicial recomendado** | | | | **631,80 €** |

**Chips de prueba.** Las placas de prueba se destruyen en los ensayos de corte y revocación y no se instalan en un cliente (IC, sección 1, punto 5): quedan fuera de este stock.

## 6. Material de formación y entrega al cliente

Todo lo que sigue es NV hasta el primer pedido. La formación objetivo es de 10 minutos para el trabajador (IC-3.3.19).

| Pieza | Para qué | Coste, sede S | M | G | Dónde |
|---|---|---|---|---|---|
| Hoja de instalación de una página, a color, y acta de entrega y de aceptación (formato propio, `docs/paquetes/modelo_c/fuentes_editables/02_guia_instalacion.md` es la base, R) | Guiar al cliente y fijar el hito de pago (`ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, 5.4) | 3 € | 4 € | 6 € | Impresora propia |
| Carteles A4 plastificados ENTRADA, SALIDA y ZONA | Que el trabajador sepa dónde tocar | incluidos en la sección 3.2 | | | |
| Etiqueta QR de respaldo, una por placa | Respaldo por QR para iPhone sin lectura o fallo de NFC (IC-3.3.13) | incluida en el coste de la placa | | | |
| Sobre con tarjeta e instrucciones de 10 minutos, por persona | Entrega y formación individual | 0,35 € por persona: 5,95 € | 19,25 € | 57,75 € | Impresora propia y sobres |
| Hoja de garantía de reposición por defecto (pendiente 49) | Que el cliente sepa qué se repone | incluida arriba | | | |
| Embalaje de envío: caja, protección y etiqueta de la impresora de etiquetas | Enviar a la sede | 6 € | 10 € | 20 € | Tienda de embalajes |
| Envío al cliente: coste real por determinar | El sitio cobra 8 € por sede (`hardware.json`, V); el coste de la mensajería no se ha consultado (NV) | 8 € | 15 € | 45 € | Mensajería |

## 7. Lo que cada cliente debe aportar por sí mismo

| Qué | Por qué | Si no lo aporta |
|---|---|---|
| Tableta o móvil con NFC y Chrome actual (Android 10 o superior), o iPhone XS o XR en adelante con iOS reciente | Es el método por defecto del nivel 1 y 2 | Se compra o se alquila a OpskrOn (sección 4.2) |
| Conexión a internet por wifi o datos móviles, con sincronización al menos una vez al día | La cola cifrada sin red se envía al recuperar conexión (`CLAUDE.md`, sección 8) | Se ofrece el router 4G de respaldo (de 58 a 84 €, NV el servicio) |
| Toma de corriente cerca de la tableta fija y espacio libre para acercar el teléfono | La tableta de quiosco carga las 24 horas | El instalador no puede completar el quiosco |
| Autorización por escrito para pegar o taladrar, de la propiedad si el local no es suyo (`GUIA_DE_INSTALACION_Y_PRUEBAS.md`, A.1) | No se instala sin ella | Se pospone la instalación |
| Croquis del local con los puntos de control y fotografía de cada uno | Es la base del acta | La visita previa de 20 a 60 minutos se cobra aparte |
| Persona administradora y persona sustituta, con segundo factor | Alta en la consola, revocación y acta | La gracia de arranque vence sin acta y se bloquean altas y cambios, nunca el fichaje (`MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md`, capítulo 7) |
| Información previa a las personas trabajadoras y, si procede, a su representación (art. 90 de la Ley Orgánica 3/2018, V según `PAQUETE_PARA_EL_ABOGADO.md`) | Es obligación del cliente como responsable | El abogado la revisa; OpskrOn aporta texto base |
| Lista de personas para el alta | Una tarjeta por persona | |
| Firma del acta de aceptación dentro del plazo de gracia (72 horas por defecto) | Cierra el hito de pago | |
| Dispositivos con parches vigentes (requisitos de `DISPOSITIVOS_Y_REQUISITOS.md`) | Seguridad del conjunto | OpskrOn puede declinar la compatibilidad |

## 8. Tres paquetes de ejemplo

Todos los importes son de listado, sin envío ni IVA confirmado. Los precios de venta son los de `hardware.json` (V). Los costes de tableta, soportes, consumibles, entrega y envío son NV.

### 8.1 Paquete 1, «arrancar a probar con personas reales»

Compra de OpskrOn para el puesto propio, el piloto y la primera instalación en una sede pequeña, antes de G1 del presupuesto. Mínimo y recomendado.

| N.º | Línea | Mínimo | Recomendado | Origen |
|---|---|---|---|---|
| 1 | Lector, placas y tarjetas de prueba | 88,50 € (IC nivel 1) | 1.103,49 € (IC nivel 2 completo: dos lectores, 20 placas antimetal, 20 pegatinas, 20 tarjetas, tres teléfonos, tableta, soportes, QR y cinta) | IC |
| 2 | iPhone usado | 177,00 € | 199,00 € | R, Back Market |
| 3 | Android con NFC | 113,00 € | incluido en la línea 1 (IC-3.2.6) | IC |
| 4 | Etiquetadora y rollos | 129,99 € | 211,00 € | P-06 |
| 5 | Armario y control de acceso | 60,00 € | 270,00 € | P-07 |
| 6 | Material antiestático | 15,00 € | 50,00 € | P-08 |
| 7 | Soporte de claves y copias | 40,00 € | 244,00 € | P-09 |
| 8 | SAI | 100,00 € | 131,00 € | P-10 |
| 9 | Red y regletas | 73,00 € | 114,00 € | P-11 |
| 10 | Cámara de documentación | 20,00 € | 45,00 € | P-12 |
| 11 | Kit del instalador | 193,00 € (básico) | 813,76 € (completo) | sección 3.1 |
| 12 | Consumibles de instalación | 65,00 € (S) | 106,00 € (M) | sección 3.2 |
| 13 | Material de formación y entrega | 20,00 € | 35,00 € | sección 6 |
| | **Total de listado** | **1.094,49 €** | **3.322,25 €** | |
| | Con IVA del 21 % por cautela | 1.324,33 € | 4.019,92 € | |

El mínimo no compra PDA ni tableta de quiosco: se prueban con el teléfono y las tarjetas. La PDA y la tableta de verdad se compran después de probar al menos una unidad de cada modelo con una placa real (IC, sección 4, D-024).

### 8.2 Paquete 2, «primer cliente pequeño completo»

Una sede S de 15 personas, modelo 2 con placas de pared interiores, tableta vendida por OpskrOn y autoinstalación guiada.

| Línea | Compra de OpskrOn |
|---|---|
| 4 placas antimetal con soporte y QR (4 × 4,25 €) | 17,00 € |
| 17 tarjetas (17 × 1,59 €) | 27,03 € |
| Tableta, soporte y cargador | 345,00 € |
| Consumibles de instalación, sede S | 65,00 € |
| Formación y entrega (sobres 5,95 €, hoja y acta 3 €, embalaje 6 €) | 14,95 € |
| Envío | 8,00 € |
| Stock de seguridad: 3 placas y 5 tarjetas | 20,70 € |
| **Total de compra** | **497,68 €** |
| Si el cliente trae su tableta | 152,68 € |
| Con IVA del 21 % por cautela | 602,19 € y 184,74 € |

**Lo que se factura.** 4 placas a 10,50 € (42,00 €), 17 tarjetas a 2,50 € (42,50 €), tableta a 390 € y envío de 8 €: **482,50 €** con autoinstalación, o **617,50 €** con visita presencial (90 € la visita y 3 puntos a 15 €). El margen bruto sobre el coste de lo entregado (476,98 € sin el stock) es de 5,52 € con autoinstalación y de 140,52 € con visita, antes del tiempo del instalador. El primer cliente pequeño casi no deja margen con tableta: ver la corrección 2 de la sección 9.

### 8.3 Paquete 3, «primer cliente con varias sedes»

El ejemplo del modelo comercial (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 5): 5 sedes, 4 placas por sede con placa antimetal, 60 tarjetas, una tableta por sede e instalación presencial.

| Línea | Compra de OpskrOn |
|---|---|
| 20 placas antimetal con soporte y QR (20 × 4,25 €) | 85,00 € |
| 60 tarjetas (60 × 1,49 €) | 89,40 € |
| 5 tabletas (5 × 300 €) | 1.500,00 € |
| 5 soportes de tableta (5 × 25 €) | 125,00 € |
| 5 cargadores (5 × 20 €) | 100,00 € |
| Consumibles, 5 sedes S | 325,00 € |
| Formación y entrega (sobres 21 €, hojas 15 €, embalaje 30 €) | 66,00 € |
| Envío, 5 sedes a 8 € | 40,00 € |
| Stock de seguridad: 8 placas, 10 tarjetas y 1 tableta de recambio | 393,90 € |
| **Total de compra** | **2.724,30 €** |
| Si los clientes traen sus tabletas (sin tabletas, soportes, cargadores ni recambio de tableta) | 654,30 € |
| Con IVA del 21 % por cautela | 3.296,40 € y 791,70 € |

**Lo que se factura** (V, mismo ejemplo del modelo): **3.025,00 €** en compra, o **1.075,00 €** más 130 € al mes en alquiler de las tabletas a 24 meses. El coste de lo entregado, sin el stock, es de 2.330,40 €, de modo que el margen bruto de la compra es de 694,60 € antes de pagar a los instaladores (de 60 a 90 € por visita, de 300 a 450 € por cinco, NV). En el alquiler, OpskrOn inmoviliza de entrada 1.725 € en tabletas, soportes y cargadores.

## 9. Correcciones propuestas

No se reescribe ninguna cifra de IC ni de los demás documentos. Lo siguiente es lo que se propone corregir y decide el propietario o quien mantenga cada archivo.

| N.º | Documento y fila | Qué dice | Qué se encontró | Propuesta |
|---|---|---|---|---|
| 1 | IC-3.2.9, iPhone usado | «Sin precio en el repositorio, NV» | Back Market muestra de 177 a 199 € reacondicionado (R) | Sustituir por un rango de 177 a 199 € (R) |
| 2 | IC-3.2.10 y `hardware.json`, tableta | Coste de ejemplo de 300 € (NV) y venta a 390 € | El único candidato con NFC y precio es Sunmi V3 MIX, 532,40 € (R). Con ese coste, la venta a 390 € sería con pérdida y la cuota de alquiler habría que recalcularla | Verificar un modelo con NFC, ficha oficial y precio antes de publicar la venta de la tableta; hasta entonces, el cliente trae la suya |
| 3 | `hardware.json`, PDA a 520 € y D-106 (400 € de coste) | La fórmula de venta usa un coste de 400 € (NV) | Zebra TC22 cuesta de 521,99 € sin IVA a 822,79 € con IVA (R); con accesorios, 584,99 € | Decidir si el catálogo ofrece la Zebra, y entonces recalcular la venta a margen del 30 % (de 760 a 970 €, según la versión), o una gama baja sin escáner dedicado |
| 4 | `hardware.json`, placa antimetal a 10,50 € y modelo 3 | Placa con soporte y QR; el modelo 3 de `CLAUDE.md` pide IP68 | Ninguna etiqueta NTAG 424 DNA con IP68 declarada (V, `3_placas_y_credenciales.md`); el disco es IP54. Con la cubierta estanca el coste sube de 4,25 a 13,25 € | No anunciar IP68. Añadir un artículo de exterior con su precio, o aceptar la placa de pared y la caja estanca en la instalación |
| 5 | IC-1.1 y `docs/ESTADO_Y_PENDIENTES.md`, línea 165 | IC da 49,90 € por una unidad del ACR1552U; el estado da 54,90 € y 49,90 € desde 10 unidades | Dos precios para la unidad suelta | Reconciliar en el pedido real: 49,90 € solo vale para 10 unidades en ShopNFC |
| 6 | IC-3.3.14, cinta VHB | 120 € por un rollo de 12 mm, de 100 a 150 € (R, paquete modelo C) | Parece alto para un rollo de ese ancho; el tamaño y el modelo del rollo no constan | Confirmar la referencia y el precio, o comprar tiras precortadas |
| 7 | IC-3.3.21, detector de cables | «No se debe taladrar sin él» | La guía de instalación fija con adhesivo y no taladra (`GUIA_DE_INSTALACION_Y_PRUEBAS.md`, A.3) | Separar el kit básico del completo, como en la sección 3.1 |
| 8 | `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 3, lector de provisión a 44,96 y 48,30 € | Precios de D-016 | IC usa 49,90 €; son lecturas de fechas distintas | Indicar la fecha de cada lectura |
| 9 | `hardware.json`, envío de 8 € por sede | Precio al cliente | El coste real de la mensajería no se ha consultado | Contrastarlo con un envío real antes de G3 |
| 10 | IC-4, kit de sede real | 346,67 €, de los cuales 312,40 € son ejemplos NV | Los consumibles y la formación se dejaban «sin precio» | Usar las secciones 3.2 y 6 como cifra de partida |

## 10. Lo que no pude comprobar

- Ningún precio de este documento es un presupuesto de proveedor. Los de listado de IC se leyeron el 29-11-2026 y pueden haber cambiado; los de Back Market, Bechtle, Bosch, PcComponentes, RS, Youget, LDLC y Codi-Tek son de extractos de buscador de hoy, sin IVA ni gastos de envío confirmados.
- Los costes de consumibles, formación, entrega, embalaje, herramientas básicas y accesorios son estimaciones del equipo (NV).
- El coste de la caja estanca de 9 € y su idoneidad para exterior.
- La versión de Android de fábrica y el soporte de la Zebra TC22, y que el NTAG 424 DNA se lea en ella.
- El precio vigente del Mac mini con M6 y que el Mac actual del propietario admita la versión de Xcode que pida Capacitor.
- Si un proveedor de soportes con la marca OpskrOn puede suministrar a pocas unidades.
- El coste real de envío y de las visitas de instalador.
- Que los chips lleguen con las claves de fábrica a cero (IC, sección 5).

## 11. Decisiones del propietario

1. Aprobar o cambiar el paquete 1 en su versión mínima o recomendada.
2. Decidir si se vende la tableta o solo se aceptan las del cliente hasta verificar un modelo con NFC (corrección 2).
3. Decidir el modelo de PDA del catálogo (corrección 3).
4. Decidir si hay oficina o almacén propio y quién es el segundo custodio y su sustituto (sección 2.5).
5. Decidir el kit del instalador: básico para pegar o completo para taladrar.
6. Decidir si el nivel de exteriores se ofrece sin IP68 (corrección 4).
7. Aprobar el envío de la ficha 5 de preguntas a los proveedores (IC, sección 6).
