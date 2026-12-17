# Estado del bloque HORAS (parte de horas por cliente y rentabilidad)

Migración `20270104000100_horas_por_cliente.sql`, prueba `supabase/tests/database/17_horas.test.sql`, módulo `rentabilidad`, decisiones D-HOR-1 a D-HOR-17.

Hecho: clientes y servicios, imputación desde fichajes y turnos, corrección documentada reversible, coste por hora, tarifas por hora o fijas, facturado por mes, informe por cliente, servicio, sede, mes y persona, desviación con umbral, coste frente a ventas, Excel y PDF, permisos de dinero por rol, cuatro pantallas de consola y el menú.

Pendiente (D-HOR-17): validación del parte por un responsable, parte que rellena la persona, importación de costes desde Excel en pantalla, recargos de convenio en el coste, pruebas contra el servicio alojado y en móvil real.

Recorrido de navegador: `scripts/e2e/horas/entorno.sh` y `scripts/e2e/horas/recorrido.mjs` (puertos 3721, 54721 y 55460).
