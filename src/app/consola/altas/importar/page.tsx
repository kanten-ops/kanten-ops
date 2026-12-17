"use client";

import Link from "next/link";
import AsistenteImportacion from "@/componentes/altas/AsistenteImportacion";

export default function Importar() {
  return (
    <>
      <div className="cabecera-pagina">
        <h1>Importar personas</h1>
        <div className="espacio" />
        <Link className="btn btn-s" href="/consola/altas">Volver a altas</Link>
      </div>
      <AsistenteImportacion />
    </>
  );
}
