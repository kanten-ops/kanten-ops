"use client";

// Botón que vuelve a reproducir una animación de una sola pasada. La animación corre cuando el
// contenedor lleva data-visible="1" (lo pone Movimiento al entrar en pantalla); aquí se quita y se
// repone el atributo para reiniciarla. Sin JavaScript el contenedor muestra su estado final.
export default function Repetir({ objetivo, texto }: { objetivo: string; texto: string }) {
  return (
    <button
      type="button"
      className="boton-texto repetir"
      onClick={() => {
        const el = document.getElementById(objetivo);
        if (!el) return;
        el.removeAttribute("data-visible");
        void el.offsetWidth; // fuerza el recálculo para que la animación empiece de nuevo
        el.setAttribute("data-visible", "1");
      }}
    >
      {texto}
    </button>
  );
}
