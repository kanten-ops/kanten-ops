-- Sin permanencias en ninguna modalidad de la suscripción (D-119, decisión del propietario del 20-12-2026).
-- Fuentes: docs/REGISTRO_DE_DECISIONES.md (D-119) y el Reglamento (UE) 2023/2854 (Reglamento de Datos), aplicable desde el
-- 12-1-2027: sin costes de cambio de proveedor y con un preaviso de salida de dos meses como máximo.
--
-- Qué hace:
--  1. La permanencia por plan y modalidad (cobro.modalidad_plan.permanencia_meses) pasa a 0 en todas las filas. La columna, su
--     restricción y los mecanismos que la aplican (aplicar_evento, cambiar de plan, cancelar) se conservan como capacidad
--     apagada: con 0 la fecha de permanencia de una suscripción nueva es nula y nada bloquea bajar de plan ni cancelar.
--  2. La columna obsoleta cobro.modalidad.permanencia_meses también queda a 0 (no se lee, pero no debe contradecir al dato vigente).
--  3. El texto de la modalidad mensual deja de hablar de contrato mínimo.
--  4. Las suscripciones que ya guardaran una fecha de permanencia la pierden (permanencia_hasta pasa a nula): ninguna persona
--     administradora queda bloqueada por una permanencia que ya no existe. No se borra ninguna fila. Una baja ya programada
--     en Stripe con cancel_at se conserva y se puede reanudar desde la pantalla de facturación.
--  5. Los prepagos anual y trienal no son permanencia: son una forma de pago con descuento y no se tocan.
-- El mismo dato vive en supabase/functions/_shared/cobro/datos_cobro.json y sitio/src/datos/precios.json; la prueba
-- supabase/tests/database/19_cobro_datos.test.sql y supabase/functions/_shared/cobro/catalogo.test.ts las mantienen sincronizadas.
-- La salida del alquiler de equipos (24 o 36 meses) queda fuera de esta migración: espera una decisión aparte del propietario.

update cobro.modalidad_plan
   set permanencia_meses = 0
 where permanencia_meses <> 0;

update cobro.modalidad
   set permanencia_meses = 0
 where permanencia_meses <> 0;

update cobro.modalidad
   set descripcion = 'Autogestionada y sin instalación. Sin permanencia: cancelas cuando quieras y la baja se aplica al final del periodo ya pagado.'
 where id = 'mensual';

update cobro.suscripcion
   set permanencia_hasta = null
 where permanencia_hasta is not null;

comment on column cobro.modalidad_plan.permanencia_meses is 'Meses de permanencia por plan y modalidad. D-119: vale 0 en todas las modalidades (configuración declarativa); el mecanismo que la aplica queda como capacidad apagada y reactivarla es una decisión del propietario.';
comment on column cobro.suscripcion.permanencia_hasta is 'Fin de la permanencia de la suscripción. D-119: siempre nula, porque ninguna modalidad tiene permanencia; la columna se conserva como capacidad apagada.';
