"use client";

/**
 * Simulador do IMI e mapa das taxas por concelho. As taxas são as que cada município comunicou à
 * Autoridade Tributária (Portal das Finanças); o imposto estimado é VPT × taxa, menos a dedução
 * do IMI familiar quando o município a aplica.
 */
import { guardarEndereco } from "@/lib/endereco";
import { deLugar } from "@/lib/lugares";
import { useEffect, useMemo, useRef, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";

import { CaixaProcura } from "./CaixaProcura";
import { MapaTerritorio } from "@/components/MapaTerritorio";
import { Seletor } from "@/components/Seletor";
import type { ClasseMapa } from "@/lib/escalaMapa";
import { numero } from "@/lib/formato";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { estimarImi, type TaxaImi } from "@/lib/simuladoresCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";

export interface ConcelhoImi { codigo: string; nome: string; distrito: string }

/** Taxa dos prédios rústicos fixada na lei (CIMI, art. 112.º), quando a AT não a indica. */
const RUSTICOS = 0.8;
const tresCasas = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) > 1e-9;
const pct = (v: number) => `${numero(v, tresCasas(v) ? 3 : 2)} %`;

/** Quando se paga (CIMI, art. 120.º). */
function pagamento(meses: string[], ano: number): string {
  if (meses.length === 1) return `Pagamento único, em maio de ${ano}.`;
  const lista = meses.length === 2 ? meses.join(" e ") : `${meses.slice(0, -1).join(", ")} e ${meses[meses.length - 1]}`;
  return `Paga-se em ${meses.length === 2 ? "duas" : "três"} prestações, em ${lista} de ${ano}; também se pode pagar tudo em maio.`;
}
const euros = (v: number) => `${numero(v, 2)}\u00a0€`;
const montante = (v: number) => `${numero(v, Number.isInteger(v) ? 0 : 2)}\u00a0€`;

/** «UNIAO DAS FREGUESIAS DE X E Y» → «União das Freguesias de X e Y» (os nomes vêm em maiúsculas). */
function nomeFreguesia(t: string): string {
  if (/[a-zà-ú]/.test(t)) return t;
  const pequenas = new Set(["de", "da", "do", "das", "dos", "e", "a", "o"]);
  return t
    .toLowerCase()
    .split(/(\s+|-|\()/)
    .map((p, i) => (i > 0 && pequenas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join("");
}

/** Cinco classes fixas, iguais em todos os anos, para o mapa poder comparar-se de ano para ano. */
const LIMITES = [0.3, 0.35, 0.4, 0.45];
function escalaImi(linhas: { codigo: string; valor: number }[]): { porCodigo: Map<string, number>; classes: ClasseMapa[] } {
  const classe = (v: number) => (v <= LIMITES[0] + 1e-9 ? 0 : v < LIMITES[1] - 1e-9 ? 1 : v < LIMITES[2] - 1e-9 ? 2 : v < LIMITES[3] - 1e-9 ? 3 : 4);
  const porCodigo = new Map(linhas.map((l) => [l.codigo, classe(l.valor)]));
  const rotulos = ["Até 0,30 %", "Mais de 0,30 % e menos de 0,35 %", "De 0,35 % a menos de 0,40 %", "De 0,40 % a menos de 0,45 %", "0,45 % ou mais"];
  const usadas = new Set(porCodigo.values());
  return { porCodigo, classes: rotulos.map((rotulo, indice) => ({ indice, rotulo })).filter((c) => usadas.has(c.indice)) };
}

export function SimuladorImi({ anos, taxas, concelhos, incompleto, fonte, url }: {
  /** Anos com taxas, do mais antigo ao mais recente. */
  anos: string[];
  taxas: Record<string, Record<string, TaxaImi>>;
  concelhos: ConcelhoImi[];
  /** Ano em curso, cujas taxas os municípios ainda estão a comunicar (até 31 de dezembro). */
  incompleto: string | null;
  fonte: string;
  url: string;
}) {
  const [codigo, setCodigo] = useState("1106");
  const [ano, setAno] = useState(anos[anos.length - 1]);
  const [tipo, setTipo] = useState<"urbano" | "rustico">("urbano");
  const [hpp, setHpp] = useState<"sim" | "nao">("sim");
  const [vpt, setVpt] = useState<number | null>(100000);
  const [freguesia, setFreguesia] = useState<string>("");
  const [dependentes, setDependentes] = useState("0");
  const painel = useRef<HTMLElement>(null);

  // Ligação partilhável: ?concelho=1106&ano=2025&vpt=100000
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("concelho");
    const a = q.get("ano");
    const v = Number(q.get("vpt"));
    if (c && concelhos.some((x) => x.codigo === c)) setCodigo(c);
    if (a && anos.includes(a)) setAno(a);
    if (q.get("vpt") && Number.isFinite(v) && v >= 0) setVpt(v);
  }, [anos, concelhos]);
  useEffect(() => {
    const q = new URLSearchParams({ concelho: codigo, ano });
    if (vpt !== null) q.set("vpt", String(vpt));
    guardarEndereco(`${window.location.pathname}?${q}`);
  }, [codigo, ano, vpt]);

  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar("concelho", null, false).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, []);

  const concelho = concelhos.find((c) => c.codigo === codigo) ?? concelhos[0];
  // Ano em curso sem taxa publicada: usa-se a do ano anterior como referência, e diz-se
  const anterior = String(Number(ano) - 1);
  const regAno: TaxaImi | undefined = taxas[ano]?.[codigo];
  const usaAnterior = !regAno && ano === incompleto && !!taxas[anterior]?.[codigo];
  const reg: TaxaImi | undefined = regAno ?? (usaAnterior ? taxas[anterior][codigo] : undefined);
  const anoTaxa = usaAnterior ? anterior : ano;
  const freguesias = useMemo(() => Object.entries(reg?.freguesias ?? {}).sort((a, b) => a[0].localeCompare(b[0], "pt")), [reg]);
  // A freguesia escolhida tem de existir no concelho e no ano; sem taxa geral, escolhe-se a primeira
  useEffect(() => {
    if (freguesia && !freguesias.some(([n]) => n === freguesia)) setFreguesia("");
    if (!freguesia && reg && reg.taxa === null && freguesias.length) setFreguesia(freguesias[0][0]);
  }, [freguesias, freguesia, reg]);

  const taxaFreguesia = freguesia ? reg?.freguesias?.[freguesia] : undefined;
  const taxa = !reg ? null : tipo === "rustico" ? reg.rusticos ?? RUSTICOS : taxaFreguesia ?? reg.taxa;
  // IMI familiar: só no prédio de habitação própria e permanente. No ano em curso, sem dedução
  // indicada pela AT, mostram-se as do ano anterior como referência.
  const deducaoAnterior = ano === incompleto && !reg?.deducao ? taxas[anterior]?.[codigo]?.deducao : undefined;
  const deducoesDoMunicipio = reg?.deducao ?? deducaoAnterior;
  // Ano a que pertencem os valores da dedução mostrados (o anterior, quando os do ano escolhido ainda não existem)
  const anoDeducao = reg?.deducao ? anoTaxa : deducaoAnterior ? anterior : ano;
  const deducoes = tipo === "urbano" && hpp === "sim" ? deducoesDoMunicipio : undefined;
  const deducao = deducoes && dependentes !== "0" ? deducoes[dependentes] ?? 0 : 0;
  const estimativa = vpt !== null && taxa !== null ? estimarImi(vpt, taxa, deducao) : null;
  const animado = useAnimado(estimativa?.imposto ?? 0);
  const pago = Number(ano) + 1;

  const doAno = Object.values(taxas[ano] ?? {}).map((r) => r.taxa).filter((t): t is number => t !== null);
  const minimo = doAno.length ? Math.min(...doAno) : null;
  const maximo = doAno.length ? Math.max(...doAno) : null;

  // A imagem para partilhar: o IMI em grande e a taxa do concelho entre a mais baixa e a mais alta
  useImagemSimulador(() => {
    if (!reg || taxa === null || !estimativa || vpt === null) return null;
    const partes: Visual[] = [{
      tipo: "manchete",
      rotulo: `${concelho.nome}: IMI de ${ano}, pago em ${pago}`,
      valor: numero(estimativa.imposto, 2),
      sufixo: "€",
      frase: `**${montante(vpt)}** de valor patrimonial tributário à taxa de **${pct(taxa)}**${estimativa.deducao > 0 ? `, menos ${euros(estimativa.deducao)} de IMI familiar` : ""}.${estimativa.prestacoes.length ? ` ${pagamento(estimativa.prestacoes, pago)}` : ""}`,
    }];
    if (tipo === "urbano" && minimo !== null && maximo !== null) {
      partes.push({
        tipo: "barras",
        coluna: `Taxa de IMI dos prédios urbanos em ${ano}${ano === incompleto ? " (nos concelhos já publicados)" : ""}`,
        itens: [
          { nome: "A mais baixa dos concelhos", valor: minimo, texto: pct(minimo), cor: "#8fa6ea" },
          {
            nome: concelho.nome,
            detalhe: [taxaFreguesia !== undefined ? freguesia : "", usaAnterior ? `taxa de ${anterior}` : ""].filter(Boolean).join(", ") || undefined,
            valor: taxa, texto: pct(taxa), cor: "#1764f2", realce: true,
          },
          { nome: "A mais alta dos concelhos", valor: maximo, texto: pct(maximo), cor: "#8fa6ea" },
        ],
      });
    }
    return { visual: { tipo: "compor", partes } };
  });
  const nomeDistrito = new Map(concelhos.map((c) => [c.codigo, c.distrito]));

  const opcoesConcelhos = concelhos
    .map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.distrito }))
    .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt") || a.rotulo.localeCompare(b.rotulo, "pt"));
  const opcoesAnos = [...anos].reverse().map((a) => ({ valor: a, rotulo: `${a}, pago em ${Number(a) + 1}` }));

  const valoresMapa = useMemo(() => {
    const r: Record<string, Record<string, number>> = {};
    for (const a of anos) {
      r[a] = {};
      for (const [c, t] of Object.entries(taxas[a] ?? {})) if (t.taxa !== null) r[a][c] = t.taxa;
    }
    return r;
  }, [anos, taxas]);

  return (
    <>
      <section className="sim-painel" aria-labelledby="sim-imi-titulo" ref={painel} style={{ scrollMarginTop: "calc(var(--cabecalho) + 16px)" }}>
        <header className="sim-painel-cabeca">
          <h2 id="sim-imi-titulo">Simulador do IMI {ano}</h2>
          <p>
            Imposto de {ano}, pago em {pago}.
            {ano === incompleto && ` As câmaras têm até 31 de dezembro para comunicar as taxas: ${Object.keys(taxas[ano] ?? {}).length} de ${concelhos.length} já estão publicadas.`}
          </p>
        </header>
        <div className="sim-campos">
          <div className="sim-campo">
            <span className="sim-rotulo">Concelho do prédio</span>
            <CaixaProcura rotulo="Concelho" placeholder="Escreva o nome do concelho" opcoes={opcoesConcelhos} valor={codigo} onMudar={setCodigo} />
          </div>
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">Ano do imposto</span>
              <ListaPendente rotulo="Ano do imposto" mostrarRotulo={false} opcoes={opcoesAnos} valor={ano} onMudar={setAno} />
            </div>
            <div className="sim-campo sim-campo-seletor">
              <Seletor
                legenda="Tipo de prédio"
                opcoes={[{ valor: "urbano", rotulo: "Urbano" }, { valor: "rustico", rotulo: "Rústico" }]}
                valor={tipo}
                onMudar={(v) => setTipo(v as "urbano" | "rustico")}
              />
            </div>
          </div>
          <CampoValor
            rotulo="Valor patrimonial tributário (VPT)"
            valor={vpt}
            onMudar={setVpt}
            unidade="€"
            maximo={1e10}
            info="Está na caderneta predial do prédio (Portal das Finanças, em Imóveis) e na nota de cobrança do IMI."
          />
          {tipo === "urbano" && freguesias.length > 0 && (
            <div className="sim-campo">
              <span className="sim-rotulo">
                Freguesia
                <Info sobre="a taxa por freguesia">Em {anoTaxa}, o município fixou taxas por freguesia.</Info>
              </span>
              <ListaPendente
                rotulo="Freguesia"
                mostrarRotulo={false}
                procurar={freguesias.length > 8}
                opcoes={[
                  ...(reg?.taxa !== null && reg?.taxa !== undefined ? [{ valor: "", rotulo: `Taxa geral do município (${pct(reg.taxa)})` }] : []),
                  ...freguesias.map(([n, t]) => ({ valor: n, rotulo: `${nomeFreguesia(n)} (${pct(t)})` })),
                ]}
                valor={freguesia}
                onMudar={setFreguesia}
              />
            </div>
          )}
          {tipo === "urbano" && (
            <div className="sim-campo">
              <Seletor
                legenda="Habitação própria e permanente"
                opcoes={[{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }]}
                valor={hpp}
                onMudar={(v) => setHpp(v as "sim" | "nao")}
                info={<>
                  «Sim» quando é a morada fiscal de quem reside no prédio: pode beneficiar da dedução do IMI familiar, se tiver dependentes a cargo
                  {deducoesDoMunicipio ? "" : ` (o município não a aplica em ${ano}, segundo o Portal das Finanças)`}. «Não» numa casa de
                  férias, arrendada, devoluta ou com outro uso: não há dedução do IMI familiar.
                </>}
              />
            </div>
          )}
          {deducoes && (
            <div className="sim-campo">
              <Seletor
                legenda="Dependentes a cargo"
                opcoes={[{ valor: "0", rotulo: "Nenhum" }, { valor: "1", rotulo: "1" }, { valor: "2", rotulo: "2" }, { valor: "3", rotulo: "3 ou mais" }]}
                valor={dependentes}
                onMudar={setDependentes}
                info={<>
                  IMI familiar do município{anoDeducao !== ano ? ` em ${anoDeducao} (os valores de ${ano} ainda não estão no Portal das Finanças)` : ` em ${ano}`}:{" "}
                  {(["1", "2", "3"] as const).map((k) => `${montante(deducoes[k] ?? 0)} com ${k === "3" ? "3 ou mais dependentes" : k === "1" ? "1 dependente" : "2"}`).join("; ")}.
                </>}
              />
            </div>
          )}
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          <p className="sim-frase">
            <strong>{concelho.nome}</strong>: IMI de {ano}, pago em {pago}
          </p>
          {!reg ? (
            <p className="sim-aviso">
              {ano === incompleto
                ? <>A taxa de {ano} deste município ainda não está no Portal das Finanças. Os municípios têm até 31 de dezembro para a comunicar; sem comunicação, aplica-se a taxa mínima (0,3 % nos prédios urbanos).</>
                : <>A Autoridade Tributária não indica a taxa deste município para {ano}.</>}
            </p>
          ) : taxa === null ? (
            <p className="sim-aviso">
              {freguesias.length
                ? <>Escolha a freguesia do prédio: em {anoTaxa}, o município só tem taxas por freguesia.</>
                : <>Em {anoTaxa}, o município fixou só taxas por freguesia. O simulador inclui as dos três anos mais recentes; as de {anoTaxa} estão no <a href={url}>Portal das Finanças</a>.</>}
            </p>
          ) : estimativa === null ? (
            <p className="sim-frase">Escreva o valor patrimonial tributário para ver a estimativa.</p>
          ) : (
            <>
              {usaAnterior && (
                <p className="sim-aviso">
                  A taxa de {ano} deste município ainda não está no Portal das Finanças: os municípios têm até 31 de dezembro para a
                  comunicar e, sem comunicação, aplica-se a taxa mínima (0,3 % nos prédios urbanos). Esta estimativa usa a taxa de{" "}
                  {anterior}.
                </p>
              )}
              <p className="sim-grande">
                <span className="numero">{numero(animado, 2)}</span>
                <span className="unidade">€</span>
              </p>
              <div className="sim-conta">
                <p className="sim-conta-linha">
                  <span>
                    {montante(vpt!)} × {pct(taxa)}
                    {tipo === "rustico" ? " (prédios rústicos)" : taxaFreguesia !== undefined ? ` (${nomeFreguesia(freguesia)})` : ""}
                    {usaAnterior ? `, taxa de ${anterior}` : ""}
                  </span>
                  <span>{euros(estimativa.coleta)}</span>
                </p>
                {estimativa.deducao > 0 && (
                  <p className="sim-conta-linha">
                    <span>
                      IMI familiar, {dependentes === "3" ? "3 ou mais dependentes" : `${dependentes} ${dependentes === "1" ? "dependente" : "dependentes"}`}
                      {anoDeducao !== ano ? ` (valor de ${anoDeducao})` : ""}
                    </span>
                    <span>−{euros(estimativa.deducao)}</span>
                  </p>
                )}
                <p className="sim-conta-linha">
                  <span>IMI estimado</span>
                  <span>{euros(estimativa.imposto)}</span>
                </p>
              </div>
              {estimativa.prestacoes.length > 0 && <p className="sim-grande-nota">{pagamento(estimativa.prestacoes, pago)}</p>}
              {tipo === "urbano" && minimo !== null && maximo !== null && (
                <dl className="sim-numeros">
                  <div>
                    <dt>Taxa do concelho<Info sobre="a taxa do concelho">{taxaFreguesia !== undefined ? `Na freguesia escolhida, em ${anoTaxa}.` : `Taxa geral do município, em ${anoTaxa}.`}</Info></dt>
                    <dd>{pct(taxa)}</dd>
                  </div>
                  <div>
                    <dt>Taxas dos concelhos em {ano}<Info sobre="as taxas dos concelhos">{ano === incompleto ? `Da mais baixa à mais alta, nos ${doAno.length} concelhos já publicados.` : "Da mais baixa à mais alta, em todos os concelhos."}</Info></dt>
                    <dd>{pct(minimo)} a {pct(maximo)}</dd>
                  </div>
                </dl>
              )}
            </>
          )}
        </div>
      </section>

      <section className="sim-secao" aria-labelledby="sim-mapa">
        <h2 id="sim-mapa">Taxas de IMI por concelho<Info rotulo="Como se lê este gráfico"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler></Info></h2>
        <p className="sim-sub">
          A taxa geral dos prédios urbanos que cada município fixou para cada ano. Escolha um concelho no mapa para o usar no
          simulador.
        </p>
        <MapaTerritorio
          nome="Taxa de IMI dos prédios urbanos"
          nivel="concelho"
          geometria={geo}
          periodo={ano}
          onPeriodo={setAno}
          escolhido={codigo}
          onEscolher={(c) => { if (c) setCodigo(c); }}
          escala={escalaImi}
          formatarValor={(v) => numero(v, tresCasas(v) ? 3 : 2)}
          quadroExtra={(c) => (
            <>
              <p className="por-distrito-quadro-pos">{(nomeDistrito.get(c) ?? "").startsWith("Região") ? nomeDistrito.get(c) : `Distrito ${deLugar(nomeDistrito.get(c) ?? "")}`}</p>
              <button type="button" className="sim-ir-simulador" onClick={() => { setCodigo(c); painel.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                Ver o IMI estimado
              </button>
            </>
          )}
          dados={{ periodos: anos, frequencia: "anual", unidade: "%", casas: 2, continente: false, valores: valoresMapa, total: {}, fonte, url }}
          textos={{
            porNivel: "por concelho",
            ficheiro: "concelhos",
            todos: "todos os concelhos",
            descricao: "Taxa geral dos prédios urbanos fixada por cada município.",
            rotuloTotal: () => "",
            nota: ano === incompleto
              ? `As taxas de ${ano} ainda estão em publicação (${Object.keys(taxas[ano] ?? {}).length} de ${concelhos.length} publicadas): os municípios podem comunicá-las até 31 de dezembro. Alguns fixam taxas diferentes por freguesia.`
              : "Alguns municípios fixam taxas diferentes por freguesia; o mapa mostra a taxa geral.",
            fonteImagem: "Fonte: Autoridade Tributária e Aduaneira (Portal das Finanças).",
          }}
        />
      </section>
    </>
  );
}
