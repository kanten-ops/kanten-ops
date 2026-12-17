// Componente de shadcn/ui (MIT, Copyright (c) 2023 shadcn), copiado y adaptado a Kanten Ops. Ver AVISOS_DE_TERCEROS.md.
import { cn } from "@/lib/utils"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
