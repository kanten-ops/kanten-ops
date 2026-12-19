// Capa corta de la información sobre protección de datos: siempre visible en el acceso, en el alta de una empresa y en el alta con código
// de invitación. Dice quién es responsable de qué y lleva a la capa completa (dentro de la app, también sin red) y a la política del sitio.
import Link from "next/link";
import { CAPA_CORTA, ENLACES } from "@/privacidad/textos";

export default function CapaCorta({ variante }: { variante: "acceso" | "alta" | "invitacion" }) {
  const t = CAPA_CORTA[variante];
  const id = `t-capa-${variante}`;
  return (
    <aside className="tarjeta pila-s" aria-labelledby={id} data-testid="capa-corta" data-variante={variante}>
      <h2 id={id} style={{ fontSize: 14, margin: 0 }}>{t.titulo}</h2>
      {t.lineas.map((l) => <p key={l} className="pequeno suave" style={{ margin: 0 }}>{l}</p>)}
      <p className="pequeno" style={{ margin: 0 }}>
        <Link href={ENLACES.capaCompleta} data-testid="enlace-capa-completa">{CAPA_CORTA.enlaceCapaCompleta}</Link>
        {" · "}
        <a href={ENLACES.politica} target="_blank" rel="noreferrer" data-testid="enlace-politica">{CAPA_CORTA.enlacePolitica}</a>
      </p>
    </aside>
  );
}
