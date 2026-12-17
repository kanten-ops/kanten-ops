#!/usr/bin/env python3
"""Pruebas de mutantes del catálogo de módulos y el alta de clientes (D-081 a D-087): cada mutante
rompe a propósito una regla de la migración y la prueba que le toca debe fallar. Un mutante que
sobrevive es una regla sin prueba. Los de MUTANTES se enfrentan a la suite pgTAP; los de
MUTANTES_GUION, que tocan la conversión de módulos heredados y las carreras entre dos sesiones, a
scripts/db-test-modulos.sh.

Uso: python3 scripts/db_mutantes_modulos.py [texto]   (filtra por nombre; necesita lo mismo que scripts/db-test.sh)
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MIG = "20261216000100_modulos_y_alta_cliente.sql"
MIG220 = "20261220000100_modulos_conocimiento_asistente_y_fijar_modulo.sql"
PRUEBAS220 = ["supabase/tests/database/06_modulos_y_alta_cliente.test.sql", "supabase/tests/database/07_conocimiento_y_asistente.test.sql",
              "supabase/tests/database/08_cobro_stripe.test.sql"]
PRUEBA = "supabase/tests/database/06_modulos_y_alta_cliente.test.sql"

PUERTAS = [
    ("l4.crear_cuadrante", "cuadrantes"), ("l4.poner_celda", "cuadrantes"), ("l4.quitar_celda", "cuadrantes"),
    ("l4.publicar_cuadrante", "cuadrantes"), ("l4.ofrecer_turno", "ofertas_turno"), ("l4.aceptar_oferta", "ofertas_turno"),
    ("l4.decidir_oferta", "ofertas_turno"), ("l4.asignar_saldo", "ausencias"), ("l4.solicitar_ausencia", "ausencias"),
    ("l4.decidir_ausencia", "ausencias"), ("l4.registrar_adjunto", "ausencias"), ("l1.emitir_pase", "pases_temporales"),
]

# (nombre, texto original, texto mutado). Cada original aparece una sola vez en la migración.
MUTANTES = [
    ("catálogo sin RLS", "alter table core.modulo_catalogo enable row level security;\n", ""),
    ("catálogo escribible por la API", "grant select on core.modulo_catalogo to authenticated;",
     "grant select, insert, update, delete on core.modulo_catalogo to authenticated;\n"
     "create policy modulo_catalogo_escribir on core.modulo_catalogo for all to authenticated using (true) with check (true);"),
    ("catálogo legible por anon", "grant select on core.modulo_catalogo to authenticated;",
     "grant select on core.modulo_catalogo to authenticated, anon;\ngrant usage on schema core to anon;"),
    ("modulo_tenant sin clave foránea al catálogo",
     "alter table core.modulo_tenant\n  add constraint modulo_tenant_modulo_fk foreign key (modulo) references core.modulo_catalogo (modulo)\n  on update restrict on delete restrict;",
     "alter table core.modulo_tenant add constraint modulo_tenant_modulo_fk check (modulo is not null) not valid;"),
    ("clave foránea sin validar", "  on update restrict on delete restrict;", "  on update restrict on delete restrict not valid;"),
    ("módulo activo sin mirar activo", "     where m.tenant_id = p_tenant and m.modulo = p_modulo and m.activo)",
     "     where m.tenant_id = p_tenant and m.modulo = p_modulo)"),
    ("módulo activo sin mirar el cliente", "     where m.tenant_id = p_tenant and m.modulo = p_modulo and m.activo)",
     "     where m.modulo = p_modulo and m.activo)"),
    ("módulo activo por defecto sin fila", "  select p_tenant is not null and exists (", "  select p_tenant is not null and not exists (select 1 from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo and not m.activo) or exists ("),
    ("puerta que no lanza", "    raise exception 'Módulo no contratado: %', coalesce(p_modulo, 'nulo')\n      using errcode = '42501', detail = 'modulo_no_contratado',\n            hint = 'La plataforma activa los módulos del cliente. Lo ya registrado se sigue pudiendo leer.';",
     "    null;"),
    ("puerta con otro código de error", "      using errcode = '42501', detail = 'modulo_no_contratado',", "      using errcode = '22023', detail = 'modulo_no_contratado',"),
    ("puerta sin detalle", "      using errcode = '42501', detail = 'modulo_no_contratado',", "      using errcode = '42501', detail = 'otro',"),
    ("variante con cliente ejecutable por la API", "grant execute on function app.modulo_activo(text) to authenticated;",
     "grant execute on function app.modulo_activo(text), app.modulo_activo_en(uuid, text) to authenticated;"),
    ("consulta del módulo ejecutable por anon", "grant execute on function app.modulo_activo(text) to authenticated;",
     "grant execute on function app.modulo_activo(text) to authenticated, anon;\ngrant usage on schema app to anon;"),
    ("placa: puerta también al revocar", "  if p_estado = 'activa' then\n    perform app.exigir_modulo('placas_nfc');\n  end if;",
     "  perform app.exigir_modulo('placas_nfc');"),
    ("placa: sin puerta al activar", "  if p_estado = 'activa' then\n    perform app.exigir_modulo('placas_nfc');\n  end if;", ""),
    ("superadmin sin segundo factor", " or not app.tiene_mfa()\n     or app.current_tenant_id() is not null", "\n     or app.current_tenant_id() is not null"),
    ("superadmin sin confirmar en la tabla de roles", " or not app.es_superadmin(v_user) then", " then"),
    ("superadmin solo por la tabla, sin mirar el claim", "  if v_user is null or not coalesce(app.current_rol() = 'superadmin', false) or", "  if v_user is null or"),
    ("superadmin con cliente en el claim", "     or app.current_tenant_id() is not null or", "     or"),
    ("alta: cualquier sesión", "  v_actor uuid := plataforma.exigir_superadmin();\n  v_nombre text", "  v_actor uuid := auth.uid();\n  v_nombre text"),
    ("alta: sin comprobar que la cuenta existe", "  if p_admin is null or not exists (select 1 from auth.users u where u.id = p_admin) then", "  if p_admin is null then"),
    ("alta: módulos fuera del catálogo ignorados", "  if v_fuera is not null then\n    raise exception 'Módulos fuera del catálogo: %', array_to_string(v_fuera, ', ') using errcode = '22023';\n  end if;",
     "  select coalesce(array_agg(m order by m), '{}') into v_modulos from unnest(v_modulos) m where exists (select 1 from core.modulo_catalogo c where c.modulo = m);"),
    ("alta: sin aceptación de condiciones", "  insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values (v_tenant, v_tos, p_admin);\n", ""),
    ("alta: aceptación a nombre del superadministrador", "values (v_tenant, v_tos, p_admin);", "values (v_tenant, v_tos, v_actor);"),
    ("alta: versión de condiciones sin recortar", "values (v_tenant, v_tos, p_admin);", "values (v_tenant, p_version_tos, p_admin);"),
    ("alta: referencia repetida admitida",
     [("  if exists (select 1 from plataforma.alta a where lower(a.referencia) = lower(v_ref)) then", "  if false then"),
      ("create unique index alta_referencia_unica on plataforma.alta (lower(referencia));", "create index alta_referencia_unica on plataforma.alta (lower(referencia));")], None),
    ("alta: referencia única solo con las mismas mayúsculas",
     [("  if exists (select 1 from plataforma.alta a where lower(a.referencia) = lower(v_ref)) then", "  if exists (select 1 from plataforma.alta a where a.referencia = v_ref) then"),
      ("create unique index alta_referencia_unica on plataforma.alta (lower(referencia));", "create unique index alta_referencia_unica on plataforma.alta (referencia);")], None),
    ("alta: sin guardar la referencia", "    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, v_ref);", "    null;"),
    ("alta: referencia guardada sin recortar", "    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, v_ref);",
     "    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, p_referencia);"),
    ("alta: sin detalle en la referencia repetida", "    raise exception 'Ya hay un cliente dado de alta con la referencia %', v_ref\n      using errcode = '23505', detail = 'referencia_de_alta_repetida';\n  end if;",
     "    raise exception 'Ya hay un cliente dado de alta con la referencia %', v_ref using errcode = '23505';\n  end if;"),
    ("alta: lista de módulos en dos dimensiones sin comprobar", "  if coalesce(array_ndims(p_modulos), 1) <> 1 or array_position(p_modulos, null) is not null then",
     "  if array_position(p_modulos, null) is not null then"),
    ("registro de altas sin RLS", "alter table plataforma.alta enable row level security;\n", ""),
    ("registro de altas legible por cualquier cliente", "  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));", "  using (true);"),
    ("registro de altas legible por cualquier rol del cliente", "  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));",
     "  using (app.en_mi_tenant(tenant_id) or app.soporte_abierto(tenant_id));"),
    ("registro de altas modificable", "create trigger solo_insercion_fila before update or delete on plataforma.alta\n  for each row execute function ledger.rechazar_modificacion();\n", ""),
    ("registro de altas escribible por la API", "grant select on plataforma.alta to authenticated;", "grant select, insert on plataforma.alta to authenticated;\ncreate policy alta_escribir on plataforma.alta for insert to authenticated with check (true);"),
    ("texto: caracteres de control y de dirección admitidos",
     "\n     or v ~ '[\\u0001-\\u001F\\u007F-\\u00A0\\u00AD\\u061C\\u1680\\u180E\\u2000-\\u200F\\u2028-\\u202F\\u205F-\\u206F\\u3000\\uFEFF\\uFFF9-\\uFFFB]' then", " then"),
    ("texto: solo caracteres de control ASCII",
     "'[\\u0001-\\u001F\\u007F-\\u00A0\\u00AD\\u061C\\u1680\\u180E\\u2000-\\u200F\\u2028-\\u202F\\u205F-\\u206F\\u3000\\uFEFF\\uFFF9-\\uFFFB]'", "'[\\u0001-\\u001F]'"),
    ("texto: sin recortar antes de medir", "  v text := btrim(p_texto, ' ');", "  v text := p_texto;"),
    ("texto: sin longitud máxima", "length(v) < p_min or length(v) > p_max", "length(v) < p_min"),
    ("oferta: aprobar sin exigir cuadrantes", "  if p_decision = 'aprobada' then\n    perform app.exigir_modulo('cuadrantes');\n  end if;\n", ""),
    ("oferta: exigir cuadrantes también para rechazar", "  if p_decision = 'aprobada' then\n    perform app.exigir_modulo('cuadrantes');\n  end if;\n", "  perform app.exigir_modulo('cuadrantes');\n"),
    ("vía sin firma leyendo la tabla de módulos por su cuenta", "  if app.modulo_activo_en(v_tenant, 'dispositivo_registrado_obligatorio') then",
     "  if exists (select 1 from core.modulo_tenant m where m.tenant_id = v_tenant and m.modulo = 'dispositivo_registrado_obligatorio' and m.activo) then"),
    ("vía sin firma sin la regla del dispositivo obligatorio", "  if app.modulo_activo_en(v_tenant, 'dispositivo_registrado_obligatorio') then", "  if false then"),
    ("conversión de heredados ejecutable por la API", "grant execute on function plataforma.desactivar_modulo(uuid, text, text) to authenticated;",
     "grant execute on function plataforma.desactivar_modulo(uuid, text, text), plataforma.migrar_modulos_heredados() to authenticated;"),
    ("alta: rol distinto de admin_tenant", "values (p_admin, v_tenant, 'admin_tenant');", "values (p_admin, v_tenant, 'supervisor');"),
    ("alta: módulos apagados", "select v_tenant, m, true from unnest(v_modulos) m;", "select v_tenant, m, false from unnest(v_modulos) m;"),
    ("alta: sin auditoría", "  perform ledger.registrar_auditoria(v_tenant, ledger.seudonimo_autor(v_tenant, v_actor),\n    'plataforma.alta_cliente',",
     "  perform pg_catalog.concat(v_tenant, ledger.seudonimo_autor(v_tenant, v_actor),\n    'plataforma.alta_cliente',"),
    ("alta: administrador en claro en la auditoría", "                       'admin', ledger.seudonimo_autor(v_tenant, p_admin),", "                       'admin', p_admin,"),
    ("alta: sin referencia obligatoria", "plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del alta')", "coalesce(btrim(p_referencia), '')"),
    ("alta: referencia de menos de tres caracteres", "plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del alta')", "plataforma.texto_limpio(p_referencia, 1, 200, 'Referencia del alta')"),
    ("módulo: sin auditar la orden que no cambia nada", "  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor),\n    case when p_activo",
     "  if coalesce(v_antes, false) <> p_activo then perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor),\n    case when p_activo"),
    ("función interna ejecutable por la API", "grant execute on function plataforma.desactivar_modulo(uuid, text, text) to authenticated;",
     "grant execute on function plataforma.desactivar_modulo(uuid, text, text), plataforma.fijar_modulo(uuid, text, boolean, text) to authenticated;"),
    ("operaciones de plataforma para anon", "grant usage on schema plataforma to authenticated;", "grant usage on schema plataforma to authenticated, anon;"),
]


# Migración 20261220: la ruta única de fijar_modulo, las puertas de conocimiento y asistente y el catálogo.
# Las pruebas que los matan son 06, 07 y 08; las carreras, scripts/db-test-modulos.sh.
MUTANTES_220 = [
    ("módulo: cualquier sesión lo cambia", "  v_actor uuid := plataforma.exigir_superadmin();\n  v_ref text := plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del cambio');",
     "  v_actor uuid := auth.uid();\n  v_ref text := plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del cambio');"),
    ("módulo: fuera del catálogo", "  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then", "  if p_modulo is null then"),
    ("módulo: sin auditoría del cambio", "    case when p_activo then p_origen || '.activar_modulo' else p_origen || '.desactivar_modulo' end,", "    'otra',"),
    ("módulo: apagar no apaga", "    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;", "    null;"),
    ("módulo: apaga en todos los clientes", "    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;",
     "    update core.modulo_tenant set activo = p_activo where modulo = p_modulo;"),
    ("módulo: sin referencia obligatoria", "plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del cambio')", "coalesce(btrim(p_referencia), '')"),
    ("catálogo sin el módulo del asistente", "  ('asistente_ia', 'Asistente de IA',", "  ('asistente_ia_otro', 'Asistente de IA',"),
    ("conocimiento: crear sin puerta", "declare\n  v_id uuid := nullif(p ->> 'id', '')::uuid;\nbegin\n  perform kb.puerta_modulo('base_conocimiento');", "declare\n  v_id uuid := nullif(p ->> 'id', '')::uuid;\nbegin"),
    ("conocimiento: copiar sin puerta", "begin\n  perform kb.puerta_modulo('base_conocimiento');\n  return kb.copiar_a_mi_empresa(p_id);", "begin\n  return kb.copiar_a_mi_empresa(p_id);"),
    ("conocimiento: puerta de otro módulo en el borrado", "begin\n  perform kb.puerta_modulo('base_conocimiento');\n  delete from kb.procedimiento", "begin\n  perform kb.puerta_modulo('asistente_ia');\n  delete from kb.procedimiento"),
    ("asistente: decidir sin puerta", "begin\n  perform kb.puerta_modulo('asistente_ia');\n  return (select to_jsonb(r)", "begin\n  return (select to_jsonb(r)"),
    ("asistente: correo sin puerta", "begin\n  perform kb.puerta_modulo('asistente_ia');\n  insert into avisos.config_correo", "begin\n  insert into avisos.config_correo"),
    ("asistente: el servicio registra sin mirar el módulo", "  perform app.exigir_modulo_en((p ->> 'tenant_id')::uuid, 'asistente_ia');\n  insert into asistente.registro", "  insert into asistente.registro"),
    ("asistente: el servicio propone sin mirar el módulo", "  perform app.exigir_modulo_en((p ->> 'tenant_id')::uuid, 'asistente_ia');\n  insert into asistente.propuesta", "  insert into asistente.propuesta"),
    ("puerta de conocimiento ejecutable sin sesión de cliente", "grant execute on function kb.puerta_modulo(text) to authenticated;", "grant execute on function kb.puerta_modulo(text) to authenticated, anon;"),
    ("cobro: no pasa por la ruta única", "$$ select plataforma.fijar_modulo_interno(p_tenant, p_modulo, p_activo, 'cobro', null::uuid, p_referencia) $$;", "$$ select 'sin_cambio'::text $$;"),
]
MUTANTES_220_GUION = [
    ("carrera: cambio concurrente de módulo con el error crudo", "values (p_tenant, p_modulo, p_activo);\n    exception when unique_violation then", "values (p_tenant, p_modulo, p_activo);\n    exception when division_by_zero then"),
    ("carrera: cambio concurrente de módulo con otro código", "        using errcode = '40001', detail = 'cambio_concurrente_de_modulo';", "        using errcode = '23505', detail = 'cambio_concurrente_de_modulo';"),
]


# Conversión de módulos heredados y carreras: se enfrentan a scripts/db-test-modulos.sh.
MUTANTES_GUION = [
    ("heredados: sin traducir nfc_placas", "case m.modulo when 'nfc_placas' then 'placas_nfc' when 'turnos' then 'cuadrantes' else m.modulo end as modulo",
     "case m.modulo when 'turnos' then 'cuadrantes' else m.modulo end as modulo"),
    ("heredados: sin traducir turnos", "case m.modulo when 'nfc_placas' then 'placas_nfc' when 'turnos' then 'cuadrantes' else m.modulo end as modulo",
     "case m.modulo when 'nfc_placas' then 'placas_nfc' else m.modulo end as modulo"),
    ("heredados: dos filas del mismo módulo, gana la apagada", "select f.modulo, bool_or(f.activo) as activo,", "select f.modulo, bool_and(f.activo) as activo,"),
    ("heredados: el uso no enciende nada", "             (coalesce(b.declarado, false) or b.usado\n", "             (coalesce(b.declarado, false)\n"),
    ("heredados: sin dar ofertas a quien tenía cuadrantes", "              or (b.modulo = 'ofertas_turno' and b.declarado is null\n", "              or (false and b.declarado is null\n"),
    ("heredados: todo encendido a todos", "       where b.declarado is not null or b.usado\n", "       where true or b.usado\n"),
    ("heredados: una fila apagada sin uso se enciende", "             (coalesce(b.declarado, false) or b.usado\n", "             (b.declarado is not null or b.usado\n"),
    ("heredados: las filas sin equivalente se quedan", "       where m.tenant_id = t.id and not exists (select 1 from core.modulo_catalogo c where c.modulo = m.modulo)\n      returning 1)",
     "       where false\n      returning 1)"),
    ("heredados: sin anotación de la conversión", "      perform ledger.registrar_auditoria(t.id, null, 'plataforma.migrar_modulos',", "      perform pg_catalog.concat(t.id, null, 'plataforma.migrar_modulos',"),
    ("heredados: anotación sin el estado anterior", "'plataforma.migrar_modulos', 'core.modulo_tenant', v_antes::text,", "'plataforma.migrar_modulos', 'core.modulo_tenant', null,"),
    ("heredados: anotación sin las bajas", "'bajas_sin_equivalente', v_bajas,", "'bajas_sin_equivalente', '{}'::jsonb,"),
    ("heredados: anotación sin los motivos", "jsonb_build_object('modulos', v_despues, 'motivos', v_motivos,", "jsonb_build_object('modulos', v_despues, 'motivos', '{}'::jsonb,"),
    ("heredados: se anota aunque no cambie nada", "    if v_antes <> v_despues then", "    if true then"),
    ("heredados: la migración no convierte", "  v jsonb := plataforma.migrar_modulos_heredados();", "  v jsonb := '{}';"),
    ("heredados: clave foránea sin validar", "  on update restrict on delete restrict;", "  on update restrict on delete restrict not valid;"),
    ("carrera: referencia repetida sin índice único", "create unique index alta_referencia_unica on plataforma.alta (lower(referencia));", "create index alta_referencia_unica on plataforma.alta (lower(referencia));"),
    ("carrera: referencia repetida con el error crudo", "    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, v_ref);\n  exception when unique_violation then",
     "    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, v_ref);\n  exception when division_by_zero then"),
    ("carrera: cuenta repetida con el error crudo", "values (p_admin, v_tenant, 'admin_tenant');\n  exception when unique_violation then", "values (p_admin, v_tenant, 'admin_tenant');\n  exception when division_by_zero then"),
]


def aplicar(origen: str, nombre: str, a, b) -> str:
    pares = a if isinstance(a, list) else [(a, b)]
    for x, y in pares:
        if origen.count(x) != 1:
            raise SystemExit(f"ERROR: el patrón del mutante «{nombre}» aparece {origen.count(x)} veces: {x[:60]!r}")
        origen = origen.replace(x, y)
    return origen


def sin_puerta(origen: str, funcion: str, modulo: str) -> tuple[str, str]:
    """Quita la puerta de una función concreta (la línea se repite, así que se localiza por función)."""
    ini = origen.index(f"create or replace function {funcion}(")
    linea = f"  perform app.exigir_modulo('{modulo}');\n"
    pos = origen.index(linea, ini)
    return origen[:pos] + origen[pos + len(linea):], f"sin puerta en {funcion}"


def main():
    origen = (REPO / "supabase/migrations" / MIG).read_text(encoding="utf-8")
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    casos = []
    for nombre, a, b in MUTANTES:
        casos.append((nombre, aplicar(origen, nombre, a, b), "pgtap", MIG))
    for funcion, modulo in PUERTAS:
        texto, nombre = sin_puerta(origen, funcion, modulo)
        casos.append((nombre, texto, "pgtap", MIG))
    for funcion in ("dispositivos.borde_provision_claves", "dispositivos.borde_provision_confirmar"):
        ini = origen.index(f"create or replace function {funcion}(")
        linea = "  perform app.exigir_modulo_en(ru.tenant_id, 'placas_nfc');\n"
        pos = origen.index(linea, ini)
        casos.append((f"sin puerta en {funcion}", origen[:pos] + origen[pos + len(linea):], "pgtap", MIG))
    for nombre, a, b in MUTANTES_GUION:
        casos.append((nombre, aplicar(origen, nombre, a, b), "guion", MIG))
    origen220 = (REPO / "supabase/migrations" / MIG220).read_text(encoding="utf-8")
    for nombre, a, b in MUTANTES_220:
        casos.append((nombre, aplicar(origen220, nombre, a, b), "pgtap220", MIG220))
    for nombre, a, b in MUTANTES_220_GUION:
        casos.append((nombre, aplicar(origen220, nombre, a, b), "guion", MIG220))
    casos = [c for c in casos if filtro in c[0]]
    vivos = []
    for nombre, texto, prueba, archivo in casos:
        with tempfile.TemporaryDirectory() as tmp:
            for f in (REPO / "supabase/migrations").glob("*.sql"):
                shutil.copy(f, tmp)
            (Path(tmp) / archivo).write_text(texto, encoding="utf-8")
            Path(tmp).chmod(0o755)
            for f in Path(tmp).iterdir():
                f.chmod(0o644)
            if prueba == "pgtap":
                orden = [str(REPO / "scripts/db-test.sh"), str(REPO / PRUEBA)]
            elif prueba == "pgtap220":
                orden = [str(REPO / "scripts/db-test.sh")] + [str(REPO / x) for x in PRUEBAS220]
            else:
                orden = [str(REPO / "scripts/db-test-modulos.sh")]
            r = subprocess.run(orden, env={"DB_TEST_MIGRACIONES": tmp, "PATH": "/usr/bin:/bin:/usr/local/bin"},
                               capture_output=True, text=True)
            fallos = [l for l in r.stdout.splitlines() if l.startswith("not ok")] + [l for l in r.stderr.splitlines() if l.startswith("FALLO")]
            muerto = r.returncode != 0
            print(f"{'muerto ' if muerto else 'VIVO   '} {nombre}: {len(fallos)} pruebas fallan", flush=True)
            if not muerto:
                vivos.append(nombre)
    print(f"{len(casos) - len(vivos)} de {len(casos)} mutantes detectados")
    return 1 if vivos else 0


if __name__ == "__main__":
    sys.exit(main())
