"use client";

// Zona del administrador de grupo. No es una consola de empresa: aquí no hay datos de ninguna empresa, solo las cifras agregadas que
// ofrecen las funciones api.grupo_*. Entra cualquier cuenta de empresa con sesión y segundo factor; si la cuenta no administra ningún
// grupo, la base lo rechaza y la pantalla lo dice. Una cuenta que solo administra un grupo (rol admin_grupo, sin empresa) entra aquí y
// en ningún otro sitio. Es un marco propio y no el de la consola para que el grupo no parezca una empresa.
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoTipo } from "@/componentes/marca/Logo";
import { Button } from "@/componentes/ui/shadcn/button";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

export default function GrupoLayout({ children }: { children: ReactNode }) {
  const { estado, cerrarSesion } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !puedeEntrar("grupo", estado.perfil.rol, false)) router.replace(destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  if (estado.fase !== "lista" || !puedeEntrar("grupo", estado.perfil.rol, false)) {
    return <main className="acceso"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main>;
  }
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-4">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <LogoTipo className="h-7 w-auto" />
        <nav aria-label="Grupo" className="flex flex-wrap items-center gap-2">
          {estado.perfil.rol === "admin_grupo"
            ? <Button asChild variant="ghost" className="min-h-11"><Link href="/grupo">Vista de grupo</Link></Button>
            : <Button asChild variant="ghost" className="min-h-11"><Link href="/consola/grupo">Grupo de empresas</Link></Button>}
        </nav>
        <span className="flex-1" />
        <span className="text-muted-foreground" data-testid="nombre-empresa-grupo">{estado.perfil.tenant.nombre}</span>
        {estado.perfil.rol !== "operario" && estado.perfil.rol !== "admin_grupo" ? <Button asChild variant="outline" className="min-h-11"><Link href={destinoPorRol(estado.perfil.rol)}>Volver a la consola</Link></Button> : null}
        <Button variant="outline" className="min-h-11" onClick={() => void cerrarSesion()}>Salir</Button>
      </header>
      <main id="contenido" className="flex flex-col gap-4">{children}</main>
    </div>
  );
}
