// Imagen de producto generada por scripts/generar-capturas.mjs a partir de las maquetas propias del
// repositorio. AVIF primero y WebP de reserva, dos anchos, con dimensiones fijas para que la página
// no salte al cargar. Todas van autoalojadas en /img/producto/.
type Props = {
  nombre: string;
  alt: string;
  pie?: string;
  /** Valor de sizes según el hueco que ocupa en la página. */
  tamanos?: string;
  /** Solo la imagen del primer pantallazo se carga con prioridad; el resto, en diferido. */
  prioridad?: boolean;
  className?: string;
};

const ANCHO = 1920;
const ALTO = 1200;

export default function Captura({ nombre, alt, pie, tamanos = "(min-width: 1280px) 1200px, 94vw", prioridad = false, className }: Props) {
  const base = `/img/producto/${nombre}`;
  // En móvil la imagen se muestra a 720 px dentro de un marco que se desplaza (ver globals.css).
  const sizes = `(max-width: 699px) 720px, ${tamanos}`;
  const juego = (ext: string) => `${base}-960.${ext} 960w, ${base}-1920.${ext} 1920w`;
  return (
    <figure className={`captura${className ? ` ${className}` : ""}`}>
      <picture>
        <source type="image/avif" srcSet={juego("avif")} sizes={sizes} />
        <source type="image/webp" srcSet={juego("webp")} sizes={sizes} />
        <img
          src={`${base}-960.webp`}
          width={ANCHO}
          height={ALTO}
          alt={alt}
          loading={prioridad ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={prioridad ? "high" : "auto"}
        />
      </picture>
      {pie ? <figcaption>{pie}</figcaption> : null}
    </figure>
  );
}
