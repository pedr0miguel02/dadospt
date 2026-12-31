"use client";

/**
 * Portugal e a Europa: para o indicador escolhido, os países pelo valor mais recente em que
 * todos têm dados, numa régua, no mapa ou ano a ano (VistasEuropa), e a lista por ordem.
 */
import { guardarEndereco } from "@/lib/endereco";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import Link from "@/components/Ligacao";
import { useEffect, useState } from "react";

import { arredondar, valorComUnidade } from "@/lib/formato";
import { desenharRanking } from "@/lib/imagemRanking";
import { periodoLongo } from "@/lib/periodos";
import { minuscula, semJuntor } from "@/lib/texto";
import { TEMAS } from "@/lib/temas";

import { VistasEuropa } from "./europa/VistasEuropa";
import { IconeTema } from "./IconeTema";
import { ListaPendente } from "./ListaPendente";
import { Partilhar } from "./Partilhar";
import type { Frequencia, Polaridade } from "@/lib/tipos";
import { TituloSeccao } from "@/components/TituloSeccao";

interface Indicador {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  polaridade: Polaridade;
  periodo: string;
  paises: { codigo: string; nome: string; valor: number }[];
  semValor: string[];
  ambito: "UE" | "Zona Euro";
  referencia: { codigo: string; nome: string; valor: number } | null;
  fonte: string;
  /** Vista da página onde está a comparação (0: o gráfico principal). */
  vista: number;
  /** A que se refere a percentagem, quando a unidade é só «%». */
  medida: string | null;
}

/** A unidade, uma só vez, por cima da coluna dos valores: "% do PIB", "€ por mês", "Anos". */
function colunaUnidade(u: string): string {
  const curta = u.replace(/^euros\b/, "€");
  return curta.charAt(0).toUpperCase() + curta.slice(1);
}

export function RankingEuropa({ indicadores }: { indicadores: Indicador[] }) {
  const [i, setI] = useState(0);
  // O indicador escolhido fica no endereço (#slug), para se poder partilhar.
  useEffect(() => {
    const k = indicadores.findIndex((x) => `#${x.slug}` === window.location.hash);
    if (k >= 0) setI(k);
    // Vindo de outra página (#slug sem elemento com esse id), a página abre no início,
    // e não à altura onde estava a ligação na página anterior.
    // Uma âncora que existe na página (ex.: #pib-e-desigualdade) fica onde o navegador a pôs.
    if (window.location.hash && !document.getElementById(window.location.hash.slice(1))) window.scrollTo({ top: 0 });
    // Um ponto do retrato de Portugal escolhe o indicador
    const ouvir = (e: Event) => { const q = indicadores.findIndex((x) => x.slug === (e as CustomEvent<string>).detail); if (q >= 0) { setI(q); guardarEndereco(`#${indicadores[q].slug}`); document.querySelector(".europa-resultado")?.scrollIntoView({ behavior: "smooth", block: "start" }); } };
    window.addEventListener("europa-indicador", ouvir);
    return () => window.removeEventListener("europa-indicador", ouvir);
  }, [indicadores]);
  const mudar = (k: number) => {
    setI(k);
    guardarEndereco(`#${indicadores[k].slug}`);
  };
  const ind = indicadores[i];
  const ordem = [...ind.paises].sort((a, b) => b.valor - a.valor);
  const porCodigo = new Map(ind.paises.map((p) => [p.codigo, p]));
  const paisesSemMedias = ordem.filter((p) => !/^(EU|EA)/.test(p.codigo));
  const arred = (v: number) => arredondar(v, ind.casas);
  const vPT = arred(porCodigo.get("PT")?.valor ?? 0);
  const lugarSemMedias = 1 + paisesSemMedias.filter((p) => arred(p.valor) > vPT).length;
  const empatados = paisesSemMedias.filter((p) => p.codigo !== "PT" && arred(p.valor) === vPT).map((p) => p.nome);
  const ultimoLugar = lugarSemMedias + empatados.length === paisesSemMedias.length;
  const aPar = empatados.length ? ` (a par ${juntar(empatados.map(deArtigo))})` : "";
  const posicaoTexto =
    lugarSemMedias === 1 ? `Portugal tem o valor mais alto dos ${paisesSemMedias.length} países${aPar}`
    : ultimoLugar ? `Portugal tem o valor mais baixo dos ${paisesSemMedias.length} países${aPar}`
    : `Portugal tem o ${lugarSemMedias}.º valor mais alto dos ${paisesSemMedias.length} países${aPar}`;
  const ue = ind.referencia;
  const pt = porCodigo.get("PT");
  const fmt = (v: number) => valorComUnidade(v, ind.unidade, ind.casas);
  const frase = `${periodoLongo(ind.periodo, ind.freq).replace(/^./, (c) => c.toUpperCase())}. ${posicaoTexto}${
    pt && ue ? `, ${arred(pt.valor) > arred(ue.valor) ? "acima" : arred(pt.valor) < arred(ue.valor) ? "abaixo" : "ao nível"} da média da ${ind.ambito === "UE" ? "União Europeia" : "Zona Euro"} (${fmt(ue.valor)})` : ""}.`;
  const imagem = () => desenharRanking({
    titulo: semJuntor(ind.nome),
    subtitulo: semJuntor(frase),
    destaque: ind.medida ? `O que mede: ${minuscula(semJuntor(ind.medida))}.` : null,
    paises: ind.paises,
    unidade: ind.unidade,
    casas: ind.casas,
    colunaValor: colunaUnidade(ind.unidade),
    fonte: `Fonte: ${ind.fonte}.`,
    endereco: window.location.host,
  });

  return (
    <div className="ranking europa-grelha">
      {/* Muitos indicadores: no computador, uma lista por tema ao lado (fixa ao descer);
          no telemóvel, uma lista pendente como a do menu Temas. */}
      <ListaPendente
        classe="europa-select"
        rotulo="Indicador"
        mostrarRotulo={false}
        valor={String(i)}
        onMudar={(v) => mudar(Number(v))}
        opcoes={TEMAS.flatMap((t) =>
          indicadores
            .map((x, k) => [x, k] as const)
            .filter(([x]) => x.tema === t.id)
            .map(([x, k]) => ({ valor: String(k), rotulo: x.nome, grupo: t.id === "europa" ? "Nível de vida e preços" : t.nome, iconeGrupo: t.id })),
        )}
      />
      <nav className="europa-lista" aria-label="Escolher o indicador">
        {TEMAS.map((t) => {
          const doTema = indicadores.map((x, k) => [x, k] as const).filter(([x]) => x.tema === t.id);
          if (!doTema.length) return null;
          return (
            <div key={t.id} className="europa-lista-tema">
              <p className="europa-lista-nome"><IconeTema tema={t.id} tamanho={16} />{t.id === "europa" ? "Nível de vida e preços" : t.nome}</p>
              <ul>
                {doTema.map(([x, k]) => (
                  <li key={x.slug}>
                    <button type="button" aria-pressed={k === i} onClick={() => mudar(k)}>{x.nome}</button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="europa-resultado">
      <div className="ranking-cabeca">
        <div className="ranking-titulo">
          <TituloSeccao base="" ler={<>Cada bandeira é um país, colocada segundo o seu valor: os mais baixos à esquerda e os mais altos à direita. O traço é a média da União Europeia. As bandeiras empilhadas têm valores próximos. Os botões permitem ver os mesmos dados num mapa ou em cada ano.</>}>{ind.nome}</TituloSeccao>
          <Partilhar
            ligacao={() => `${window.location.origin}/europa#${ind.slug}`}
            imagem={imagem}
            nomeFicheiro={() => `lusometro-europa-${ind.slug}-${ind.periodo.replace(/[^0-9a-z]+/gi, "-").toLowerCase()}.png`}
            titulo={`${semJuntor(ind.nome)}: Portugal e os outros países`}
          />
        </div>
        <p>{frase}</p>
        {ind.medida && <p className="o-que-mede"><strong>O que mede:</strong> {minuscula(ind.medida)}.</p>}
      </div>
      <p className="ranking-colunas-unidade ve-unidade">Unidade: {ind.unidade}</p>
      <VistasEuropa key={ind.slug} i={ind} />
      <p className="ranking-nota">
        {ind.semValor.length > 0 && <>Ainda sem valor para este período: {ind.semValor.join(", ")}. </>}
        {ind.fonte === "Eurostat" ? "Fonte: Eurostat; para Portugal, a mesma série do Eurostat sempre que existe." : `Fonte: ${ind.fonte}, com a mesma série para todos os países.`}
        {ind.ambito === "Zona Euro" && " Só os países da Zona Euro."}{" "}
        <Link href={`/indicadores/${ind.slug}${ind.vista ? `?vista=${ind.vista}#evolucao` : ""}`}>Evolução ao longo do tempo</Link>
      </p>
      </div>
    </div>
  );
}

/**
 * Bandeira ao lado do nome, nas proporções oficiais: a de cada Estado-membro e a da União Europeia
 * (public/bandeiras, domínio público); a Zona Euro, que não tem bandeira, leva o símbolo do euro.
 * Códigos do Eurostat: a Grécia é EL (ISO: GR). Todas ocupam a mesma largura, para os nomes ficarem alinhados.
 */
export function Bandeira({ codigo }: { codigo: string }) {
  const f = ficheiroBandeira(codigo);
  if (!f) return <span className="ranking-bandeira-caixa"><span className="ranking-euro" aria-hidden="true">€</span></span>;
  return <span className="ranking-bandeira-caixa"><img className="ranking-bandeira" src={f} width={larguraBandeira(codigo, 16)} height={16} alt="" decoding="async" /></span>;
}

/** "da Grécia", "do Luxemburgo", "dos Países Baixos", "de Chipre". */
const ARTIGO: Record<string, string> = {
  Luxemburgo: "do", "Países Baixos": "dos", Chipre: "de", Malta: "de", Portugal: "de",
};
function deArtigo(nome: string): string {
  return `${ARTIGO[nome] ?? "da"} ${nome}`;
}
function juntar(l: string[]): string {
  return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
}
