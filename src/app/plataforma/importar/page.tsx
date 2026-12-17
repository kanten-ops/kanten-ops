"use client";

import { AsistentePlataforma } from "@/componentes/altas/AsistenteImportacion";

export default function ImportarPlataforma() {
  return (
    <>
      <div className="cabecera-pagina">
        <h1>Importar personas en varias empresas</h1>
      </div>
      <p className="suave">Sube un archivo y elige a qué empresa y sede va cada fila o grupo de filas. Cada empresa recibe sus personas en una operación propia, con su rastro de auditoría.</p>
      <AsistentePlataforma />
    </>
  );
}
