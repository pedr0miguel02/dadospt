import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { ResumoCalendario } from "@/components/calendario/Resumo";
import { Relogio } from "@/components/calendario/Tempo";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";

import { cartaoCalendario } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Calendário",
  description: "Feriados nacionais, regionais e municipais, mudança da hora, planeador de férias e a data esperada do próximo valor de cada indicador.",
  alternates: { canonical: "/calendario" },
};

const ENTRADAS = [
  { href: "/calendario/feriados", titulo: "Feriados", texto: "Nacionais, regionais e o do seu concelho, ano a ano: o próximo, os fins de semana prolongados, as pontes e os dias úteis de cada mês.", desenho: "feriados" },
  { href: "/calendario/ferias", titulo: "Planeador de férias", texto: "Diga quantos dias de férias quer gastar e em que período: o planeador mostra as opções com mais dias seguidos de descanso.", desenho: "ferias" },
  { href: "/calendario/mudanca-da-hora", titulo: "Mudança da hora", texto: "Quando mudam os relógios, e a que horas, no continente, na Madeira e nos Açores.", desenho: "hora" },
  { href: "/calendario/publicacoes", titulo: "Publicações", texto: "A partir de quando se espera o próximo valor de cada indicador oficial, semana a semana.", desenho: "publicacoes" },
] as const;

/** Pequenos desenhos de cada entrada, com as mesmas peças das páginas (decorativos). */
function Desenho({ tipo }: { tipo: (typeof ENTRADAS)[number]["desenho"] }) {
  if (tipo === "feriados") {
    return (
      <span className="cal-desenho cal-desenho-fila" aria-hidden="true">
        {[["qui", "4", "util"], ["sex", "5", "feriado"], ["sáb", "6", "fds"], ["dom", "7", "fds"]].map(([w, d, t]) => (
          <span key={d} className={`cal-celula cal-t-${t}`}><span className="cal-celula-sem">{w}</span><span className="cal-celula-num">{d}</span></span>
        ))}
      </span>
    );
  }
  if (tipo === "ferias") {
    const t = ["fds", "ferias", "ferias", "feriado", "ferias", "fds", "fds"];
    return (
      <span className="cal-desenho cal-desenho-semana" aria-hidden="true">
        {t.map((x, k) => <span key={k} className={`cal-celula cal-t-${x}`}><span className="cal-celula-num">{k + 7}</span></span>)}
      </span>
    );
  }
  if (tipo === "hora") {
    return (
      <span className="cal-desenho cal-desenho-hora" aria-hidden="true">
        <Relogio h={1} m={0} s={0} />
        <svg className="cal-seta" width="22" height="12" viewBox="0 0 22 12"><path d="M1 6h19M15 1.5 20 6l-5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <Relogio h={2} m={0} s={0} />
      </span>
    );
  }
  return (
    <span className="cal-desenho cal-desenho-lista" aria-hidden="true">
      <span /><span /><span />
    </span>
  );
}

export default function Calendario() {
  const cartao = cartaoCalendario();
  return (
    <Pagina>
      <div className="pagina-cal">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="calendario" tamanho={56} classe="tema-icone" />
          <h1>Calendário</h1>
          <p className="tema-resumo">Feriados, férias, mudança da hora e as datas das próximas publicações.</p>
        </header>
        <ResumoCalendario />
        <nav className="cal-entradas" aria-label="Calendário">
          {ENTRADAS.map((e) => (
            <Link key={e.href} href={e.href} className="cal-entrada">
              <Desenho tipo={e.desenho} />
              <span className="cal-entrada-titulo">{e.titulo}</span>
              <span className="cal-entrada-texto">{e.texto}</span>
            </Link>
          ))}
        </nav>
      </div>
    </Pagina>
  );
}
