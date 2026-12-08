// Fondo vivo del héroe: una red de nodos en SVG con pulsos que viajan por las líneas.
// Sin JavaScript: todo es CSS. Es decorativo (aria-hidden) y se detiene con movimiento reducido.
const NODOS: [number, number][] = [
  [60, 80], [190, 40], [330, 110], [470, 50], [610, 120], [760, 60], [900, 130],
  [100, 230], [250, 190], [400, 260], [540, 200], [690, 270], [840, 210], [960, 280],
  [40, 380], [180, 340], [320, 410], [470, 350], [620, 420], [770, 360], [910, 430],
];
const ENLACES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 7], [1, 8], [2, 8], [3, 10], [4, 10], [5, 11], [6, 12],
  [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [8, 15], [9, 17], [11, 19], [13, 20],
  [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20],
];

export default function FondoRed() {
  return (
    <svg className="fondo-red" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g className="fr-lineas">
        {ENLACES.map(([a, b], n) => (
          <line key={n} x1={NODOS[a]![0]} y1={NODOS[a]![1]} x2={NODOS[b]![0]} y2={NODOS[b]![1]} />
        ))}
      </g>
      <g className="fr-pulsos">
        {ENLACES.filter((_, n) => n % 5 === 0).map(([a, b], n) => (
          <line
            key={n}
            className="fr-pulso"
            x1={NODOS[a]![0]}
            y1={NODOS[a]![1]}
            x2={NODOS[b]![0]}
            y2={NODOS[b]![1]}
            pathLength={100}
            style={{ animationDelay: `${(n * 0.9) % 7}s`, animationDuration: `${5 + (n % 4)}s` }}
          />
        ))}
      </g>
      <g className="fr-nodos">
        {NODOS.map(([x, y], n) => (
          <circle key={n} cx={x} cy={y} r={n % 4 === 0 ? 4 : 3} style={{ animationDelay: `${(n * 0.37) % 4}s` }} />
        ))}
      </g>
    </svg>
  );
}
