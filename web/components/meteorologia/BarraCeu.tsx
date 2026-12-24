"use client";

/**
 * A entrada da área de meteorologia: uma faixa de céu com a cor da hora que é em Lisboa (noite, aurora, dia ou crepúsculo) e as páginas
 * da área. A cor vem da altura do Sol, calculada no navegador.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import Link from "@/components/Ligacao";

export const PAGINAS_TEMPO = [
  { href: "/meteorologia", nome: "Agora" },
  { href: "/meteorologia/previsao", nome: "Previsão" },
  { href: "/meteorologia/avisos", nome: "Avisos" },
  { href: "/meteorologia/mar", nome: "Mar" },
  { href: "/meteorologia/clima", nome: "Clima" },
  { href: "/meteorologia/lua", nome: "Lua" },
  { href: "/meteorologia/sismos", nome: "Sismos" },
];

/** A altura do Sol em Lisboa, em graus (fórmula simplificada, com erro abaixo de meio grau). */
function alturaSol(t: Date) {
  const dias = t.getTime() / 864e5 - 10957.5, r = Math.PI / 180;
  const m = (357.529 + 0.98560028 * dias) * r, l = (280.459 + 0.98564736 * dias + 1.915 * Math.sin(m) + 0.02 * Math.sin(2 * m)) * r, e = 23.439 * r;
  const dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const h = ((280.46061837 + 360.98564736629 * dias - 9.14) * r) - ra, lat = 38.72 * r;
  return Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h)) / r;
}

export function BarraCeu() {
  const caminho = usePathname() ?? "";
  const lista = useRef<HTMLUListElement>(null);
  const [momento, setMomento] = useState<string>("dia");
  useEffect(() => {
    const ver = () => {
      const agora = new Date(), a = alturaSol(agora), sobe = alturaSol(new Date(agora.getTime() + 6e5)) > a;
      setMomento(a < -9 ? "noite" : a < 7 ? (sobe ? "aurora" : "ocaso") : "dia");
    };
    ver();
    const r = window.setInterval(ver, 300e3);
    return () => window.clearInterval(r);
  }, []);
  useEffect(() => {
    const ul = lista.current, el = ul?.querySelector<HTMLElement>("[aria-current]");
    if (ul && el) ul.scrollLeft = el.offsetLeft - ul.clientWidth / 2 + el.offsetWidth / 2;
  }, [caminho]);
  return (
    <div className="ceu-barra" data-momento={momento} data-sem-movimento>
      <i className="ceu-astro" aria-hidden="true" />
      <nav aria-label="Meteorologia">
        <p>Meteorologia</p>
        <ul ref={lista}>
          {PAGINAS_TEMPO.map((p) => <li key={p.href}><Link href={p.href} aria-current={caminho === p.href ? "page" : undefined}>{p.nome}</Link></li>)}
        </ul>
      </nav>
    </div>
  );
}
