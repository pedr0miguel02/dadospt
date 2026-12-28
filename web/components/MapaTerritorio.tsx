"use client";

/**
 * Mapa do território (distritos, concelhos ou regiões NUTS) numa escala de azuis, com o período
 * à escolha. Ao passar o rato, tocar ou chegar com o teclado a uma área, o quadro ao lado mostra o
 * nome, o valor e a posição; sem área escolhida, mostra o valor do país (ou do continente).
 * Usado pelas secções «Por distrito» (PorDistrito) e «Por concelho» / «Por região» (PorTerritorio).
 */
import { useMemo, useState } from "react";

import { classesMapa } from "@/lib/escalaMapa";
import { numero } from "@/lib/formato";
import { desenharMapaTerritorio } from "@/lib/imagemRanking";
import { lugaresConcelhos } from "@/lib/lugaresMapa";
import { type Geometria, type Nivel, recorteDoCodigo, vistaDe } from "@/lib/mapaTerritorio";
import { emPeriodo, periodoCurto, periodoNoAno } from "@/lib/periodos";
import { semJuntor, semQuebraNoHifen } from "@/lib/texto";
import type { Frequencia } from "@/lib/tipos";

import { MapaZoom } from "./MapaZoom";
import { Partilhar } from "./Partilhar";
import { Seletor } from "./Seletor";
import { SeletorPeriodo } from "./SeletorPeriodo";
import { DistribuicaoConcelhos } from "./territorio/DistribuicaoConcelhos";
import { Enxame } from "./territorio/Enxame";

export interface DadosTerritorio {
  periodos: string[];
  frequencia: Frequencia;
  unidade: string;
  casas: number;
  continente: boolean;
  /** periodo → código da área → valor */
  valores: Record<string, Record<string, number>>;
  total: Record<string, number>;
  fonte: string;
  url: string;
}

export interface TextosTerritorio {
  /** «por distrito», «por concelho», «por sub-região (NUTS III)» */
  porNivel: string;
  /** Para o nome do ficheiro da imagem: «distritos», «concelhos», «nuts3» */
  ficheiro: string;
  /** «todos os distritos e regiões», «todos os concelhos» */
  todos: string;
  /** Primeira frase do subtítulo da imagem (ex.: «Os 308 concelhos do país.») */
  descricao: string;
  /** Texto por baixo do valor do país (ex.: «Total em 2025»). */
  rotuloTotal: (periodo: string) => string;
  /** Nota antes da fonte, por baixo do mapa. */
  nota?: string;
  /** Fonte na imagem partilhada. */
  fonteImagem: string;
  /** O que significa uma área sem valor (por omissão, «Sem valor publicado»). */
  semValor?: string;
}

const LIMITE_LISTA_IMAGEM = 30;

type Zona = "pais" | "continente" | "madeira" | "acores";
const ZONAS: { valor: Zona; rotulo: string }[] = [{ valor: "pais", rotulo: "Portugal" }, { valor: "continente", rotulo: "Continente" }, { valor: "madeira", rotulo: "Madeira" }, { valor: "acores", rotulo: "Açores" }];
const DE_ZONA: Record<Zona, string> = { pais: "do país", continente: "do continente", madeira: "da Madeira", acores: "dos Açores" };

/** Quando há mais de cinco áreas com o mesmo valor na ponta, cinco delas seriam escolhidas ao acaso: diz-se quantas são e mostram-se os nomes. */
function Empate({ linhas, valor, onAtivo, onEscolher }: { linhas: { codigo: string; nome: string }[]; valor: string; onAtivo: (c: string | null) => void; onEscolher: (c: string) => void }) {
  const [todas, setTodas] = useState(false);
  const ordem = [...linhas].sort((a, b) => a.nome.localeCompare(b.nome, "pt")), vistas = todas ? ordem : ordem.slice(0, 14);
  return (
    <div className="exm-empate">
      <p><b>{linhas.length}</b> com o mesmo valor, <b>{valor}</b></p>
      <p>
        {vistas.map((l) => <button key={l.codigo} type="button" onClick={() => onEscolher(l.codigo)} onPointerEnter={(e) => { if (e.pointerType === "mouse") onAtivo(l.codigo); }} onPointerLeave={() => onAtivo(null)}>{l.nome}</button>)}
        {ordem.length > vistas.length && <button type="button" className="mais" onClick={() => setTodas(true)}>e mais {ordem.length - vistas.length}</button>}
      </p>
    </div>
  );
}

export function MapaTerritorio({ dados, nome, nivel, geometria: geometriaPais, textos, periodo, onPeriodo, semSeletorPeriodo, escolhido: escolhidoFora, onEscolher, escala, quadroExtra, formatarValor, idDistribuicao }: {
  dados: DadosTerritorio;
  nome: string;
  nivel: Nivel;
  geometria: Geometria | null;
  textos: TextosTerritorio;
  /** Período e área escolhidos de fora (ex.: o simulador do IMI), em vez de só dentro do mapa. */
  periodo?: string;
  onPeriodo?: (p: string) => void;
  /** Sem o seletor de período, quando o período se escolhe noutro sítio da página (ex.: a linha dos dias da chuva). */
  semSeletorPeriodo?: boolean;
  escolhido?: string | null;
  onEscolher?: (codigo: string | null) => void;
  /** Classes de cor próprias, em vez das calculadas a partir dos quintis. */
  escala?: (linhas: { codigo: string; valor: number }[]) => ReturnType<typeof classesMapa>;
  /** Conteúdo extra no quadro, por baixo do valor da área mostrada. */
  quadroExtra?: (codigo: string) => React.ReactNode;
  /** Escrita própria dos números (ex.: só as casas decimais que cada valor tem). */
  formatarValor?: (v: number) => string;
  /** O id do gráfico da distribuição, quando a página tem mais do que um mapa. */
  idDistribuicao?: string;
}) {
  const { unidade, casas, continente } = dados;
  const freq = dados.frequencia;
  const [anoDentro, setAnoDentro] = useState(dados.periodos[dados.periodos.length - 1]);
  const ano = periodo ?? anoDentro;
  const setAno = onPeriodo ?? setAnoDentro;
  const [ativo, setAtivo] = useState<string | null>(null);
  const [escolhidoDentro, setEscolhidoDentro] = useState<string | null>(null);
  const escolhido = escolhidoFora !== undefined ? escolhidoFora : escolhidoDentro;

  // Nos mapas por concelho escolhe-se ver só o continente, a Madeira ou os Açores: a região fica sozinha e grande, com as cores refeitas
  const doPeriodo = dados.valores[ano];
  const comIlhas = nivel === "concelho" && !continente && !!doPeriodo && Object.keys(doPeriodo).some((c) => recorteDoCodigo(c) !== null);
  const [zonaEscolhida, setZona] = useState<Zona>("pais");
  const zona: Zona = comIlhas ? zonaEscolhida : "pais";
  const geometria = useMemo((): Geometria | null => {
    if (!geometriaPais || zona === "pais") return geometriaPais;
    const formas = geometriaPais.formas.filter((f) => (recorteDoCodigo(f.codigo) ?? "continente") === zona);
    return { formas, caixas: [], vista: vistaDe(formas, 0.05, zona === "continente" ? 0.5 : 1.25) };
  }, [geometriaPais, zona]);

  const nomes = new Map((geometria?.formas ?? []).map((f) => [f.codigo, semQuebraNoHifen(f.nome)]));
  const doAno = dados.valores[ano] ?? {};
  const linhas = Object.entries(doAno)
    .filter(([codigo]) => !geometria || nomes.has(codigo))
    .map(([codigo, valor]) => ({ codigo, nome: nomes.get(codigo) ?? codigo, valor }))
    .sort((a, b) => b.valor - a.valor);
  const { porCodigo, classes } = (escala ?? classesMapa)(linhas);
  // Os números aparecem por extenso, com todos os algarismos
  // Um valor muito pequeno não se escreve «0,0»: leva as casas decimais que precisa para se ver
  const casasDe = (v: number) => (v === 0 ? 0 : Math.abs(v) < 0.5 * 10 ** -casas ? Math.min(6, Math.ceil(-Math.log10(Math.abs(v)))) : casas);
  const num = (v: number) => (formatarValor ? formatarValor(v) : numero(v, casasDe(v)));
  const valorComUnidade = (v: number) => `${num(v)} ${unidade}`;
  const coluna = (() => {
    const u = unidade.replace(/^euros\b/, "€");
    return u.charAt(0).toUpperCase() + u.slice(1);
  })();
  const titulo = `${semJuntor(nome)} ${textos.porNivel}${zona === "pais" ? "" : ` ${DE_ZONA[zona]}`}, ${emPeriodo(ano, freq)}`;
  const total = dados.total[ano];
  const lugar = continente ? "Continente" : "Portugal";
  const totalTexto = total !== undefined ? `${lugar}: ${valorComUnidade(total)}` : "";
  const fino = nivel === "concelho";
  // Por concelho, o mapa aproxima-se (os de Lisboa e do Porto são pequenos) e os nomes aparecem quando cabem
  const lugares = useMemo(() => (fino ? lugaresConcelhos(continente || zona === "continente") : undefined), [fino, continente, zona]);

  const mostrar = ativo ?? escolhido;
  const linhaMostrada = mostrar ? linhas.find((l) => l.codigo === mostrar) : undefined;
  const posicao = linhaMostrada ? linhas.indexOf(linhaMostrada) + 1 : 0;
  const formaMostrada = mostrar && geometria ? geometria.formas.find((f) => f.codigo === mostrar) : undefined;
  const nomeMostrado = (mostrar ? nomes.get(mostrar) : undefined) ?? linhaMostrada?.nome;

  const imagem = () => desenharMapaTerritorio({
    titulo,
    subtitulo: `${textos.descricao}${totalTexto ? ` ${totalTexto}.` : ""}`,
    linhas: linhas.map((l) => ({ ...l, nome: semJuntor(l.nome) })),
    unidade,
    casas,
    colunaValor: coluna,
    geometria: geometria!,
    fino,
    extremos: linhas.length > LIMITE_LISTA_IMAGEM,
    fonte: textos.fonteImagem,
    semValor: textos.semValor,
    endereco: window.location.host,
    escala,
    formatar: formatarValor,
  });

  const alternar = (codigo: string) => {
    const novo = escolhido === codigo ? null : codigo;
    if (onEscolher) onEscolher(novo);
    else setEscolhidoDentro(novo);
  };
  const nomeFicheiro = () =>
    `lusometro-${semJuntor(nome).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")}-${textos.ficheiro}-${periodoCurto(ano, freq).replace(/[/ ]/g, "-")}.png`;

  return (
    <div className="por-distrito">
      <div className="por-distrito-controlos">
        {dados.periodos.length > 1 && !semSeletorPeriodo && (
          <SeletorPeriodo
            legenda={freq === "letivo" ? "Ano letivo" : freq === "anual" ? "Ano" : "Período"}
            opcoes={dados.periodos.map((p) => {
              const curto = periodoNoAno(p, freq);
              return { valor: p, rotulo: periodoCurto(p, freq), ...(curto ? { grupo: p.slice(0, 4), curto } : {}) };
            })}
            valor={ano}
            onMudar={setAno}
          />
        )}
        {comIlhas && <Seletor legenda="Mostrar" valor={zona} opcoes={ZONAS} onMudar={(z) => { setZona(z as Zona); setAtivo(null); }} />}
        {geometria && <Partilhar ligacao={null} imagem={imagem} nomeFicheiro={nomeFicheiro} titulo={titulo} />}
      </div>

      <div className={`por-distrito-corpo${continente ? " so-continente" : ""}`}>
        <div className="por-distrito-quadro" aria-live="polite">
          {linhaMostrada ? (
            <>
              <p className="por-distrito-quadro-nome">{nomeMostrado}</p>
              <p className="por-distrito-quadro-valor">
                <span className="numero">{num(linhaMostrada.valor)}</span> <span className="unidade">{unidade}</span>
              </p>
              {!quadroExtra && (
                <p className="por-distrito-quadro-pos">
                  {posicao === 1 ? `Valor mais alto dos ${linhas.length}` : posicao === linhas.length ? `Valor mais baixo dos ${linhas.length}` : `${posicao}.º valor mais alto dos ${linhas.length}`}
                </p>
              )}
              {quadroExtra?.(linhaMostrada.codigo)}
            </>
          ) : mostrar && nomeMostrado ? (
            <>
              <p className="por-distrito-quadro-nome">{nomeMostrado}</p>
              <p className="por-distrito-quadro-pos">{textos.semValor ?? "Sem valor publicado"} {emPeriodo(ano, freq)}.</p>
              {mostrar && quadroExtra?.(mostrar)}
            </>
          ) : total !== undefined ? (
            <>
              <p className="por-distrito-quadro-nome">{lugar}</p>
              <p className="por-distrito-quadro-valor">
                <span className="numero">{num(total)}</span> <span className="unidade">{unidade}</span>
              </p>
              <p className="por-distrito-quadro-pos">{textos.rotuloTotal(ano)}</p>
            </>
          ) : (
            <p className="por-distrito-quadro-pos">Escolha uma área no mapa para ver o valor.</p>
          )}
        </div>

        <figure className={`mapa-distritos${fino ? " mapa-fino" : ""}`}>
          {geometria ? (
            (() => {
              const desenho = (
                <>
                  {geometria.caixas.map((r) => (
                    <g key={`caixa-${r.codigo}`} aria-hidden="true">
                      <rect className="mapa-caixa" x={r.caixa[0]} y={r.caixa[1]} width={r.caixa[2]} height={r.caixa[3]} rx={6} />
                    </g>
                  ))}
                  <g className="mapa-contorno" aria-hidden="true">
                    {geometria.formas.map((f) => <path key={f.codigo} d={f.d} />)}
                  </g>
                  <g>
                    {geometria.formas.map((f) => {
                      const valor = doAno[f.codigo];
                      const classe = porCodigo.get(f.codigo);
                      return (
                        <path
                          key={f.codigo}
                          d={f.d}
                          fillRule="evenodd"
                          className={`mapa-distrito${classe === undefined ? " sem-valor" : ` mapa-${classe + 1}`}`}
                          role="button"
                          tabIndex={0}
                          aria-pressed={escolhido === f.codigo}
                          aria-label={valor !== undefined ? `${f.nome}: ${valorComUnidade(valor)}` : `${f.nome}: sem valor`}
                          onPointerEnter={(e) => { if (e.pointerType === "mouse") setAtivo(f.codigo); }}
                          onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
                          onFocus={() => setAtivo(f.codigo)}
                          onBlur={() => setAtivo(null)}
                          onClick={() => alternar(f.codigo)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(f.codigo); } }}
                        />
                      );
                    })}
                  </g>
                  {formaMostrada && <path className="mapa-realce" d={formaMostrada.d} aria-hidden="true" />}
                </>
              );
              return <MapaZoom key={zona} vista={geometria.vista} max={fino && (zona === "pais" || zona === "continente") ? 8 : 5} lugares={lugares} role="group" aria-label={`Mapa: ${titulo}`}>{desenho}</MapaZoom>;
            })()
          ) : (
            <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: continente ? "274 / 536" : "442 / 536" }} />
          )}
        </figure>

        <div className="por-distrito-painel">
          {linhas.length >= 5 && linhas[0].valor !== linhas[linhas.length - 1].valor ? (
            <>
              <Enxame linhas={linhas} classe={porCodigo} classes={classes} formatar={num} ativo={mostrar} onAtivo={setAtivo} onEscolher={alternar} unidade={unidade} referencia={total !== undefined ? { nome: lugar, valor: total } : null} />
              <div className="exm-pontas">
                  {(linhas.length < 11 ? [["Do mais alto ao mais baixo", linhas] as const] : [["Mais altos", linhas.slice(0, 5)], ["Mais baixos", linhas.slice(-5).reverse()]] as const).map(([t, xs]) => (
                    <div key={t}>
                      <h3>{t}</h3>
                      {xs.length === 5 && linhas.length > 10 && linhas.filter((l) => l.valor === xs[0].valor).length > 5 ? (
                        <Empate linhas={linhas.filter((l) => l.valor === xs[0].valor)} valor={num(xs[0].valor)} onAtivo={setAtivo} onEscolher={alternar} />
                      ) : (
                      <ol>
                        {xs.map((l) => (
                          <li key={l.codigo}>
                            <button type="button" data-ativo={l.codigo === mostrar || undefined} onClick={() => alternar(l.codigo)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setAtivo(l.codigo); }} onPointerLeave={() => setAtivo(null)}
                              style={{ "--p": Math.max(0.02, Math.abs(l.valor) / Math.max(Math.abs(linhas[0].valor), Math.abs(linhas[linhas.length - 1].valor))), "--c": `var(--mapa-${(porCodigo.get(l.codigo) ?? 0) + 1})` } as React.CSSProperties}>
                              <span>{l.nome}</span><b>{num(l.valor)}</b>
                            </button>
                          </li>
                        ))}
                      </ol>
                      )}
                    </div>
                  ))}
              </div>
            </>
          ) : (
          <div className="mapa-legenda">
            <p className="mapa-legenda-titulo">{coluna}</p>
            <ul>
              {[...classes].reverse().map((cl) => (
                <li key={cl.indice}>
                  <span className={`mapa-legenda-cor mapa-${cl.indice + 1}`} aria-hidden="true" />
                  {cl.rotulo}
                </li>
              ))}
            </ul>
          </div>
          )}
        </div>
      </div>

      {fino && geometria && linhas.length >= 60 && (
        <DistribuicaoConcelhos id={idDistribuicao} linhas={linhas} formatar={num} unidade={unidade} total={zona === "pais" && total !== undefined ? { nome: lugar, valor: total } : null} quando={emPeriodo(ano, freq)} escolhido={mostrar} aoEscolher={alternar}
          classe={(v) => { let c = 0, d = Infinity; for (const l of linhas) { const q = Math.abs(l.valor - v); if (q < d) { d = q; c = porCodigo.get(l.codigo) ?? 0; } } return c; }} />
      )}

      <details className="por-distrito-valores">
        <summary>Valores de {zona === "pais" ? textos.todos : `todos os concelhos ${DE_ZONA[zona]}`}</summary>
        <ol data-poucos={linhas.length <= 30 || undefined}>
          {linhas.map((l, k) => (
            <li key={l.codigo} data-escolhido={l.codigo === mostrar || undefined}>
              <span className="por-distrito-valores-pos">{k + 1}</span>
              <span className={`mapa-legenda-cor pequena mapa-${(porCodigo.get(l.codigo) ?? 0) + 1}`} aria-hidden="true" />
              <span className="por-distrito-valores-nome">{l.nome}</span>
              <span className="por-distrito-valores-valor">{num(l.valor)}</span>
            </li>
          ))}
        </ol>
      </details>

      <p className="ranking-nota">
        {textos.nota ? `${textos.nota} ` : ""}
        Fonte: <a href={dados.url}>{dados.fonte}</a>.
      </p>
    </div>
  );
}
