"use client";

// Mensajes del dispatcher: los canales de equipo y los mensajes directos son los mismos que los del móvil (misma cola cifrada, mismos
// canales, mismas reglas de lectura). La consola solo les da una pantalla grande; el dispatcher no tiene ficha de trabajador y no
// entra en la app, así que esta es su forma de hablar con el turno.
import AppChat from "@/componentes/equipo/AppChat";
import { ProveedorEquipo } from "@/componentes/equipo/ProveedorEquipo";
import { useSesionLista } from "@/lib/sesion";
import { MarcoCoordinacion, SinModulo } from "./MarcoCoordinacion";

export default function MensajesCoordinacion() {
  const { perfil } = useSesionLista();
  const conModulo = perfil.modulos.includes("equipo");
  return (
    <MarcoCoordinacion activa="/consola/coordinacion/mensajes" titulo="Mensajes" testid="coordinacion-mensajes"
      descripcion="Canales de la empresa y mensajes directos con las personas del turno. Si no hay red, el mensaje queda guardado y se envía al volver.">
      {!conModulo ? <SinModulo nombre="El chat de equipo" /> : (
        <ProveedorEquipo>
          <div className="max-w-[760px]" data-testid="chat-coordinacion"><AppChat /></div>
        </ProveedorEquipo>
      )}
    </MarcoCoordinacion>
  );
}
