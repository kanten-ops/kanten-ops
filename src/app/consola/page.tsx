"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ConsolaInicio() {
  const router = useRouter();
  useEffect(() => { router.replace("/consola/planificacion"); }, [router]);
  return null;
}
