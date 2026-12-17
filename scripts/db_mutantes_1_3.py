#!/usr/bin/env python3
"""Pruebas de mutantes de la subetapa 1.3: cada mutante rompe a propósito una regla de la migración
de dispositivos y la suite pgTAP debe fallar. Un mutante que sobrevive es una regla sin prueba.

Uso: python3 scripts/db_mutantes_1_3.py [texto]   (filtra por nombre; necesita lo mismo que scripts/db-test.sh)
"""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MIG = "20261201000100_dispositivos.sql"

MUTANTES = [
    ("MAC de placa sin comprobar",
     "if dispositivos.iguales(v_mac, dispositivos.sdm_mac(dispositivos.k_placa(v_m, v_uid, p.epoca, 2), v_uid, v_ctr, ''::bytea)) then",
     "if true then"),
    ("contador repetido aceptado",
     "if exists (select 1 from dispositivos.lectura_placa l where l.tenant_id = d.tenant_id and l.placa_id = p.id",
     "if false and exists (select 1 from dispositivos.lectura_placa l where l.tenant_id = d.tenant_id and l.placa_id = p.id"),
    ("contador menor aceptado sin retener",
     "if p.contador_max is not null and v_sdm.o_contador < p.contador_max then", "if false then"),
    ("dispositivo revocado aceptado", "  if d.estado = 'revocado' then\n    if c.t_wall", "  if false then\n    if c.t_wall"),
    ("huella de la clave sin comprobar",
     "if not found or d.huella <> p_huella or ru.tenant_id is distinct from d.tenant_id then",
     "if not found or ru.tenant_id is distinct from d.tenant_id then"),
    ("derivación sin época", "p_uid || int4send(p_epoca)", "p_uid || int4send(1)"),
    ("CMAC con K2 en bloque completo",
     "ultimo := dispositivos.xor(substr(p_m, (n - 1) * 16 + 1, 16), k1);",
     "ultimo := dispositivos.xor(substr(p_m, (n - 1) * 16 + 1, 16), k2);"),
    ("vía sin firma admite dispositivos registrados",
     "if exists (select 1 from dispositivos.dispositivo d where d.tenant_id = v_tenant and d.id = c.device_id) then",
     "if false then"),
    ("vía sin firma admite mensajes de placa", "  if p_contenido::jsonb ? 'sdm' then\n    raise", "  if false then\n    raise"),
    ("revisión de un retenido propio",
     "if r.actor is not distinct from ledger.seudonimo_autor(r.tenant_id, auth.uid(), false) then", "if false then"),
    ("código de alta reutilizable", "if c.usado_en is not null or c.caduca_en", "if c.caduca_en"),
    ("código de alta sin tope de intentos",
     "c.caduca_en <= clock_timestamp() or c.intentos_fallidos >= 5 then", "c.caduca_en <= clock_timestamp() then"),
    ("política de dispositivos abierta",
     "create policy dispositivo_leer on dispositivos.dispositivo for select to authenticated\n  using (app.en_mi_tenant(tenant_id)\n",
     "create policy dispositivo_leer on dispositivos.dispositivo for select to authenticated\n  using (true or app.en_mi_tenant(tenant_id)\n"),
    ("firma marcada como no verificada",
     "v_res := ledger.ingerir(d.tenant_id, p_contenido, p_firma, 'ecdsa-p256-sha256', true, v_actor);",
     "v_res := ledger.ingerir(d.tenant_id, p_contenido, p_firma, 'ecdsa-p256-sha256', false, v_actor);"),
    ("placa en reserva autentica", "when 'reserva' then 'placa_en_reserva'", "when 'reserva' then 'valido'"),
    ("reprovisión sin subir la época", "else p.epoca + 1 end", "else p.epoca end"),
    ("sin límite de ritmo", "elsif d.ventana_n >= 60 then", "elsif false then"),
    ("envoltura sin comprobar la etiqueta",
     "if not dispositivos.iguales(r.etiqueta, dispositivos.etiqueta_envoltura(v_kek, p_tenant, p_version, r.iv, r.cifrada)) then",
     "if false then"),
    ("salto de contador sin marca", "v_sdm.o_contador - p.contador_max > 50 then", "v_sdm.o_contador - p.contador_max > 100000000 then"),
    ("móvil personal usable por otra cuenta",
     "if d.usuario_id is not null and d.usuario_id is distinct from p_usuario then", "if false then"),
    ("canje de código sin cuenta nombrada",
     "if c.usuario_id is not null and c.usuario_id is distinct from p_usuario then", "if false then"),
    ("UID retirado reprovisionable",
     "if p.tenant_id <> ru.tenant_id or p.estado in ('revocada', 'retirada') then", "if p.tenant_id <> ru.tenant_id then"),
    ("lecturas de placa modificables",
     "create trigger solo_insercion_fila before update or delete on dispositivos.lectura_placa\n  for each row execute function dispositivos.rechazar_modificacion();",
     ""),
    # Correcciones de la revisión de seguridad (D-071).
    ("A1: retenido descartado contesta retenido para siempre", "if v_ret.estado = 'descartado' then", "if false then"),
    ("A2: ritmo excedido como rechazo definitivo",
     "return jsonb_build_object('estado', 'reintentar', 'motivo', 'ritmo_excedido',",
     "return jsonb_build_object('estado', 'rechazado', 'motivo', 'ritmo_excedido',"),
    ("A3: errores del libro salen como excepción",
     "exception when sqlstate '22023' or sqlstate '42501' then\n    get stacked",
     "exception when sqlstate 'P9999' then\n    get stacked"),
    ("A3: trabajador desconocido sin rechazo propio",
     "return jsonb_build_object('estado', 'rechazado', 'motivo', 'trabajador_desconocido');", "null;"),
    ("A3: zona ajena sin rechazo propio", "if not v_zona_ok and not (j ? 'sdm') then", "if false then"),
    ("M2: sin tope de retenidos", ") >= c_tope_retenidos then", ") >= 1000000 then"),
    ("M4: placa de otra sede aceptada",
     "if v_sede_placa is not null and w.sede_id is not null and v_sede_placa <> w.sede_id then", "if false then"),
    ("M1: valor aleatorio repetible", "  if n = 0 then\n    perform ledger.registrar_rechazo(p_tenant, 'nonce_repetido',",
     "  if false then\n    perform ledger.registrar_rechazo(p_tenant, 'nonce_repetido',"),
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
            # Una migración posterior que redefine la función (D-082 copia las funciones con puerta) lleva el
            # mismo texto: el mutante se aplica también ahí, o la copia posterior lo taparía.
            for f in sorted(Path(tmp).glob("*.sql")):
                if f.name > MIG and a in f.read_text(encoding="utf-8"):
                    f.write_text(f.read_text(encoding="utf-8").replace(a, b), encoding="utf-8")
            Path(tmp).chmod(0o755)
            for f in Path(tmp).iterdir():
                f.chmod(0o644)
            r = subprocess.run([str(REPO / "scripts/db-test.sh")], env={"DB_TEST_MIGRACIONES": tmp, "PATH": "/usr/bin:/bin:/usr/local/bin"},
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
