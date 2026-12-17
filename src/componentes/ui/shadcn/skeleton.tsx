// Componente de shadcn/ui (MIT, Copyright (c) 2023 shadcn), copiado y adaptado a Kanten Ops. Ver AVISOS_DE_TERCEROS.md.
import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-accent", className)}
      {...props}
    />
  )
}

export { Skeleton }
