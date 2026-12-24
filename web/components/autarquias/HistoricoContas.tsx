"use client";

/**
 * As contas de uma câmara (ou de todas) em cada ano desde 2003. Receita e despesa: as camadas da composição, ano a ano, e a
 * lista de rubricas com a sua linha, o valor e o peso no ano que se está a ver. Investimento: um mapa de calor, com um
 * quadrado por tipo de obra e por ano. Passar por um ano muda tudo; carregar numa rubrica leva-a sozinha para o desenho.
 */
import { useMemo, useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { MapaCalor } from "@/components/graficos/MapaCalor";
import { Seletor } from "@/components/Seletor";
import type { HistoricoContas as Dados, LadoHistorico, LinhaHistorico } from "@/lib/contasLongasTipos";
import { euros, percentagem } from "@/lib/euros";

/** A cor de cada capítulo é sempre a mesma, em todas as câmaras. Os que não estão aqui juntam-se em «outras». */
const CORES: Record<"r" | "d", Record<string, number>> = {
  r: { impostos_diretos: 1, transf_correntes: 2, transf_capital: 3, vendas: 4, taxas: 5, passivos: 6 },
  d: { pessoal: 1, bens_servicos: 2, investimento: 3, transf_correntes: 4, passivos: 5, subsidios: 6 },
};
const somar = (vs: (number | null)[][], n: number) => Array.from({ length: n }, (_, i) => (vs.some((v) => v[i] !== null) ? vs.reduce((t, v) => t + (v[i] ?? 0), 0) : null));

/** A linha de uma rubrica, com a área por baixo e o ano que se está a ver marcado. */
function Mini({ valores, atual }: { valores: (number | null)[]; atual: number }) {
  const max = Math.max(...valores.map((v) => v ?? 0), 1);
  const n = valores.length;
  const x = (i: number) => (i / (n - 1)) * 200;
  const y = (v: number) => 28 - (Math.max(v, 0) / max) * 25;
  const trechos: number[][] = [];
  valores.forEach((v, i) => { if (v === null) return; const u = trechos[trechos.length - 1]; if (u && u[u.length - 1] === i - 1) u.push(i); else trechos.push([i]); });
  const p = (i: number) => `${Math.round(x(i))} ${Math.round(y(valores[i]!) * 10) / 10}`;
  const linha = trechos.map((t) => `M${t.map(p).join("L")}`).join("");
  const area = trechos.map((t) => `M${Math.round(x(t[0]))} 28L${t.map(p).join("L")}L${Math.round(x(t[t.length - 1]))} 28z`).join("");
  return (
    <span className="hc-mini" aria-hidden="true">
      <svg viewBox="0 0 200 30" preserveAspectRatio="none"><path d={area} className="hc-mini-area" /><path d={linha} className="hc-mini-linha" vectorEffect="non-scaling-stroke" /></svg>
      {valores[atual] !== null && <i style={{ left: `${(atual / (n - 1)) * 100}%`, top: `${(y(valores[atual]!) / 30) * 100}%` }} />}
    </span>
  );
}

/** O peso como um anel que se fecha aos 100 %. */
function Anel({ p }: { p: number }) {
  const c = 2 * Math.PI * 8;
  return (
    <svg className="hc-anel" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx={11} cy={11} r={8} className="hc-anel-fundo" />
      <circle cx={11} cy={11} r={8} className="hc-anel-peso" strokeDasharray={`${(Math.min(p, 100) / 100) * c} ${c}`} transform="rotate(-90 11 11)" />
    </svg>
  );
}

export function HistoricoContas({ dados, todas = false, inicial = "r" }: { dados: Dados; todas?: boolean; inicial?: LadoHistorico["id"] }) {
  const { anos, lados } = dados;
  const [id, setId] = useState<LadoHistorico["id"]>(inicial);
  const [chave, setChave] = useState<string | null>(null);
  const [emPeso, setEmPeso] = useState(false);
  const [k, setK] = useState(anos.length - 1);
  const lado = lados.find((l) => l.id === id) ?? lados[0];
  const peso = (v: number | null, i: number) => (v !== null && lado.total[i] ? (v / lado.total[i]!) * 100 : null);

  const cores = id === "i" ? {} : CORES[id];
  const camadas: Camada[] = useMemo(() => {
    if (id === "i") return [];
    const caps = lado.linhas.filter((l) => !l.nivel);
    const com = Object.entries(CORES[id]).flatMap(([c, cor]) => { const l = caps.find((x) => x.chave === c); return l ? [{ chave: c, nome: l.nome, cor, valores: l.valores }] : []; });
    const resto = caps.filter((l) => !(l.chave in CORES[id]));
    return resto.length ? [...com, { chave: "outras", nome: id === "r" ? "Outras receitas" : "Outras despesas", cor: 0, valores: somar(resto.map((l) => l.valores), anos.length) }] : com;
  }, [id, lado, anos.length]);

  const linha: LinhaHistorico | null = lado.linhas.find((l) => l.chave === chave) ?? null;
  const naPilha = camadas.find((c) => c.chave === chave) ?? null;
  const pai = linha?.nivel ? [...lado.linhas].slice(0, lado.linhas.indexOf(linha)).reverse().find((l) => !l.nivel) : null;
  const serie = naPilha?.valores ?? linha?.valores ?? lado.total;
  const nome = naPilha?.nome ?? linha?.nome ?? lado.nomeTotal;
  const escolhido = naPilha ?? linha;
  // Uma rubrica que não é uma camada (o IMI, os juros…) desenha-se sozinha, com a cor da rubrica de cima
  const desenho: Camada[] = linha && !naPilha ? [{ chave: linha.chave, nome: linha.nome, cor: cores[(pai ?? linha).chave] ?? 0, valores: linha.valores }] : camadas;

  return (
    <div className={`hc hc-${id}`}>
      <div className="arv-controlos">
        <Seletor legenda="Ver" valor={id} opcoes={lados.map((l) => ({ valor: l.id, rotulo: l.nome }))} onMudar={(v) => { setId(v as LadoHistorico["id"]); setChave(null); }} />
        {id !== "i" && !(linha && !naPilha) && <Seletor legenda="Medida" valor={emPeso ? "p" : "e"} opcoes={[{ valor: "e", rotulo: "Em euros" }, { valor: "p", rotulo: "Em %" }]} onMudar={(v) => setEmPeso(v === "p")} />}
      </div>
      {id === "i" ? (
        <MapaCalor
          colunas={anos}
          linhas={lado.linhas.map((l) => ({ chave: l.chave, nome: l.nome, valores: l.valores.map((v, i) => peso(v, i)) }))}
          limites={[0.05, 3, 8, 15, 30]}
          textoClasses={["Nada", "30 % ou mais do investimento do ano"]}
          ler={(l, i) => {
            const v = lado.linhas.find((x) => x.chave === l.chave)?.valores[i] ?? null;
            return v === null ? `sem dados em ${anos[i]}` : `${euros(v)} em ${anos[i]}, ${percentagem(peso(v, i) ?? 0)} do investimento${todas ? "" : ` (${percentagem((lado.linhas.find((x) => x.chave === l.chave)?.todas?.[i] ?? 0) / 10)} em todas as câmaras)`}`;
          }}
          atual={k}
          aoMudar={setK}
          rotulo={`Investimento por tipo de obra, de ${anos[0]} a ${anos[anos.length - 1]}`}
          fim={(l, i) => { const v = lado.linhas.find((x) => x.chave === l.chave)?.valores[i]; return v ? euros(v) : "—"; }}
        />
      ) : (
        <>
          <div className="hc-foco">
            <div className="hc-foco-texto">
              <p className="arv-foco-caminho">{escolhido ? [lado.nomeTotal, naPilha ? null : pai?.nome].filter(Boolean).join(" › ") : todas ? "Todas as câmaras" : "Total"}</p>
              <p className="arv-foco-nome">{nome}</p>
              <p className="hc-foco-valor" aria-live="polite">
                {serie[k] === null ? <b>Sem dados</b> : <b>{euros(serie[k]!)}</b>}
                <span>em {anos[k]}{escolhido && peso(serie[k], k) !== null && <>, {percentagem(peso(serie[k], k)!)} do total</>}</span>
              </p>
              {escolhido && <button type="button" className="hc-voltar" data-sem-imagem="" onClick={() => setChave(null)}>Ver o total</button>}
            </div>
            <AreasEmpilhadas
              key={linha && !naPilha ? linha.chave : id}
              anos={anos}
              camadas={desenho}
              atual={k}
              aoMudar={setK}
              escolhida={naPilha?.chave ?? null}
              aoEscolher={(c) => setChave(c === chave ? null : c)}
              peso={emPeso && !(linha && !naPilha)}
              formatar={euros}
              rotulo={`${nome}, de ${anos[0]} a ${anos[anos.length - 1]}`}
            />
          </div>
          <div className="hc-cabeca" aria-hidden="true">
            <span>Rubrica</span><span>De {anos[0]} a {anos[anos.length - 1]}</span><span>{anos[k]}</span><span>Peso</span>{!todas && <span>Todas as câmaras</span>}
          </div>
          <ul className={`hc-linhas${todas ? " hc-sem-todas" : ""}`}>
            {lado.linhas.map((l, j) => {
              const v = l.valores[k];
              const p = peso(v, k);
              const t = l.todas?.[k];
              const mae = l.nivel ? [...lado.linhas.slice(0, j)].reverse().find((x) => !x.nivel) ?? l : l;
              return (
                <li key={l.chave} className={`gc-${cores[mae.chave] ?? 0}${l.nivel ? " hc-parte" : ""}`}>
                  <button type="button" aria-pressed={l.chave === chave} onClick={() => setChave(l.chave === chave ? null : l.chave)}>
                    <span className="hc-nome">{!l.nivel && <span className="gc-ponto" />}{l.nome}</span>
                    <Mini valores={l.valores} atual={k} />
                    <span className="hc-valor">{v === null ? (lado.total[k] !== null ? "—" : "sem dados") : euros(v)}</span>
                    <span className="hc-peso"><Anel p={p ?? 0} /><b>{p === null ? "—" : percentagem(p)}</b></span>
                    {!todas && <span className="hc-todas"><span className="hc-todas-rotulo">Todas as câmaras: </span>{t == null ? "—" : percentagem(t / 10)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
