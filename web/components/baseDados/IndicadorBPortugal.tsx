"use client";

/**
 * Um indicador do Banco de Portugal sem página própria (/indicadores/bportugal?c=<série>): o valor
 * mais recente em destaque, a evolução (com as outras séries do grupo para comparar) e a ficha
 * técnica. A página abre com a cópia guardada no site; o destaque e o gráfico confirmam no BPstat
 * se já há valores mais recentes (ver lib/bportugal.ts e lib/vivo.ts).
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useState } from "react";

import {
  carregarCatalogoBP, CONFIG, doGrupoBP, indicadoresNasListasBP, lerCopiaBP, nomeNaListaBP, serieBP, unidadeBP,
  type CatalogoBP, type CopiaBP, type FonteSeries,
} from "@/lib/bportugal";
import { chaveDe } from "@/lib/chaves";
import { csv, descarregar } from "@/lib/csv";
import { EVENTOS } from "@/lib/eventos";
import { dataCurta, NOMES_FREQ, periodoLongo } from "@/lib/periodos";
import { NOME_TEMA } from "@/lib/temas";
import { maiorPalavra } from "@/lib/texto";
import type { GrupoCliente, VistaCliente } from "@/lib/tipos";

import { AcoesIndicador } from "../AcoesIndicador";
import { Destaque, ProvedorDestaque } from "../Destaque";
import { EstadoDados } from "../EstadoDados";
import { Explorador } from "../Explorador";
import { IconeTema } from "../IconeTema";
import { ListaPendente } from "../ListaPendente";
import { NavLocal } from "../NavLocal";
import { ListaResumosEurostat } from "./ResumosEurostat";
import { TituloSeccao } from "@/components/TituloSeccao";


/** `fonte`: o Banco de Portugal (/indicadores/bportugal) ou as outras fontes (/indicadores/fonte). */
export function IndicadorBPortugal({ fonte = "bportugal" }: { fonte?: FonteSeries }) {
  const cfg = CONFIG[fonte];
  const [serie, setSerie] = useState<string | null | undefined>(undefined);
  const [cat, setCat] = useState<CatalogoBP | null>(null);
  const [falhou, setFalhou] = useState(false);
  /** Cópias desta série e das outras do grupo (null: sem cópia). */
  const [copias, setCopias] = useState<Record<string, CopiaBP | null> | null>(null);

  useEffect(() => {
    const c = (new URLSearchParams(window.location.search).get("c") ?? "").trim();
    setSerie(/^[a-z0-9_.-]{1,60}$/i.test(c) ? c : null);
  }, []);
  useEffect(() => { carregarCatalogoBP(fonte).then(setCat, () => setFalhou(true)); }, [fonte]);
  const ind = cat && serie ? cat.indicadores[serie] ?? null : null;
  const membros = useMemo(() => (cat && ind ? doGrupoBP(cat, ind.grupo) : []), [cat, ind]);

  useEffect(() => {
    if (!serie || !ind) return;
    const todas = [...new Set([serie, ...membros.map(([s]) => s)])];
    let vivo = true;
    Promise.all(todas.map((s) => lerCopiaBP(s, fonte).then((c) => [s, c] as const))).then((l) => { if (vivo) setCopias(Object.fromEntries(l)); });
    return () => { vivo = false; };
  }, [serie, ind, membros, fonte]);
  useEffect(() => { if (ind) document.title = `${ind.nome} | Lusómetro`; }, [ind]);

  const copia = serie && copias ? copias[serie] ?? null : null;
  const vistas = useMemo<VistaCliente[] | null>(() => {
    if (!cat || !ind || !copia || !copia.pontos.length) return null;
    const principal = serieBP(copia, ind, cat, ind.nome, ind.rotulo_grupo ?? ind.nome, fonte);
    const outras = membros
      .filter(([s]) => s !== serie && copias?.[s])
      .map(([s, i]) => serieBP(copias![s]!, i, cat, i.nome, i.rotulo_grupo ?? i.nome, fonte));
    const grupos: GrupoCliente[] = outras.length && cat.grupos[ind.grupo!] ? [{ titulo: cat.grupos[ind.grupo!].escolha, series: outras }] : [];
    return [{ rotulo: "Valores", serie: principal, grupos }];
  }, [cat, ind, copia, copias, membros, serie, fonte]);
  const pt = vistas?.[0].serie ?? null;

  const relacionados = useMemo(() => {
    if (!cat || !ind) return [];
    return indicadoresNasListasBP(cat)
      .filter(([s, i]) => s !== serie && i.tema === ind.tema && i.assunto === ind.assunto && (!ind.grupo || i.grupo !== ind.grupo))
      .map(([s, i]) => ({ c: s, t: nomeNaListaBP(cat, i) }));
  }, [cat, ind, serie]);

  if (serie === undefined || (!cat && !falhou)) return <p className="bd-estado">A abrir o indicador…</p>;
  if (falhou) {
    return (
      <div className="bd-aviso" role="alert">
        <p>Não foi possível abrir a lista de indicadores. Verifique a ligação à internet e volte a carregar a página.</p>
      </div>
    );
  }
  if (!serie || !ind) {
    return (
      <div className="bd-aviso" role="alert">
        <p>{serie ? `Não há nenhum indicador com o código ${serie}.` : "Falta o código do indicador no endereço."}</p>
        <p><Link href="/indicadores">Procurar um indicador</Link></p>
      </div>
    );
  }

  const grupo = ind.grupo ? cat!.grupos[ind.grupo] : null;
  const primeiro = copia?.pontos[0] ?? null;
  const ultimo = copia?.pontos[copia.pontos.length - 1] ?? null;
  const unidade = copia ? unidadeBP(copia, ind, cat!) : "";
  const acumulado = /acumulados desde o início do ano/i.test(copia?.metrica ?? "");
  const seccoes = [{ id: "evolucao", rotulo: "Evolução" }, { id: "ficha", rotulo: "Ficha técnica" }];
  const titulo = ind.nome;

  const descarregarTabela = () => {
    if (!copia) return;
    descarregar(`${fonte}-${copia.serie}.csv`, csv([
      [`${ind.nome}${unidade ? ` (${unidade})` : ""}`],
      [`Fonte: ${fonte === "bportugal" ? `Banco de Portugal, BPstat, série ${copia.serie}` : `${copia.entidade}, ${copia.titulo}`}: ${cfg.naFonte(copia.serie, copia)}`],
      [],
      ["Período", "Valor"],
      ...[...copia.pontos].reverse().map(([p, v]) => [periodoLongo(p, copia.freq), String(v).replace(".", ",")]),
    ]));
  };

  return (
    <article className="indicador bd-indicador">
      <nav aria-label="Localização" className="caminho">
        <Link href="/">Portugal</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/temas/${ind.tema}`} className="caminho-tema"><IconeTema tema={ind.tema} tamanho={16} />{NOME_TEMA[ind.tema]}</Link>
      </nav>

      <ProvedorDestaque>
        <header className="indicador-cabeca">
          <div className="indicador-titulo">
            <h1 className={titulo.length > 70 ? "titulo-longo" : undefined} style={{ "--letras": maiorPalavra(titulo) } as React.CSSProperties}>{titulo}</h1>
            {ind.explicacao && <p className="indicador-lead">{ind.explicacao}</p>}
            {grupo && membros.length > 1 && (
              <div className="bd-versao">
                <ListaPendente
                  rotulo={grupo.escolha}
                  valor={serie}
                  onMudar={(s) => { if (s !== serie) window.location.assign(cfg.pagina(s)); }}
                  opcoes={membros.map(([s, i]) => ({ valor: s, rotulo: i.rotulo_grupo ?? i.nome }))}
                />
                <span className="bd-versao-n">{grupo.nome}</span>
              </div>
            )}
          </div>
          <div className="indicador-lado">
            {pt ? (
              <>
              <Destaque
                slug={`${fonte}-${serie}`}
                serie={pt}
                fonte={{ entidade: fonte === "bportugal" ? "Banco de Portugal" : cfg.entidade(copia), url: cfg.naFonte(serie, copia), urlValor: cfg.aoVivo(serie) }}
                publicado={copia?.atualizado || null}
                onde={ind?.grupo?.endsWith("-regiao") && ind.rotulo_grupo ? ind.rotulo_grupo : "Portugal"}
              />
              {/* As outras fontes não têm leitura em tempo real: a data dos valores está na ficha. */}
              {fonte === "bportugal" && <EstadoDados estado="ok" verificado={copia?.lido ?? null} proxima={null} serie={pt} />}
              </>
            ) : copias === null ? (
              <div className="bd-carregar" role="status"><span className="bd-carregar-barra" style={{ "--p": 0.15 } as React.CSSProperties} />A carregar os valores…</div>
            ) : (
              <p className="bd-estado">Os valores deste indicador não estão disponíveis neste momento.</p>
            )}
          </div>
          <div className="indicador-pe">
            {copia && primeiro && ultimo ? (
              <p className="indicador-serie">
                Série {NOMES_FREQ[copia.freq].toLowerCase()} de {periodoLongo(primeiro[0], copia.freq)} a {periodoLongo(ultimo[0], copia.freq)}
                {acumulado ? ", com os valores acumulados desde o início de cada ano" : ""}.
              </p>
            ) : copias === null ? (
              <p className="indicador-serie bd-estado" role="status">A carregar…</p>
            ) : null}
            <AcoesIndicador
              chave={chaveDe(fonte, serie)}
              urlFonte={cfg.naFonte(serie, copia) || null}
              entidade={fonte === "bportugal" ? "Banco de Portugal" : cfg.entidade(copia)}
              descarregar={copia ? descarregarTabela : null}
            />
          </div>
        </header>

        {copia && <NavLocal seccoes={seccoes} titulo={titulo} />}

        {copia && vistas && (
          <section id="evolucao" className="seccao-indicador" aria-labelledby="t-evolucao">
            <TituloSeccao id="t-evolucao" ler={<>A altura da linha é o valor em cada data. Passe por cima, ou toque, para ler o número, e puxe a régua de baixo para aproximar um período. As zonas claras são acontecimentos que ajudam a perceber as subidas e descidas. Na régua dos valores, o ponto maior é o mais recente e vê‑se se está alto ou baixo em relação ao passado.</>}>Evolução</TituloSeccao>
            <Explorador key={serie} vistas={vistas} eventos={EVENTOS} endereco={false} tituloGrupo={grupo?.nome ?? ind.nome} />
          </section>
        )}
      </ProvedorDestaque>

      {copia && (
        <section id="ficha" className="seccao-indicador ficha" aria-labelledby="t-ficha">
          <TituloSeccao id="t-ficha">Ficha técnica</TituloSeccao>
          <dl className="ficha-lista">
            <div className="ficha-larga">
              <dt>Fonte</dt>
              <dd>
                {fonte === "bportugal"
                  ? <><a href={cfg.naFonte(serie, copia)} rel="noopener">Banco de Portugal, BPstat: {copia.titulo}</a> (série {serie}){copia.entidade && copia.entidade !== "Banco de Portugal" ? `. Dados de: ${copia.entidade}` : ""}.</>
                  : <><a href={cfg.naFonte(serie, copia)} rel="noopener">{copia.entidade}, {copia.titulo}</a>.</>}
              </dd>
            </div>
            {copia.descricao && <div className="ficha-larga"><dt>Definição do Banco de Portugal</dt><dd>{copia.descricao}</dd></div>}
            {unidade && <div><dt>Unidade</dt><dd>{unidade.charAt(0).toUpperCase() + unidade.slice(1)}</dd></div>}
            <div><dt>Periodicidade</dt><dd>{NOMES_FREQ[copia.freq]}</dd></div>
            {copia.metrica && <div><dt>Medida</dt><dd>{copia.metrica}</dd></div>}
            {primeiro && ultimo && <div><dt>Série disponível</dt><dd>{periodoLongo(primeiro[0], copia.freq)} a {periodoLongo(ultimo[0], copia.freq)}</dd></div>}
            <div><dt>{fonte === "bportugal" ? "Atualizado pelo Banco de Portugal" : "Últimos valores recolhidos"}</dt><dd>{copia.atualizado ? dataCurta(copia.atualizado) : "não indicado"}</dd></div>
            {fonte === "bportugal" && <div><dt>Série do BPstat</dt><dd>{serie}</dd></div>}
          </dl>
          <p className="ficha-nota">Critérios de recolha e apresentação: <Link href="/fontes">Fontes e metodologia</Link>.</p>
        </section>
      )}

      {relacionados.length > 0 && (
        <section className="relacionados" aria-labelledby="relacionados">
          <TituloSeccao id="relacionados">Outros indicadores: {ind.assunto.charAt(0).toLowerCase() + ind.assunto.slice(1)}</TituloSeccao>
          <ListaResumosEurostat key={serie} itens={relacionados} fonte={fonte} />
        </section>
      )}
    </article>
  );
}
