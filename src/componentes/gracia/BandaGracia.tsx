"use client";

// Banda de cuenta atrás del periodo de gracia, para el administrador de la empresa: arriba de la consola y de la app. Solo aparece con la
// gracia en curso o vencida, enlaza con el acta y no bloquea nada por sí sola (la puerta la pone el servidor). Para el lector de pantalla
// anuncia el tiempo restante por minutos y no por segundos.
import Link from "next/link";
import Alerta from "@/componentes/ui/Alerta";
import { useSesionLista } from "@/lib/sesion";
import { describirCuentaAtras, formatearCuentaAtras, gravedad, hayBanda, textoBanda, tramoDe } from "@/gracia/logica";
import { useGracia } from "./useGracia";

export default function BandaGracia({ compacta = false }: { compacta?: boolean }) {
  const { perfil } = useSesionLista();
  if (perfil.rol !== "admin_tenant") return null;
  return <BandaInterna compacta={compacta} />;
}

function BandaInterna({ compacta }: { compacta: boolean }) {
  const { resumen, segundos } = useGracia();
  if (!resumen || !hayBanda(resumen.estado)) return null;
  const tramo = resumen.estado === "en_gracia" ? tramoDe(segundos) : null;
  const sinLeer = resumen.avisos.filter((a) => a.leido_en === null).length;
  const vencida = resumen.estado === "vencida";
  return (
    <div className={compacta ? "" : "mb-4"} data-testid="banda-gracia" data-estado={resumen.estado} data-tramo={tramo ?? ""}>
      <Alerta tipo={gravedad(resumen.estado, tramo)}>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="solo-lector">{textoBanda(resumen.estado, describirCuentaAtras(segundos))}</span>
          <span aria-hidden="true">{vencida ? textoBanda("vencida", "") : "Periodo de gracia: todo lo contratado funciona."}</span>
          {vencida ? null : (
            <strong className="tabular-nums" aria-hidden="true" data-testid="cuenta-atras-banda">{formatearCuentaAtras(segundos)}</strong>
          )}
          {sinLeer > 0 ? <span className="text-[13px]" data-testid="avisos-sin-leer">{sinLeer} {sinLeer === 1 ? "aviso sin leer" : "avisos sin leer"}</span> : null}
          <Link href="/consola/gracia" className="font-semibold underline underline-offset-2" data-testid="enlace-gracia">{vencida ? "Confirmar el acta" : "Ver el acta y el estado"}</Link>
        </span>
      </Alerta>
    </div>
  );
}
