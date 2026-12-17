"use client";

// Mapa de la consola para dibujar la geocerca de una sede. MapLibre GL JS (BSD-3) para el mapa y
// terra-draw (MIT) para dibujar y editar el polígono. Las teselas son las de OpenStreetMap por
// defecto: no piden clave ni pago, pero su política de uso no admite tráfico masivo. Se cambian con
// NEXT_PUBLIC_TILES_URL para usar un proveedor propio o un servidor de teselas del cliente.
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";

export type Anillo = [number, number][];
export type ModoMapa = "ver" | "dibujar" | "editar";

// El trabajador de MapLibre se sirve desde /public (copia de maplibre-gl/dist/maplibre-gl-worker.mjs,
// BSD-3): el empaquetador de Next no sabe cargarlo por su cuenta.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const TESELAS = process.env.NEXT_PUBLIC_TILES_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

interface Props {
  centro: [number, number];
  anillo: Anillo | null;
  modo: ModoMapa;
  /** Posiciones de prueba: puntos que se pintan sobre el mapa (por ejemplo, el último fichaje fuera). */
  puntos?: { lon: number; lat: number; texto: string }[];
  onCambio: (anillo: Anillo | null) => void;
}

export default function Mapa({ centro, anillo, modo, puntos, onCambio }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<maplibregl.Map | null>(null);
  const dibujo = useRef<TerraDraw | null>(null);
  const alCambiar = useRef(onCambio);
  useEffect(() => { alCambiar.current = onCambio; modoActual.current = modo; });
  const inicial = useRef({ centro, anillo });
  const modoActual = useRef(modo);

  useEffect(() => {
    if (!contenedor.current) return;
    const m = new maplibregl.Map({
      container: contenedor.current,
      style: {
        version: 8,
        sources: { base: { type: "raster", tiles: [TESELAS], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap" } },
        layers: [{ id: "fondo", type: "background", paint: { "background-color": "#eef1ec" } }, { id: "base", type: "raster", source: "base" }],
      },
      center: inicial.current.centro,
      zoom: 16,
      attributionControl: { compact: true },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapa.current = m;
    m.once("load", () => {
      const d = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map: m }),
        modes: [
          new TerraDrawPolygonMode({ styles: { fillColor: "#0b7a6f", fillOpacity: 0.25, outlineColor: "#0b7a6f", outlineWidth: 3 } }),
          new TerraDrawSelectMode({
            flags: { polygon: { feature: { draggable: true, coordinates: { midpoints: true, draggable: true, deletable: true } } } },
            styles: { selectedPolygonColor: "#0b7a6f", selectedPolygonFillOpacity: 0.25, selectedPolygonOutlineColor: "#0b7a6f", selectedPolygonOutlineWidth: 3 },
          }),
        ],
      });
      d.start();
      dibujo.current = d;
      const leer = () => {
        const polis = d.getSnapshot().filter((f) => f.geometry.type === "Polygon");
        const ult = polis[polis.length - 1];
        alCambiar.current(ult ? ((ult.geometry as GeoJSON.Polygon).coordinates[0] as Anillo).map(([x, y]) => [Number(x!.toFixed(6)), Number(y!.toFixed(6))] as [number, number]) : null);
      };
      d.on("finish", (id) => {
        // Un solo polígono por sede: al terminar uno nuevo se quita el anterior.
        const otros = d.getSnapshot().filter((f) => f.id !== id && f.geometry.type === "Polygon").map((f) => f.id as string);
        if (otros.length) d.removeFeatures(otros);
        d.setMode("select");
        d.selectFeature(id);
        leer();
      });
      d.on("change", (_ids, tipo) => { if (tipo === "update" || tipo === "delete") leer(); });
      const a = inicial.current.anillo;
      if (a && a.length >= 4) {
        const r = d.addFeatures([{ type: "Feature", geometry: { type: "Polygon", coordinates: [a] }, properties: { mode: "polygon" } }]);
        m.getContainer().dataset.carga = JSON.stringify(r);
        d.setMode("select");
      }
      if (modoActual.current === "dibujar") d.setMode("polygon");
      m.getContainer().dataset.listo = "1";
    });
    return () => {
      dibujo.current?.stop();
      dibujo.current = null;
      m.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    const d = dibujo.current;
    if (!d) return;
    if (modo === "dibujar") { d.getSnapshot().forEach((f) => d.removeFeatures([f.id as string])); d.setMode("polygon"); }
    else d.setMode("select");
  }, [modo, anillo]);

  // Puntos de apoyo (marcadores simples).
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const marcas = (puntos ?? []).map((p) => new maplibregl.Marker({ color: "#c2410c" }).setLngLat([p.lon, p.lat]).setPopup(new maplibregl.Popup().setText(p.texto)).addTo(m));
    return () => marcas.forEach((x) => x.remove());
  }, [puntos]);

  return <div ref={contenedor} style={{ width: "100%", height: 420, borderRadius: 12, border: "1.5px solid var(--linea)", overflow: "hidden" }} data-testid="mapa" role="application" aria-label="Mapa para dibujar la zona de la sede" />;
}
