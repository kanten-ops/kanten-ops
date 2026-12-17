import Link from "next/link";
import type { Rol } from "../../lib/tipos";
import Aviso from "./Aviso";

/** Pantalla de una función cuyo módulo no está contratado: lo dice y, al administrador, le lleva a Facturación. */
export default function ModuloNoContratado({ nombre, rol }: { nombre: string; rol: Rol }) {
  return (
    <div className="pila" data-testid="modulo-no-contratado" style={{ maxWidth: 640 }}>
      <Aviso tipo="aviso">
        <strong>{nombre}</strong> no está contratado en tu empresa.{" "}
        {rol === "admin_tenant" ? "Puedes activarlo en Facturación." : "Pídele al administrador que lo active."}
      </Aviso>
      {rol === "admin_tenant" ? <Link className="btn" href="/facturacion" style={{ alignSelf: "flex-start" }}>Ir a Facturación</Link> : null}
    </div>
  );
}
