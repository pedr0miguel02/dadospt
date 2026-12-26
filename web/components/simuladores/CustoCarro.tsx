"use client";

/**
 * Quanto custa ter carro por ano: o combustível (ao preço médio do país, ao do posto mais barato do
 * concelho, da DGEG, ou ao que a pessoa escrever), o IUC (com as taxas do simulador do IUC), a
 * prestação do crédito e os outros custos que a pessoa indicar. O resultado aparece por ano, por mês e
 * por quilómetro, num conta-quilómetros.
 */
import { emLugar } from "@/lib/lugares";
import { useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import type { Posto } from "@/lib/combustiveis";
import { numero } from "@/lib/formato";
import { calcularIUC, type Combustivel as CombIUC, type Norma } from "@/lib/iucCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { Fatias } from "./Fatias";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { fatiasDe } from "@/lib/imagemSimuladores";

export type Energia = "gasolina95" | "gasoleo" | "gpl" | "eletrico";
export interface PrecoMedio { valor: number; periodo: string; fonte: string; url: string }
export interface ConcelhoCusto { codigo: string; nome: string; distrito: string }

const euros = (v: number) => `${numero(v, 2)} €`;
const ENERGIAS: { valor: Energia; rotulo: string }[] = [
  { valor: "gasolina95", rotulo: "Gasolina" },
  { valor: "gasoleo", rotulo: "Gasóleo" },
  { valor: "gpl", rotulo: "GPL" },
  { valor: "eletrico", rotulo: "Elétrico" },
];
const COMB_IUC: Record<Energia, CombIUC> = { gasolina95: "gasolina", gasoleo: "gasoleo", gpl: "outro", eletrico: "eletrico" };
const CAIXA = { placeholder: "Escreva ou escolha um concelho", abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome." };
const ANO_ATUAL = new Date().getFullYear();

/** O conta-quilómetros: os algarismos em rolos, como num carro. */
function ContaQuilometros({ valor, casas = 2 }: { valor: number; casas?: number }) {
  const texto = numero(valor, casas).replace(/\s| /g, "");
  return (
    <span className="sim-odometro" aria-hidden="true">
      {[...texto].map((ch, k) => (/\d/.test(ch)
        ? <span key={k} className="sim-odometro-rolo"><span style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>{"0123456789".split("").map((d) => <i key={d}>{d}</i>)}</span></span>
        : <span key={k} className="sim-odometro-sinal">{ch}</span>))}
    </span>
  );
}

export function SimuladorCustoCarro({ medios, concelhos }: { medios: Partial<Record<Energia, PrecoMedio>>; concelhos: ConcelhoCusto[] }) {
  const [energia, setEnergia] = useState<Energia>("gasolina95");
  const [consumo, setConsumo] = useState<number | null>(6);
  const [km, setKm] = useState<number | null>(15000);
  const [fontePreco, setFontePreco] = useState<"medio" | "concelho" | "escrito">("medio");
  const [concelho, setConcelho] = useState("");
  const [precoEscrito, setPrecoEscrito] = useState<number | null>(null);
  const [postos, setPostos] = useState<Posto[] | null>(null);
  const [ano, setAno] = useState(String(ANO_ATUAL - 6));
  const [mes, setMes] = useState("6");
  const [cilindrada, setCilindrada] = useState<number | null>(1200);
  const [co2, setCo2] = useState<number | null>(120);
  const [norma, setNorma] = useState<Norma>("WLTP");
  const [credito, setCredito] = useState<number | null>(null);
  const [seguro, setSeguro] = useState<number | null>(null);
  const [manutencao, setManutencao] = useState<number | null>(null);
  const [inspecao, setInspecao] = useState<number | null>(null);
  const [outros, setOutros] = useState<number | null>(null);

  // A prestação pode vir do simulador do crédito automóvel (?credito=)
  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("credito"));
    if (Number.isFinite(v) && v > 0) setCredito(Math.round(v * 100) / 100);
  }, []);
  useEffect(() => {
    if (energia === "eletrico") { setFontePreco("escrito"); setConsumo((c) => (c === 6 ? 17 : c)); }
    else { setConsumo((c) => (c === 17 ? 6 : c)); if (!medios[energia] && fontePreco === "medio") setFontePreco("concelho"); }
  }, [energia]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fontePreco !== "concelho" || postos) return;
    fetch("/dados/combustiveis.json").then((r) => (r.ok ? r.json() : null)).then((j: { postos: Posto[] } | null) => j && setPostos(j.postos)).catch(() => {});
  }, [fontePreco, postos]);

  const maisBarato = useMemo(() => {
    if (!postos || !concelho || energia === "eletrico") return null;
    const doConcelho = postos.filter((p) => p.c === concelho && p.p[energia]).sort((a, b) => a.p[energia][0] - b.p[energia][0]);
    return doConcelho[0] ?? null;
  }, [postos, concelho, energia]);
  const preco = fontePreco === "medio" ? medios[energia]?.valor ?? null : fontePreco === "concelho" ? (maisBarato ? maisBarato.p[energia][0] : null) : precoEscrito;

  const iuc = useMemo(() => calcularIUC({
    veiculo: "ligeiro", ano: Number(ano), mes: Number(mes), combustivel: COMB_IUC[energia], cilindrada: cilindrada ?? 0, co2: co2, norma, deficiencia: false,
  }), [ano, mes, energia, cilindrada, co2, norma]);

  const energiaAno = preco !== null && consumo !== null && km !== null ? (km * consumo * preco) / 100 : 0;
  const partes = [
    { id: "energia", nome: energia === "eletrico" ? "Eletricidade" : "Combustível", valor: energiaAno },
    { id: "credito", nome: "Prestações do crédito", valor: (credito ?? 0) * 12 },
    { id: "seguro", nome: "Seguro", valor: seguro ?? 0 },
    { id: "manutencao", nome: "Manutenção e pneus", valor: manutencao ?? 0 },
    { id: "iuc", nome: "IUC", valor: iuc.total },
    { id: "inspecao", nome: "Inspeção", valor: inspecao ?? 0 },
    { id: "outros", nome: "Estacionamento, portagens e outros", valor: (outros ?? 0) * 12 },
  ];
  const total = partes.reduce((s, p) => s + p.valor, 0);
  const porKm = km ? total / km : 0;
  const animado = useAnimado(total);

  // A imagem para partilhar: o custo do ano e para onde vai
  useImagemSimulador(() => (total <= 0 ? null : {
    visual: {
      tipo: "compor",
      partes: [
        {
          tipo: "manchete",
          rotulo: "Custo anual do automóvel",
          valor: numero(total, 0),
          sufixo: "€",
          frase: `**${euros(total / 12)}** por mês.`,
          lado: km ? [{ rotulo: "Custo por quilómetro", valor: numero(porKm, 2), sufixo: "€/km" }, { rotulo: "Quilómetros por ano", valor: numero(km, 0), sufixo: "km" }] : undefined,
        },
        { tipo: "fatias", titulo: "Distribuição do custo anual do automóvel", partes: fatiasDe(partes, total) },
      ],
    },
  }));
  const opcoes: OpcaoPais[] = useMemo(() => concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.distrito })), [concelhos]);
  const anos = Array.from({ length: ANO_ATUAL - 1980 }, (_, i) => String(ANO_ATUAL - i));
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const unidadeConsumo = energia === "eletrico" ? "kWh/100 km" : "l/100 km";

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do custo anual do automóvel">
        <div className="sim-campos">
          <Seletor legenda="O carro anda a" opcoes={ENERGIAS} valor={energia} onMudar={(v) => setEnergia(v as Energia)} />
          <div className="sim-linha">
            <CampoValor rotulo="Consumo" valor={consumo} onMudar={setConsumo} unidade={unidadeConsumo} casas={1} maximo={100}
              info="O consumo médio do carro. Está no computador de bordo ou na ficha técnica (o valor real é habitualmente um pouco mais alto)." />
            <CampoValor rotulo="Quilómetros por ano" valor={km} onMudar={setKm} unidade="km" casas={0} maximo={500000} />
          </div>
          {energia === "eletrico" ? (
            <CampoValor rotulo="Preço da eletricidade" valor={precoEscrito} onMudar={setPrecoEscrito} unidade="€/kWh" casas={3} maximo={5}
              info="O preço do kWh, com impostos, que paga em casa ou nos carregadores. Está na fatura." />
          ) : (
            <>
              <Seletor
                legenda="Preço do combustível"
                opcoes={[...(medios[energia] ? [{ valor: "medio", rotulo: "Média" }] : []), { valor: "concelho", rotulo: "Concelho" }, { valor: "escrito", rotulo: "Indicar o preço" }]}
                valor={fontePreco}
                onMudar={(v) => setFontePreco(v as "medio" | "concelho" | "escrito")}
              />
              {fontePreco === "medio" && medios[energia] && (
                <p className="sim-ajuda">
                  {numero(medios[energia]!.valor, 3)}{" "}€ por litro, a média de Portugal na semana de {medios[energia]!.periodo} ({medios[energia]!.fonte}).
                </p>
              )}
              {fontePreco === "concelho" && (
                <>
                  <EscolherPais opcoes={opcoes} valor={concelho} onEscolher={setConcelho} rotulo="Concelho" textos={CAIXA} classe="escolher-coluna" />
                  <p className="sim-ajuda">
                    {!concelho ? "O preço do posto mais barato do concelho, da Direção-Geral de Energia e Geologia."
                      : !postos ? "A carregar os preços…"
                        : maisBarato ? <>{numero(maisBarato.p[energia][0], 3)}{" "}€ por litro {emLugar(maisBarato.n)} (atualizado a {maisBarato.p[energia][1].slice(8, 10)}/{maisBarato.p[energia][1].slice(5, 7)}). <Link href={`/combustiveis?combustivel=${energia}`}>Ver os postos</Link></>
                          : "Nenhum posto deste concelho vende este combustível."}
                  </p>
                </>
              )}
              {fontePreco === "escrito" && <CampoValor rotulo="Preço por litro" valor={precoEscrito} onMudar={setPrecoEscrito} unidade="€/l" casas={3} maximo={10} />}
            </>
          )}

          <details className="sim-mais-campos">
            <summary>O IUC do carro: {iuc.total > 0 ? `${euros(iuc.total)} por ano` : "isento"}</summary>
            <div className="sim-mais-campos-corpo">
              <div className="sim-linha">
                <div className="sim-campo">
                  <span className="sim-rotulo">Primeira matrícula</span>
                  <ListaPendente rotulo="Ano da matrícula" mostrarRotulo={false} opcoes={anos.map((a) => ({ valor: a, rotulo: a }))} valor={ano} onMudar={setAno} />
                </div>
                <div className="sim-campo">
                  <span className="sim-rotulo">Mês</span>
                  <ListaPendente rotulo="Mês da matrícula" mostrarRotulo={false} opcoes={MESES.map((m, k) => ({ valor: String(k + 1), rotulo: m }))} valor={mes} onMudar={setMes} />
                </div>
              </div>
              {energia !== "eletrico" && (
                <div className="sim-linha">
                  <CampoValor rotulo="Cilindrada" valor={cilindrada} onMudar={setCilindrada} unidade="cm³" casas={0} maximo={10000} />
                  {iuc.categoria === "B" && <CampoValor rotulo="Emissões de CO₂" valor={co2} onMudar={setCo2} unidade="g/km" casas={0} maximo={1000} />}
                </div>
              )}
              {energia !== "eletrico" && iuc.categoria === "B" && (
                <Seletor legenda="Medição do CO₂" opcoes={[{ valor: "WLTP", rotulo: "WLTP" }, { valor: "NEDC", rotulo: "NEDC" }]} valor={norma} onMudar={(v) => setNorma(v as Norma)}
                  info="Está no certificado de matrícula. Os carros matriculados desde 2019 têm, em geral, o valor WLTP." />
              )}
              <p className="sim-ajuda">
                {iuc.motivo ? `Sem IUC. ${iuc.motivo}` : `IUC de ${euros(iuc.total)} por ano.`} <Link href="/simuladores/iuc">Ver o cálculo no simulador do IUC</Link>
              </p>
            </div>
          </details>

          <details className="sim-mais-campos" open>
            <summary>Crédito, seguro e outros custos</summary>
            <div className="sim-mais-campos-corpo">
              <CampoValor rotulo="Prestação do crédito, por mês" valor={credito} onMudar={setCredito} unidade="€" maximo={1e5}
                info={<>Se o carro foi comprado a crédito. Pode calcular no <Link href="/simuladores/credito-automovel">simulador do crédito automóvel</Link>.</>} />
              <CampoValor rotulo="Seguro, por ano" valor={seguro} onMudar={setSeguro} unidade="€" maximo={1e5} />
              <CampoValor rotulo="Manutenção e pneus, por ano" valor={manutencao} onMudar={setManutencao} unidade="€" maximo={1e5} />
              <CampoValor rotulo="Inspeção, por ano" valor={inspecao} onMudar={setInspecao} unidade="€" maximo={1e4} info="Os carros ligeiros fazem a primeira inspeção aos quatro anos, depois de dois em dois e, a partir dos oito, todos os anos." />
              <CampoValor rotulo="Estacionamento, portagens e outros, por mês" valor={outros} onMudar={setOutros} unidade="€" maximo={1e5} />
            </div>
          </details>
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          <div className="sim-fixo">
          <p className="sim-frase">Custo anual do automóvel</p>
          <p className="sim-grande"><span className="numero">{numero(animado, 0)}</span><span className="unidade">€</span></p>
          <p className="sim-grande-nota">
            {euros(total / 12)} por mês.{" "}
            <Info sobre="os custos não incluídos">
              O cálculo não inclui a desvalorização do carro, os valores pagos no início (a entrada e o imposto sobre veículos) nem as multas. O seguro, a manutenção e os outros custos são os valores que indicar, porque não existem dados oficiais com o preço de cada um.
            </Info>
          </p>
          {km ? (
            <div className="sim-por-km">
              <span className="sim-rotulo">Custo por quilómetro</span>
              <span className="sim-por-km-valor">
                <ContaQuilometros valor={porKm} />
                <span className="sim-por-km-unidade">€/km</span>
                <span className="sr-only">{numero(porKm, 2)} euros por quilómetro</span>
              </span>
            </div>
          ) : null}
          {preco === null && energia !== "eletrico" && <p className="sim-aviso">Escolha um concelho ou escreva o preço do combustível.</p>}
          {preco === null && energia === "eletrico" && <p className="sim-aviso">Escreva o preço da eletricidade.</p>}
          </div>
        </div>
      </section>

      {total > 0 && (
        <section className="sim-secao" aria-labelledby="sim-destino-carro">
          <h2 id="sim-destino-carro">Distribuição do custo anual<Info rotulo="Como se lê este gráfico"><Ler>A barra é o custo anual do automóvel e cada cor é uma despesa, com um comprimento proporcional ao valor.</Ler></Info></h2>
          <p className="sim-sub">Os {euros(total)} por ano, por tipo de despesa.</p>
          <Fatias partes={partes} total={total} />
          {energiaAno > 0 && km ? (
            <p className="sim-sub">
              {energia === "eletrico" ? "A eletricidade" : "O combustível"} custa {numero((energiaAno / km) * 100, 1)} cêntimos por quilómetro:{" "}
              {numero((km * (consumo ?? 0)) / 100, 0)} {energia === "eletrico" ? "kWh" : "litros"} por ano.
            </p>
          ) : null}
        </section>
      )}
    </>
  );
}
