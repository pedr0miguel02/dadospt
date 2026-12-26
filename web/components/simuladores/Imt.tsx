"use client";

/**
 * Simulador do IMT e do imposto do selo na compra de uma casa. As taxas e os escalões são os do Código
 * do IMT e da Tabela Geral do Imposto do Selo em vigor, lidos do Portal das Finanças (pipeline).
 * A escada mostra como o preço se reparte pelos escalões: a largura de cada degrau é a parte do preço,
 * a altura é a taxa e a área é o imposto.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import { calcularCompra, escaloesRegioes, type Jovem, type TipoImovel } from "@/lib/imtCalc";
import type { TaxasIMT, TaxasSelo } from "@/lib/taxasLegaisTipos";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { SetaMetodo } from "./SetaMetodo";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";
import { fatiasDe } from "@/lib/imagemSimuladores";

const euros = (v: number) => `${numero(v, 2)} €`;
const eurosRedondo = (v: number) => `${numero(v, 0)} €`;
const pct = (v: number) => `${numero(v, Number.isInteger(v) ? 0 : 1)} %`;

const TIPOS: { valor: TipoImovel; rotulo: string }[] = [
  { valor: "hpp", rotulo: "Habitação própria e permanente" },
  { valor: "habitacao", rotulo: "Outra habitação (secundária ou para arrendar)" },
  { valor: "outros_urbanos", rotulo: "Outro prédio urbano (loja, escritório, terreno para construção)" },
  { valor: "rusticos", rotulo: "Prédio rústico" },
];

function Escada({ partes, valor, unica, taxaMax }: { partes: { de: number; ate: number; taxa: number; imposto: number }[]; valor: number; unica: boolean; taxaMax: number }) {
  const [sobre, setSobre] = useState<number | null>(null);
  const caixa = useRef<HTMLElement>(null);
  const [W, setW] = useState(960);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth - 40))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 560 ? 200 : 230, base = H - 30, topo = 22, esq = 4;
  const x = (v: number) => esq + (v / valor) * (W - esq - 4);
  const y = (t: number) => base - (t / taxaMax) * (base - topo);
  const ativo = sobre !== null ? partes[sobre] : null;
  return (
    <figure className="sim-escada" ref={caixa}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={partes.map((p) => `de ${eurosRedondo(p.de)} a ${eurosRedondo(p.ate)}: ${pct(p.taxa)}, ${euros(p.imposto)}`).join("; ")}>
        <line x1={esq} x2={W - 4} y1={base} y2={base} className="sim-escada-chao" />
        {partes.map((p, k) => {
          const largura = Math.max(1.5, x(p.ate) - x(p.de));
          return (
            <g key={k} onPointerEnter={() => setSobre(k)} onPointerLeave={() => setSobre(null)} onClick={() => setSobre(k)} data-ativo={sobre === k || undefined}>
              <rect x={x(p.de)} y={y(p.taxa)} width={largura} height={Math.max(0, base - y(p.taxa))} className="sim-escada-degrau" style={{ "--t": p.taxa / taxaMax } as React.CSSProperties} />
              {p.taxa === 0 && <rect x={x(p.de)} y={base - 3} width={largura} height={3} className="sim-escada-isento" />}
              {largura > 34 && (
                <text x={x(p.de) + largura / 2} y={Math.min(base - 8, y(p.taxa) - 7)} textAnchor="middle" className="sim-escada-taxa">{pct(p.taxa)}</text>
              )}
            </g>
          );
        })}
        <text x={esq} y={H - 8} className="sim-escada-eixo">0 €</text>
        <text x={W - 4} y={H - 8} textAnchor="end" className="sim-escada-eixo">{eurosRedondo(valor)}</text>
      </svg>
      <figcaption className="sim-escada-legenda" aria-live="polite">
        {ativo
          ? <>De {eurosRedondo(ativo.de)} a {eurosRedondo(ativo.ate)}: {pct(ativo.taxa)}, <strong>{euros(ativo.imposto)}</strong> de IMT.</>
          : unica
            ? "Neste valor, a taxa aplica-se a todo o preço e não por escalões."
            : "Cada degrau é a parte do preço incluída num escalão: a altura é a taxa e a área é o imposto. Passe o rato ou toque num degrau."}
      </figcaption>
    </figure>
  );
}

export function SimuladorImt({ imt, selo, ano }: { imt: TaxasIMT; selo: TaxasSelo; ano: string }) {
  const [valor, setValor] = useState<number | null>(250000);
  const [tipo, setTipo] = useState<TipoImovel>("hpp");
  const [regiao, setRegiao] = useState<"continente" | "regioes">("continente");
  const [jovem, setJovem] = useState<Jovem>("nao");
  const [naoResidente, setNaoResidente] = useState(false);
  const [credito, setCredito] = useState<number | null>(null);
  const [prazo, setPrazo] = useState("30");

  const habitacao = tipo === "hpp" || tipo === "habitacao";
  const dados = useMemo(() => (valor ? {
    valor, tipo, regioes: regiao === "regioes", jovem: tipo === "hpp" && !naoResidente ? jovem : ("nao" as Jovem),
    naoResidente: habitacao && naoResidente, credito: credito ?? 0, prazoAnos: Number(prazo),
  } : null), [valor, tipo, regiao, jovem, naoResidente, credito, prazo, habitacao]);
  const r = useMemo(() => (dados ? calcularCompra(dados, imt, selo) : null), [dados, imt, selo]);
  const animado = useAnimado(r?.total ?? 0);
  const outras = useMemo(() => {
    if (!dados || !habitacao) return [];
    const casos: { nome: string; d: typeof dados }[] = [
      { nome: "Habitação própria e permanente", d: { ...dados, tipo: "hpp", jovem: "nao", naoResidente: false } },
      { nome: "Primeira casa de um jovem até 35 anos", d: { ...dados, tipo: "hpp", jovem: "todos", naoResidente: false } },
      { nome: "Habitação secundária ou para arrendar", d: { ...dados, tipo: "habitacao", jovem: "nao", naoResidente: false } },
    ];
    if (imt.nao_residentes) casos.push({ nome: "Comprador não residente", d: { ...dados, naoResidente: true, jovem: "nao" } });
    return casos.map((c) => ({ nome: c.nome, r: calcularCompra({ ...c.d, credito: 0 }, imt, selo) }));
  }, [dados, habitacao, imt, selo]);
  const taxaMax = Math.max(8, ...(r?.partes.map((p) => p.taxa) ?? [8]));
  const escaloes = regiao === "regioes" ? escaloesRegioes(imt.hpp) : imt.hpp;

  // A imagem para partilhar: os impostos da compra, as partes e a mesma casa noutras situações
  useImagemSimulador(() => {
    if (!r || !valor) return null;
    const poupa = r.imtSemJovem - r.imt + r.seloCompraSemJovem - r.seloCompra;
    const partes: Visual[] = [
      {
        tipo: "manchete",
        rotulo: "Impostos a pagar na compra",
        valor: numero(r.total, 2),
        sufixo: "€",
        frase: `Casa de **${eurosRedondo(valor)}**: o IMT e o imposto do selo da compra são ${numero(((r.imt + r.seloCompra) / valor) * 100, 2)} % do valor da casa.${poupa > 0.5 ? ` Com o IMT Jovem, poupa **${euros(poupa)}**.` : ""}`,
      },
      {
        tipo: "fatias",
        partes: fatiasDe([
          { id: "capital", nome: "IMT", valor: r.imt },
          { id: "selo", nome: "Imposto do selo da compra", valor: r.seloCompra },
          { id: "juros", nome: "Imposto do selo do crédito", valor: r.seloCredito },
        ], r.total),
      },
    ];
    if (outras.length) {
      partes.push({
        tipo: "barras",
        coluna: "Comparação com outras situações (IMT e imposto do selo da compra)",
        itens: outras.map((o) => ({ nome: o.nome, valor: o.r.imt + o.r.seloCompra, texto: euros(o.r.imt + o.r.seloCompra), cor: "#1764f2" })),
      });
    }
    return { visual: { tipo: "compor", partes } };
  });

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do IMT e do imposto do selo">
        <div className="sim-campos">
          <CampoValor rotulo="Valor da casa" valor={valor} onMudar={setValor} unidade="€" casas={0} maximo={1e9}
            info="O imposto incide sobre o maior de dois valores: o preço da escritura ou o valor patrimonial tributário (VPT), que está na caderneta predial." />
          <div className="sim-campo">
            <span className="sim-rotulo">Finalidade</span>
            <ListaPendente rotulo="Finalidade" mostrarRotulo={false} opcoes={TIPOS} valor={tipo} onMudar={(v) => setTipo(v as TipoImovel)} />
          </div>
          <Seletor legenda="Onde" opcoes={[{ valor: "continente", rotulo: "Continente" }, { valor: "regioes", rotulo: "Açores ou Madeira" }]} valor={regiao} onMudar={(v) => setRegiao(v as "continente" | "regioes")}
            info="Nas regiões autónomas, os escalões da habitação são 25 % mais altos." />
          {tipo === "hpp" && !naoResidente && (
            <Seletor
              legenda="IMT Jovem"
              opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "todos", rotulo: "Sim" }, { valor: "metade", rotulo: "Só um de dois" }]}
              valor={jovem}
              onMudar={(v) => setJovem(v as Jovem)}
              info={<>Para quem tem 35 anos ou menos, compra a primeira habitação própria e permanente, não é dependente no IRS desse ano e não teve casa (nem parte de uma) nos três anos anteriores. «Só um de dois» é um casal em que apenas um cumpre as condições: cada um paga metade, com a sua tabela.</>}
            />
          )}
          {habitacao && imt.nao_residentes && (
            <label className="sim-caixa">
              <input type="checkbox" checked={naoResidente} onChange={(e) => setNaoResidente(e.target.checked)} />
              <span>
                O comprador não é residente fiscal em Portugal
                <Info sobre="os não residentes">
                  Desde 2026, quem não é residente paga {pct(imt.nao_residentes)} sobre todo o valor, sem isenções, exceto se já foi residente, se passar a sê-lo nos dois anos seguintes ou se arrendar a casa para habitação dentro dos limites da lei. Nos dois últimos casos,
                  a diferença é devolvida a pedido.
                </Info>
              </span>
            </label>
          )}
          <div className="sim-linha">
            <CampoValor rotulo="Crédito à habitação" valor={credito} onMudar={setCredito} unidade="€" casas={0} maximo={1e9}
              info="Opcional. O empréstimo também paga imposto do selo, sobre o montante, no início." />
            <div className="sim-campo">
              <span className="sim-rotulo">Prazo do crédito</span>
              <ListaPendente rotulo="Prazo do crédito" mostrarRotulo={false} opcoes={Array.from({ length: 40 }, (_, i) => ({ valor: String(i + 1), rotulo: `${i + 1} ${i ? "anos" : "ano"}` }))} valor={prazo} onMudar={setPrazo} />
            </div>
          </div>
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {!r || !valor ? (
            <p className="sim-frase">Escreva o valor da casa para ver os impostos.</p>
          ) : (
            <>
              <p className="sim-frase">Impostos a pagar na compra</p>
              <p className="sim-grande"><span className="numero">{numero(animado, 2)}</span><span className="unidade">€</span></p>
              <div className="sim-conta">
                <p className="sim-conta-linha"><span>IMT{r.taxaFixa !== null ? ` (${pct(r.taxaFixa)})` : ""}</span><span>{euros(r.imt)}</span></p>
                <p className="sim-conta-linha"><span>Imposto do selo da compra ({pct(selo.aquisicao_imoveis)})</span><span>{euros(r.seloCompra)}</span></p>
                {r.seloCredito > 0 && <p className="sim-conta-linha"><span>Imposto do selo do crédito</span><span>{euros(r.seloCredito)}</span></p>}
                <p className="sim-conta-linha"><span>Em percentagem do valor da casa</span><span>{numero(((r.imt + r.seloCompra) / valor) * 100, 2)}{" "}%</span></p>
              </div>
              {r.imtSemJovem - r.imt + r.seloCompraSemJovem - r.seloCompra > 0.5 && (
                <p className="sim-poupanca">Com o IMT Jovem, poupa <strong>{euros(r.imtSemJovem - r.imt + r.seloCompraSemJovem - r.seloCompra)}</strong>.</p>
              )}
              <p className="sim-grande-nota">O IMT e o imposto do selo pagam-se antes da escritura. Os registos e a escritura têm custos adicionais.</p>
            </>
          )}
        </div>
      </section>

      {r && valor && r.partes.length > 0 && (
        <section className="sim-secao" aria-labelledby="sim-escada-titulo">
          <h2 id="sim-escada-titulo">Escalões do IMT<Info rotulo="Como se lê este gráfico"><Ler>Cada degrau é uma parte do preço da casa. A altura é a taxa aplicada a essa parte e a área é o imposto. A taxa mais alta aplica-se apenas à parte do preço no último degrau.</Ler></Info></h2>
          <p className="sim-sub">
            {r.tabela === "fixa"
              ? `Uma só taxa, ${pct(r.taxaFixa ?? 0)}, sobre todo o valor.`
              : r.unica
                ? "Acima do penúltimo escalão aplica-se uma taxa única a todo o preço."
                : r.tabela === "metade"
                  ? "Escalões do comprador sem IMT Jovem. O outro comprador paga a sua metade com a tabela dos jovens."
                  : "O IMT é calculado por escalões: a cada parte do preço aplica-se a taxa do respetivo escalão."}
          </p>
          <Escada partes={r.partes} valor={valor} unica={r.unica} taxaMax={taxaMax} />
        </section>
      )}

      {outras.length > 0 && r && (
        <section className="sim-secao" aria-labelledby="sim-outras">
          <h2 id="sim-outras">Comparação com outras situações</h2>
          <ul className="sim-cenarios">
            {outras.map((o) => {
              const total = o.r.imt + o.r.seloCompra;
              const meu = r.imt + r.seloCompra;
              return (
                <li key={o.nome}>
                  <span>{o.nome}</span>
                  <strong>{euros(total)}</strong>
                  <small className={total > meu + 0.5 ? "sim-mais" : total < meu - 0.5 ? "sim-menos" : ""}>{Math.abs(total - meu) < 0.5 ? "O mesmo" : `${total > meu ? "+" : "−"}${euros(Math.abs(total - meu))}`}</small>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <details className="sim-secao sim-metodo">
        <summary><h2 id="sim-escaloes">Os escalões de {ano}</h2><SetaMetodo /></summary>
        <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
          <table className="sim-tabela">
            <caption>Habitação própria e permanente, {regiao === "regioes" ? "Açores e Madeira" : "continente"}.</caption>
            <thead><tr><th scope="col">Valor</th><th scope="col">Taxa</th></tr></thead>
            <tbody>
              {escaloes.map((e, k) => (
                <tr key={k}>
                  <td className="sim-ano">{k === 0 ? `Até ${eurosRedondo(e.ate!)}` : e.ate === null ? `Mais de ${eurosRedondo(escaloes[k - 1].ate!)}` : `De ${eurosRedondo(escaloes[k - 1].ate!)} a ${eurosRedondo(e.ate)}`}</td>
                  <td>{pct(e.taxa)}{e.unica ? " sobre o valor todo" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
