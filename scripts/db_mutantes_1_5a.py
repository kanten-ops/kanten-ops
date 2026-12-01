#!/usr/bin/env python3
"""Pruebas de mutantes de la subetapa 1.5a: cada mutante rompe a propósito una regla de la migración
de flujos de L1 y la suite pgTAP debe fallar. Un mutante que sobrevive es una regla sin prueba.

Uso: python3 scripts/db_mutantes_1_5a.py [texto]   (filtra por nombre; necesita lo mismo que scripts/db-test.sh)
"""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MIG = "20261202000100_flujos_l1.sql"

MUTANTES = [
    # Política en tres niveles
    ("suelo mínimo sin comprobar", "if p_spec ? 'min' and n < (p_spec ->> 'min')::numeric then\n        return 'por_debajo_del_suelo';",
     "if false then\n        return 'por_debajo_del_suelo';"),
    ("fijo de plataforma modificable", "elsif spec ->> 'nivel_minimo' = 'plataforma' then\n      e := e || (k || ': fijo_en_plataforma');",
     "elsif false then\n      e := e || (k || ': fijo_en_plataforma');"),
    ("valor prohibido admitido", "        return 'valor_prohibido';", "        null;"),
    ("sede sin delegación",
     "elsif p_nivel = 'sede' and (spec ->> 'nivel_minimo' <> 'sede' or not k = any (coalesce(p_delegables, '{}'))) then",
     "elsif false then"),
    ("resolución sin suelo de plataforma", "if v_suelo is distinct from v then", "if false then"),
    ("resolución ignora la delegación del cliente",
     "if spec ->> 'nivel_minimo' = 'sede' and k = any (v_deleg) and coalesce(s.documento -> 'valores' ? k, false) then",
     "if coalesce(s.documento -> 'valores' ? k, false) then"),
    ("vigencia retroactiva admitida", "if v_desde < now() then", "if false then"),
    ("sin tope de profundidad", "or l1.profundidad(p_documento, 6) > 6 then", "or false then"),
    ("esquema sin propiedades adicionales", "elsif p_esq ? 'additionalProperties' then", "elsif false then"),
    ("vigente por número y no por fecha",
     "and (p_plantilla is null or v.plantilla = p_plantilla) and v.valid_from <= p_en",
     "and (p_plantilla is null or v.plantilla = p_plantilla)"),
    ("política de otro cliente legible",
     "using ((tenant_id is null and app.current_tenant_id() is not null) or app.en_mi_tenant(tenant_id)",
     "using (true or (tenant_id is null and app.current_tenant_id() is not null) or app.en_mi_tenant(tenant_id)"),
    # Sesión y ámbito
    ("rol sin confirmar contra la tabla", "  if not found then\n    raise exception 'El rol del usuario ya no está vigente'",
     "  if false then\n    raise exception 'El rol del usuario ya no está vigente'"),
    ("operario actúa sobre otra persona", "if s.rol = 'operario' and w.user_id is distinct from s.usuario then\n    raise exception 'Un operario solo actúa sobre sí mismo'",
     "if false then\n    raise exception 'Un operario solo actúa sobre sí mismo'"),
    ("dispatcher escribe", "elsif s.rol = 'dispatcher' and p_escribe then", "elsif false then"),
    # Jornada
    ("doble toque no detectado", "if extract(epoch from e.t - ab.t) <= l1.num(v_pol, 'doble_toque_s') then", "if false then"),
    ("registro corto como jornada válida", "when v_dur < l1.num(v_pol, 'duracion_minima_valida_s') then 'sospechosa_corta'",
     "when false then 'sospechosa_corta'"),
    ("salida automática como fichaje", "tr.estado := case when e.automatica then 'cierre_automatico'",
     "tr.estado := case when false then 'cierre_automatico'"),
    ("cierre automático con autor", "'cierre_automatico', tr.entrada_event_id, null);", "'cierre_automatico', tr.entrada_event_id, tr.entrada_event_id);"),
    ("regreso ignorado en la eventualidad", "where x.clase = 'entrada' and x.t > r.t_wall)", "where false)"),
    ("fuera de pase computa", "tr.computa := tr.estado = 'valida' and not ('fuera_de_pase' = any (tr.marcas));",
     "tr.computa := tr.estado = 'valida';"),
    ("anulación sin efecto", "and ev.event_id not in (select s.id from sustituidos s)", "and true"),
    # Correcciones
    ("propuesta autoaprobada", "if c.propuesta_por = s.actor then", "if false then"),
    ("revisión de la propia jornada", "if w.user_id = s.usuario then\n    return l1.rechazo(s.tenant, 'correccion_revision_propia'",
     "if false then\n    return l1.rechazo(s.tenant, 'correccion_revision_propia'"),
    ("umbral de antigüedad sin administrador",
     "and not (s.rol = 'admin_tenant' and s.mfa) then\n    return l1.rechazo(s.tenant, 'correccion_requiere_administrador'",
     "and false then\n    return l1.rechazo(s.tenant, 'correccion_requiere_administrador'"),
    ("corrección sin referencia al original", "'correccion.' || c.tipo, v_t, 'correccion', c.event_ref, s.actor);",
     "'correccion.' || c.tipo, v_t, 'correccion', null, s.actor);"),
    # Pases
    ("pase de más de 24 horas", "if p_horas is null or p_horas < 1 or p_horas > 24 then", "if p_horas is null or p_horas < 1 then"),
    ("caducidad ampliable sin pase", "if v_max is not null and (new.caduca_en is null or new.caduca_en > v_max) then", "if false then"),
    # Ausencias
    ("indisponibilidad consume saldo", "'no_disponible' else p_categoria end, 0, v_id, s.actor);",
     "'vacaciones' else p_categoria end, -1, v_id, s.actor);"),
    ("aprobación sin saldo suficiente", "if v_saldo < a.dias then", "if false then"),
    ("ausencia autoaprobada", "if a.creada_por = s.actor or w.user_id = s.usuario then", "if false then"),
    ("hash de ausencias sin la cantidad", " || ledger.campo(p_cantidad::numeric(7, 2)::text)", ""),
    ("adjunto visible para cualquier rol", "and (app.soy_admin_con_mfa()", "and (true or app.soy_admin_con_mfa()"),
    # Cuadrantes y ofertas
    ("borrador visible para la persona",
     "create policy celda_borrador_leer on l4.celda_borrador for select to authenticated\n  using (app.en_mi_tenant(tenant_id)\n         and (app.current_rol()",
     "create policy celda_borrador_leer on l4.celda_borrador for select to authenticated\n  using (app.en_mi_tenant(tenant_id)\n         and (true or app.current_rol()"),
    ("versiones antiguas visibles para la persona", "(app.current_rol() = 'operario' and l4.es_vigente(tenant_id, cuadrante_id, numero)",
     "(app.current_rol() = 'operario'"),
    ("publicación sin evento de auditoría", "perform ledger.registrar_auditoria(p_tenant, p_actor, 'cuadrante.' || p_origen,",
     "perform concat(p_tenant, p_actor, 'cuadrante.' || p_origen,"),
    ("versión de cuadrante sin encadenar", "values (p_tenant, p_cuadrante, v_num, p_origen, p_actor, v_t, v_n, v_prev, v_hash);",
     "values (p_tenant, p_cuadrante, v_num, p_origen, p_actor, v_t, v_n, v_hash, v_hash);"),
    ("descanso entre jornadas sin comprobar", "and r.inicio - v_ant_fin < make_interval(hours => v_h::int) then", "and false then"),
    ("aceptación sin comprobar el descanso", "  if not (v_chk ->> 'ok')::boolean then\n    insert into l4.oferta_estado",
     "  if false then\n    insert into l4.oferta_estado"),
]


def main():
    origen = (REPO / "supabase/migrations" / MIG).read_text(encoding="utf-8")
    vivos = []
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    for nombre, a, b in [m for m in MUTANTES if filtro in m[0]]:
        if origen.count(a) != 1:
            print(f"ERROR: el patrón del mutante «{nombre}» aparece {origen.count(a)} veces")
            return 2
        with tempfile.TemporaryDirectory() as tmp:
            for f in (REPO / "supabase/migrations").glob("*.sql"):
                shutil.copy(f, tmp)
            (Path(tmp) / MIG).write_text(origen.replace(a, b), encoding="utf-8")
            Path(tmp).chmod(0o755)
            for f in Path(tmp).iterdir():
                f.chmod(0o644)
            r = subprocess.run([str(REPO / "scripts/db-test.sh"), str(REPO / "supabase/tests/database/05_flujos_l1.test.sql")],
                               env={"DB_TEST_MIGRACIONES": tmp, "PATH": "/usr/bin:/bin:/usr/local/bin"},
                               capture_output=True, text=True)
            fallos = [l for l in r.stdout.splitlines() if l.startswith("not ok")]
            muerto = r.returncode != 0
            print(f"{'muerto ' if muerto else 'VIVO   '} {nombre}: {len(fallos)} pruebas fallan")
            if not muerto:
                vivos.append(nombre)
    total = len([m for m in MUTANTES if filtro in m[0]])
    print(f"{total - len(vivos)} de {total} mutantes detectados")
    return 1 if vivos else 0


if __name__ == "__main__":
    sys.exit(main())
