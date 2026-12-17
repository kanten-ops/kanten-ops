import imagenes from "../datos/imagenes.json";

// Imagen del sitio generada por scripts/preparar-imagenes.mjs: captura real de la aplicación (datos
// ficticios) o ilustración de sector. AVIF primero y WebP de reserva, dos anchos, con las dimensiones
// reales en width y height para que la página no salte al cargar. Todas van autoalojadas en /img/.
type Manifiesto = Record<string, { tipo: string; ancho: number; alto: number; anchos: number[] }>;
const M = imagenes as Manifiesto;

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

export function dimensiones(nombre: string) {
  const m = M[nombre];
  if (!m) throw new Error(`Imagen desconocida: ${nombre}`);
  return m;
}

export default function Captura({ nombre, alt, pie, tamanos = "(min-width: 1280px) 1200px, 94vw", prioridad = false, className }: Props) {
  const m = dimensiones(nombre);
  const [pequeno, grande] = m.anchos as [number, number];
  const juego = (ext: string) => `/img/${nombre}-${pequeno}.${ext} ${pequeno}w, /img/${nombre}-${grande}.${ext} ${grande}w`;
  return (
    <figure className={`captura captura-${m.tipo}${className ? ` ${className}` : ""}`}>
      <picture>
        <source type="image/avif" srcSet={juego("avif")} sizes={tamanos} />
        <source type="image/webp" srcSet={juego("webp")} sizes={tamanos} />
        <img
          src={`/img/${nombre}-${pequeno}.webp`}
          width={m.ancho}
          height={m.alto}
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
