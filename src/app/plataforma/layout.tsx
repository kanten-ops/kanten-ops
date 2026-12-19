"use client";

// Zona de la plataforma: la persona que administra OpskrOn, con segundo factor. No pertenece a ninguna
// empresa; aquí solo hay lo que hace en nombre de las empresas a las que da servicio. Nada de aquí lee datos de una empresa sin una
// sesión de soporte abierta: lo impone la base, no esta pantalla.
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogoTipo } from "@/componentes/marca/Logo";
import { Button } from "@/componentes/ui/shadcn/button";
import { cn } from "@/lib/utils";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

const ENLACES_PLATAFORMA = [
  { href: "/plataforma/empresas", texto: "Empresas" },
  { href: "/plataforma/soporte", texto: "Soporte" },
  { href: "/plataforma/auditoria", texto: "Auditoría" },
  { href: "/plataforma/importar", texto: "Importar personas" },
  { href: "/plataforma/gratis", texto: "Plan Gratis" },
  { href: "/plataforma/gracia", texto: "Periodo de gracia" },
] as const;

export default function PlataformaLayout({ children }: { children: ReactNode }) {
  const { estado, cerrarSesion } = useSesion();
  const router = useRouter();
  const ruta = usePathname();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !puedeEntrar("plataforma", estado.perfil.rol, false)) router.replace(destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  if (estado.fase !== "lista" || !puedeEntrar("plataforma", estado.perfil.rol, false)) {
    return <main className="acceso"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main>;
  }
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-4">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <LogoTipo className="h-7 w-auto" />
        <strong>Plataforma</strong>
        <nav aria-label="Plataforma" className="flex flex-wrap items-center gap-1">
          {ENLACES_PLATAFORMA.map((e) => {
            const activa = ruta === e.href || ruta.startsWith(`${e.href}/`);
            return (
              <Button key={e.href} asChild variant={activa ? "secondary" : "ghost"} className="min-h-11">
                <Link href={e.href} aria-current={activa ? "page" : undefined} className={cn(activa && "font-semibold")}>{e.texto}</Link>
              </Button>
            );
          })}
        </nav>
        <span className="flex-1" />
        <Button variant="outline" className="min-h-11" onClick={() => void cerrarSesion()}>Cerrar sesión</Button>
      </header>
      <main id="contenido" className="flex flex-col gap-4">{children}</main>
    </div>
  );
}
