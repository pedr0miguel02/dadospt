"use client";

/** Liga o movimento dos gráficos e das listas (lib/movimento.ts), uma vez, para todas as páginas. */
import { useEffect } from "react";

import { iniciarMovimento } from "@/lib/movimento";

import "@/app/movimento.css";

export function Movimento() {
  useEffect(() => {
    // Depois da entrada da página, para não atrasar o que se vê primeiro
    const id = window.setTimeout(iniciarMovimento, 60);
    return () => window.clearTimeout(id);
  }, []);
  return null;
}
