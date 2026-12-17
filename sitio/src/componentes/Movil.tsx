import Captura from "./Captura";

// Captura de móvil dentro de un marco sencillo. El marco es CSS, no una imagen.
export default function Movil({ nombre, alt, prioridad = false, className }: { nombre: string; alt: string; prioridad?: boolean; className?: string }) {
  return (
    <div className={`movil-marco${className ? ` ${className}` : ""}`}>
      <Captura nombre={nombre} alt={alt} prioridad={prioridad} tamanos="(min-width: 900px) 300px, 280px" />
    </div>
  );
}
