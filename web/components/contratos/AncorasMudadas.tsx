"use client";

/** As ligações partilhadas antes de a página se dividir: as fichas (?nif=…) e as secções que passaram para as páginas das câmaras e das entidades. */
import { useEffect } from "react";

const PARA: Record<string, string> = { "lp-ficha": "entidades", "lp-sinais": "entidades", "lp-eleicoes": "camaras", "lp-mudanca": "camaras", "lp-partidos": "camaras", "lp-empresas-partidos": "camaras" };

export function AncorasMudadas() {
  useEffect(() => {
    const id = window.location.hash.slice(1), pagina = PARA[id];
    if (new URLSearchParams(window.location.search).get("nif")) return window.location.replace(`/contratos/entidades${window.location.search}`);
    if (pagina) window.location.replace(`/contratos/${pagina}${id === "lp-empresas-partidos" ? "#lp-partidos" : `#${id}`}`);
  }, []);
  return null;
}
