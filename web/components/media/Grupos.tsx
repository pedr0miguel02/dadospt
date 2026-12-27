"use client";

/** Os grupos com mais registos: um quadrado por órgão. Cada linha abre para mostrar quem detém o grupo e os órgãos que tem. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { canalPrincipal, chaveOrgao, num, type Orgao, type Registos, TIPOS } from "@/lib/comunicacaoSocial";

import { Cabos } from "./Cabos";
import { Ficha } from "./Ficha";

export interface GrupoMin { g: number; n: string; t: number[]; total: number }

export function Grupos({ grupos, orgaos, E, lugares }: Registos & { grupos: GrupoMin[] }) {
  const [g, setG] = useState<number | null>(null), [sel, setSel] = useState<Orgao | null>(null), max = Math.max(...grupos.map((x) => x.total));
  return (
    <section aria-labelledby="grupos-de-comunicacao-social">
      <TituloSeccao id="grupos-de-comunicacao-social" fonte="ERC, registos ativos e participações declaradas">
        Grupos com mais órgãos registados
        <Info sobre="os grupos"><Ler>Cada quadrado é um órgão de comunicação social com registo ativo e a cor indica o tipo. Toque num grupo para ver quem o detém e os órgãos que tem.</Ler>Um órgão pertence ao grupo de quem está no topo da cadeia, seguindo participações de 50&nbsp;% ou mais do capital ou dos votos. O número de registos não mede a audiência: uma rádio nacional conta tanto como uma rádio local, e cada frequência local tem o seu registo.</Info>
      </TituloSeccao>
      <ul className="mds-chave">{[0, 1, 2, 3, 4].map((t) => <li key={t} data-t={t}><i />{TIPOS[t].curto}</li>)}</ul>
      <ol className="mds-grupos">{grupos.map((x) => {
        const a = g === x.g, l = a ? (orgaos ?? []).filter((o) => o.o >= 0 && (E[o.o].g ?? o.o) === x.g).sort((p, q) => Number(q.a === "Nacional") - Number(p.a === "Nacional") || p.t - q.t || p.n.localeCompare(q.n, "pt")) : [], ditos = l.filter((o) => o.t !== 2 || canalPrincipal(o)).slice(0, 40);
        return (
          <li key={x.g}>
            <button type="button" aria-expanded={a} onClick={() => { setG(a ? null : x.g); setSel(null); }}><b>{x.n}</b><span aria-hidden="true" style={{ "--max": max } as React.CSSProperties}>{x.t.flatMap((n, t) => Array.from({ length: n }, (_, k) => <i key={`${t}${k}`} data-t={t} />))}</span><strong>{num(x.total)}</strong></button>
            {a && <div className="mds-aberto">
              <div><h4>Quem detém o grupo</h4><p className="mds-dono"><u aria-hidden="true" /><b>{x.n}</b></p>{(E[x.g]?.d ?? []).some((q) => q[1] > 0) ? <Cabos E={E} raiz={x.g} /> : <p className="mds-nota mds-recuo">Sem participações declaradas à ERC.</p>}</div>
              <div><h4>Órgãos do grupo</h4>{!orgaos && <p className="mds-nota">A carregar os registos.</p>}<ul className="mds-irmaos">{ditos.map((o) => <li key={chaveOrgao(o)}><button type="button" aria-pressed={sel === o} data-t={o.t} onClick={() => setSel(sel === o ? null : o)}><i />{o.n}</button></li>)}{l.length > ditos.length && <li><span>e mais {num(l.length - ditos.length)}</span></li>}</ul>
                {sel && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />}</div>
            </div>}
          </li>);
      })}</ol>
    </section>
  );
}
