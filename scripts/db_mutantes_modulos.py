#!/usr/bin/env python3
"""Pruebas de mutantes del catálogo de módulos y el alta de clientes (D-081 a D-084): cada mutante
rompe a propósito una regla de la migración y la suite pgTAP debe fallar. Un mutante que sobrevive
es una regla sin prueba.

Uso: python3 scripts/db_mutantes_modulos.py [texto]   (filtra por nombre; necesita lo mismo que scripts/db-test.sh)
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MIG = "20261216000100_modulos_y_alta_cliente.sql"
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
     "alter table core.modulo_tenant\n  add constraint modulo_tenant_modulo_fk foreign key (modulo) references core.modulo_catalogo (modulo)\n  on update restrict on delete restrict not valid;",
     "alter table core.modulo_tenant add constraint modulo_tenant_modulo_fk check (modulo is not null) not valid;"),
    ("clave foránea sin validar", "    alter table core.modulo_tenant validate constraint modulo_tenant_modulo_fk;", "    null;"),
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
    ("alta: cualquier sesión", "  v_actor uuid := plataforma.exigir_superadmin();\n  v_tenant uuid;", "  v_actor uuid := auth.uid();\n  v_tenant uuid;"),
    ("alta: sin comprobar que la cuenta existe", "  if p_admin is null or not exists (select 1 from auth.users u where u.id = p_admin) then", "  if p_admin is null then"),
    ("alta: módulos fuera del catálogo ignorados", "  if v_fuera is not null then\n    raise exception 'Módulos fuera del catálogo: %', array_to_string(v_fuera, ', ') using errcode = '22023';\n  end if;",
     "  select coalesce(array_agg(m order by m), '{}') into v_modulos from unnest(v_modulos) m where exists (select 1 from core.modulo_catalogo c where c.modulo = m);"),
    ("alta: sin aceptación de condiciones", "  insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values (v_tenant, p_version_tos, p_admin);\n", ""),
    ("alta: aceptación a nombre del superadministrador", "values (v_tenant, p_version_tos, p_admin);", "values (v_tenant, p_version_tos, v_actor);"),
    ("alta: rol distinto de admin_tenant", "values (p_admin, v_tenant, 'admin_tenant');", "values (p_admin, v_tenant, 'supervisor');"),
    ("alta: módulos apagados", "select v_tenant, m, true from unnest(v_modulos) m;", "select v_tenant, m, false from unnest(v_modulos) m;"),
    ("alta: sin auditoría", "  perform ledger.registrar_auditoria(v_tenant, ledger.seudonimo_autor(v_tenant, v_actor),\n    'plataforma.alta_cliente',",
     "  perform pg_catalog.concat(v_tenant, ledger.seudonimo_autor(v_tenant, v_actor),\n    'plataforma.alta_cliente',"),
    ("alta: administrador en claro en la auditoría", "                       'admin', ledger.seudonimo_autor(v_tenant, p_admin),", "                       'admin', p_admin,"),
    ("alta: sin referencia obligatoria", "  if p_referencia is null or length(btrim(p_referencia)) < 3 or length(p_referencia) > 200 then\n    raise exception 'Referencia del alta no válida'",
     "  if false then\n    raise exception 'Referencia del alta no válida'"),
    ("módulo: cualquier sesión lo cambia", "  v_actor uuid := plataforma.exigir_superadmin();\n  v_antes boolean;", "  v_actor uuid := auth.uid();\n  v_antes boolean;"),
    ("módulo: fuera del catálogo", "  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then", "  if p_modulo is null then"),
    ("módulo: sin auditoría del cambio", "    case when p_activo then 'plataforma.activar_modulo' else 'plataforma.desactivar_modulo' end,", "    'otra',"),
    ("módulo: sin auditar la orden que no cambia nada", "  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor),\n    case when p_activo",
     "  if coalesce(v_antes, false) <> p_activo then perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor),\n    case when p_activo"),
    ("módulo: apagar no apaga", "    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;", "    null;"),
    ("módulo: apaga en todos los clientes", "    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;",
     "    update core.modulo_tenant set activo = p_activo where modulo = p_modulo;"),
    ("módulo: sin referencia obligatoria", "    raise exception 'Referencia del cambio no válida'", "    null; elsif false then raise exception 'Referencia del cambio no válida'"),
    ("función interna ejecutable por la API", "grant execute on function plataforma.desactivar_modulo(uuid, text, text) to authenticated;",
     "grant execute on function plataforma.desactivar_modulo(uuid, text, text), plataforma.fijar_modulo(uuid, text, boolean, text) to authenticated;"),
    ("operaciones de plataforma para anon", "grant usage on schema plataforma to authenticated;", "grant usage on schema plataforma to authenticated, anon;"),
]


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
        if origen.count(a) != 1:
            print(f"ERROR: el patrón del mutante «{nombre}» aparece {origen.count(a)} veces")
            return 2
        casos.append((nombre, origen.replace(a, b)))
    for funcion, modulo in PUERTAS:
        texto, nombre = sin_puerta(origen, funcion, modulo)
        casos.append((nombre, texto))
    for funcion in ("dispositivos.borde_provision_claves", "dispositivos.borde_provision_confirmar"):
        ini = origen.index(f"create or replace function {funcion}(")
        linea = "  perform app.exigir_modulo_en(ru.tenant_id, 'placas_nfc');\n"
        pos = origen.index(linea, ini)
        casos.append((f"sin puerta en {funcion}", origen[:pos] + origen[pos + len(linea):]))
    casos = [c for c in casos if filtro in c[0]]
    vivos = []
    for nombre, texto in casos:
        with tempfile.TemporaryDirectory() as tmp:
            for f in (REPO / "supabase/migrations").glob("*.sql"):
                shutil.copy(f, tmp)
            (Path(tmp) / MIG).write_text(texto, encoding="utf-8")
            Path(tmp).chmod(0o755)
            for f in Path(tmp).iterdir():
                f.chmod(0o644)
            r = subprocess.run([str(REPO / "scripts/db-test.sh"), str(REPO / PRUEBA)],
                               env={"DB_TEST_MIGRACIONES": tmp, "PATH": "/usr/bin:/bin:/usr/local/bin"},
                               capture_output=True, text=True)
            fallos = [l for l in r.stdout.splitlines() if l.startswith("not ok")]
            muerto = r.returncode != 0
            print(f"{'muerto ' if muerto else 'VIVO   '} {nombre}: {len(fallos)} pruebas fallan", flush=True)
            if not muerto:
                vivos.append(nombre)
    print(f"{len(casos) - len(vivos)} de {len(casos)} mutantes detectados")
    return 1 if vivos else 0


if __name__ == "__main__":
    sys.exit(main())
