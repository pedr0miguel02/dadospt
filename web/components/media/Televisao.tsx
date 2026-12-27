"use client";

/** Os canais generalistas e de informação, ligados por um cabo à empresa que os detém. */
import { Fragment, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveOrgao, curto, naTdt, num, type Orgao, type Registos, rendimentos } from "@/lib/comunicacaoSocial";
import { useVisto } from "@/lib/useVisto";

import { Ficha } from "./Ficha";
import { MaisCanais } from "./MaisCanais";

export function Televisao({ canais, parados, ano, total, orgaos, E, lugares }: Registos & { canais: Orgao[]; parados: number; ano: string; total: number }) {
  // Num telemóvel a ficha abre por baixo da empresa em que se tocou; num ecrã largo está sempre ao lado e começa no primeiro canal
  const [sel, setSel] = useState<Orgao | null>(null), [onde, setOnde] = useState<string | null>(null), [ref, visto] = useVisto<HTMLDivElement>(0.12);
  const donos = [...new Set(canais.map((o) => o.o))].map((i) => ({ i, r: rendimentos(E[i], ano), l: canais.filter((o) => o.o === i).sort((a, b) => Number(naTdt(b)) - Number(naTdt(a)) || Number(a.a === "Regional") - Number(b.a === "Regional") || Number(a.k !== "Generalista") - Number(b.k !== "Generalista") || a.n.localeCompare(b.n, "pt")) })).sort((a, b) => (b.r ?? -1) - (a.r ?? -1));
  const mostra = sel ?? donos[0].l[0], ficha = (o: Orgao, fechar?: () => void) => <Ficha key={chaveOrgao(o)} o={o} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={fechar} />;
  let k = 0;
  return (
    <section aria-labelledby="canais-de-televisao">
      <TituloSeccao id="canais-de-televisao" fonte="ERC, registos ativos, participações e contas declaradas; ANACOM, canais da TDT">
        Canais de televisão e os seus proprietários
        <Info sobre="os canais de televisão"><Ler>Cada ecrã é um canal e o cabo liga‑o à empresa que o tem registado. Escolha um canal para ver quem detém essa empresa. Na ficha, cada fio é um proprietário: quanto mais grosso o fio, maior a parte da empresa. Os botões com «+» mostram os proprietários dessa entidade.</Ler>São os canais generalistas e os de informação, de âmbito nacional ou regional, segundo o registo da ERC. Os restantes dos {num(total)} canais registados, temáticos ou internacionais, estão em «Mais canais de televisão», por ordem alfabética das empresas. {parados > 0 && <>Os canais Conta Lá também estão nessa lista: continuam no registo, mas deixaram de emitir a 1 de novembro de 2026. </>}Em cada empresa, os canais gratuitos na televisão digital terrestre (TDT) estão primeiro. As empresas dos ecrãs estão ordenadas pelos rendimentos que declararam em {ano}. As participações são as que cada entidade declarou à ERC (Lei n.º 78/2015). As pessoas singulares não são identificadas pelo nome. «Outros, não indicados» é a parte do capital sem titular declarado, em geral por ser inferior ao limite a partir do qual é obrigatório declarar.</Info>
      </TituloSeccao>
      <div className="mds-par">
        <div className="mds-parede" data-mais={`Há mais ${num(total - canais.length)} canais de televisão registados na ERC`} ref={ref} data-ligada={visto || undefined} data-sem-movimento="">
          {donos.map((d) => (
            <Fragment key={d.i}>
              <div className="mds-casa" data-sel={mostra.o === d.i || undefined}>
                <h3><u aria-hidden="true" />{E[d.i].n}<small>{d.r === null ? `Sem contas entregues de ${ano}` : `${curto(d.r)} de rendimentos em ${ano}`}</small></h3>
                <ul>{d.l.map((o) => <li key={o.n} style={{ "--k": k++ } as React.CSSProperties}><button type="button" aria-pressed={mostra === o} data-agora={sel === o || undefined} onClick={() => { setSel(o); setOnde(`parede${d.i}`); }}><span>{temLogo(o.n) ? <LogoCanal canal={o.n} fundo="cor" area={2300} largura={104} altura={42} alt="" /> : <b>{o.n}</b>}</span>{o.n}</button></li>)}</ul>
              </div>
              {sel && onde === `parede${d.i}` && <div className="mds-dentro">{ficha(sel, () => setSel(null))}</div>}
            </Fragment>
          ))}
          <MaisCanais quantos={total - canais.length} orgaos={orgaos} E={E} sel={sel} aqui={sel && onde?.startsWith("lista") ? Number(onde.slice(5)) : null} escolher={(o, i) => { setSel(o); setOnde(`lista${i}`); }} ficha={sel && ficha(sel, () => setSel(null))} />
        </div>
        <aside className="mds-ao-lado">{ficha(mostra)}</aside>
      </div>
    </section>
  );
}
