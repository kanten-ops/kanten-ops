-- La instalación va incluida con el pago anual y con el trienal (decisión del propietario). Qué paquetes bonifica cada modalidad es un
-- dato versionado, no código: cobro.modalidad_instalacion_incluida. Con el pago anual se bonifica la instalación guiada (149 € hasta 20
-- trabajadores y 2 € por cada adicional); con el trienal, la guiada y la completa (399 € hasta 50 trabajadores). En mensual se cobra como
-- antes. El cobro único en Stripe desaparece cuando el paquete está bonificado: el pedido no lleva línea de instalación.

create table cobro.modalidad_instalacion_incluida (
  modalidad text not null references cobro.modalidad (id),
  paquete text not null references cobro.paquete_instalacion (id),
  primary key (modalidad, paquete)
);
insert into cobro.modalidad_instalacion_incluida (modalidad, paquete) values
  ('anual', 'guiada'),
  ('trienal', 'guiada'),
  ('trienal', 'completa');
update cobro.modalidad set descripcion = 'Se pagan 10 meses por 12, en una sola factura al año. La instalación guiada va incluida.' where id = 'anual';
update cobro.modalidad set descripcion = '25 % de descuento sobre doce meses por tres años, en un único pago. Cubre el número de trabajadores contratado. Las instalaciones guiada y completa van incluidas.' where id = 'trienal';

alter table cobro.modalidad_instalacion_incluida enable row level security;
create policy modalidad_instalacion_incluida_leer on cobro.modalidad_instalacion_incluida for select to authenticated using (true);
revoke all on cobro.modalidad_instalacion_incluida from public, anon, authenticated, service_role;
grant select on cobro.modalidad_instalacion_incluida to authenticated;
