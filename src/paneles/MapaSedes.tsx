"use client";

// Mapa de sedes del panel: un marcador por sede con el número de personas presentes. MapLibre GL JS (BSD-3), las mismas teselas y el
// mismo trabajador que el mapa de geocercas de src/componentes/fichaje/Mapa.tsx. Sin teselas (sin red) los marcadores se ven igual
// y la lista de debajo da la misma información en texto.
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";

maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
const TESELAS = process.env.NEXT_PUBLIC_TILES_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export interface SedeMapa { id: string; nombre: string; lat: number; lon: number; presentes: number }

export default function MapaSedes({ sedes, altura = 300 }: { sedes: SedeMapa[]; altura?: number }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<maplibregl.Map | null>(null);
  const inicial = useRef(sedes);

  useEffect(() => {
    if (!contenedor.current) return;
    const s0 = inicial.current;
    const m = new maplibregl.Map({
      container: contenedor.current,
      style: { version: 8, sources: { base: { type: "raster", tiles: [TESELAS], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap" } },
        layers: [{ id: "fondo", type: "background", paint: { "background-color": "#e7eeed" } }, { id: "base", type: "raster", source: "base" }] },
      center: s0[0] ? [s0[0].lon, s0[0].lat] : [-3.7, 40.4], zoom: 11, attributionControl: { compact: true },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapa.current = m;
    m.once("load", () => { m.getContainer().dataset.listo = "1"; });
    return () => { m.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const marcas = sedes.map((s) => {
      const el = document.createElement("div");
      el.className = "flex size-9 items-center justify-center rounded-full border-2 border-white bg-primary text-sm font-bold text-white shadow-md";
      el.textContent = String(s.presentes);
      el.setAttribute("aria-label", `${s.nombre}: ${s.presentes} presentes`);
      return new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).setPopup(new maplibregl.Popup({ offset: 18 }).setText(`${s.nombre}: ${s.presentes} presentes`)).addTo(m);
    });
    if (sedes.length > 1) {
      const b = new maplibregl.LngLatBounds();
      sedes.forEach((s) => b.extend([s.lon, s.lat]));
      m.fitBounds(b, { padding: 50, maxZoom: 14, duration: 0 });
    } else if (sedes[0]) m.jumpTo({ center: [sedes[0].lon, sedes[0].lat] });
    return () => marcas.forEach((x) => x.remove());
  }, [sedes]);

  return <div ref={contenedor} style={{ height: altura }} className="w-full overflow-hidden rounded-lg border" data-testid="mapa-sedes" role="application" aria-label="Mapa de sedes con las personas presentes" />;
}
