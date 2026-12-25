/**
 * O que há no site, com os dados do dia: o céu das cidades e a água das albufeiras, os lugares do Parlamento, Portugal entre os
 * 27, a conta de um salário e um contraste entre 1974 e hoje. Cada quadro abre a sua área.
 */
import { EuropeuInicio } from "./Europeu";
import { HemicicloInicio } from "./Hemiciclo";
import { MedidoAgora } from "./MedidoAgora";
import { BandeiraPais } from "@/components/BandeiraPais";
import { IconeTempo } from "@/components/meteorologia/IconeTempo";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { lerSerie } from "@/lib/dados";
import { numero, valorComUnidade } from "@/lib/formato";
import { areasInicio } from "@/lib/inicio";
import { indicadoresMaquina } from "@/lib/maquina";
import { ceuDoTipo } from "@/lib/meteoClasses";
import { daEsquerdaParaADireita, PARTIDO_DO_GRUPO } from "@/lib/parlamento";
import { corVar } from "@/lib/partidos";

import "@/components/eleicoes/eleicoes.css";
import "./inicio.css";

const CIDADES = ["Bragança", "Porto", "Guarda", "Coimbra", "Lisboa", "Évora", "Faro", "Ponta Delgada", "Funchal"];
const semRibeiras = (n: string) => n.replace("Ribeiras do ", "").replace(" e ribeiras costeiras", "");

/** As fontes de uma lista de indicadores, sem repetir, para a imagem de partilha. */
const fontesDe = (fs: (string | undefined)[]) => { const u = [...new Set(fs.filter((f): f is string => !!f))]; return `${u.length > 1 ? "Fontes" : "Fonte"}: ${u.length > 1 ? `${u.slice(0, -1).join(", ")} e ${u.at(-1)}` : u[0]}`; };

export async function Portas() {
  const d = await areasInicio();
  const grupos = d.parlamento ? daEsquerdaParaADireita(d.parlamento.grupos) : [];
  const total = grupos.reduce((a, g) => a + g.lugares, 0);
  const tempo = d.dia?.tempo ?? [];
  const cidades = CIDADES.flatMap((n) => tempo.filter((c) => c.nome === n));
  const tMin = Math.min(...cidades.map((c) => c.min)), tMax = Math.max(...cidades.map((c) => c.max));
  const naEscala = (v: number) => ((v - tMin) / (tMax - tMin || 1)) * 100;
  const mes = d.conta.mes;
  const maquina = indicadoresMaquina();
  const pares = (["pt.saude.mortalidade-infantil", "pt.populacao.fecundidade", "pt.saude.esperanca-vida", "pt.populacao.esperanca-vida", "pt.populacao.idade-mediana", "pt.precos.ipc.media12"])
    .flatMap((id) => maquina.filter((m) => m.id === id && m.valores[1974] !== undefined)).slice(0, 5);

  return (
    <div className="prt">
      {d.bacias.length > 0 && d.albufeiras && (
        <section className="prt-agua" aria-labelledby="agua">
          <TituloSeccao id="agua" base="prt-titulo" fonte="Agência Portuguesa do Ambiente (SNIRH)" ler={<>Cada tubo é uma bacia, de norte para sul, e a altura da água é a parte cheia das albufeiras dela. O traço é a média deste mês desde 1990: se a água não lhe chega, há menos do que é costume.</>}>As albufeiras estão a {numero(d.albufeiras.percentagem, 0)}&nbsp;% da capacidade</TituloSeccao>
          <p>A água em cada bacia, de norte para sul. O traço marca a média do mês desde 1990. <Link href="/albufeiras" data-sem-imagem="">Ver as albufeiras</Link></p>
          <ul>
            {d.bacias.map((b, k) => (
              <li key={b.nome} style={{ "--v": b.atual / 100, "--m": b.media / 100, "--i": k } as React.CSSProperties} data-dica={`${b.nome}: ${numero(b.atual, 0)} % da capacidade\nA média deste mês desde 1990 é ${numero(b.media, 0)} %`}>
                <i aria-hidden="true"><u /></i><b>{numero(b.atual, 0)}</b><span>{semRibeiras(b.nome)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cidades.length > 0 && (
        <section className="prt-tempo" aria-labelledby="prt-tempo">
          <TituloSeccao id="prt-tempo" base="prt-titulo" fonte="IPMA" ler={<>Cada barra vai da temperatura mínima à máxima do dia nessa cidade: quanto mais comprida, maior a diferença; quanto mais à direita, mais quente.</>}>O tempo de hoje, de norte a sul</TituloSeccao>
          <ul>
            {cidades.map((c, k) => (
              <li key={c.nome} style={{ "--i": k } as React.CSSProperties} data-dica={`${c.nome}: ${c.descricao.toLowerCase()}, de ${numero(c.min, 0)} a ${numero(c.max, 0)} °C`}>
                <span>{c.nome}</span><IconeTempo ceu={ceuDoTipo(c.tipo)} tamanho={30} />
                <i aria-hidden="true"><b style={{ left: `${naEscala(c.min)}%`, right: `${100 - naEscala(c.max)}%`, "--w": `${(100 / Math.max(6, naEscala(c.max) - naEscala(c.min))) * 100}%`, "--x": `${(naEscala(c.min) / Math.max(1, 100 - (naEscala(c.max) - naEscala(c.min)))) * 100}%` } as React.CSSProperties} /></i>
                <small>{numero(c.min, 0)}°</small><strong>{numero(c.max, 0)}°</strong>
              </li>
            ))}
          </ul>
          {d.agora && <MedidoAgora agora={d.agora} />}
          <Link href="/meteorologia" className="prt-mais" data-sem-imagem="">Abrir a meteorologia</Link>
        </section>
      )}

      {total > 0 && (
        <section className="prt-politica" aria-labelledby="prt-politica">
          <TituloSeccao id="prt-politica" base="prt-titulo" fonte="Assembleia da República" ler={<>Cada ponto é um deputado e a cor é a do partido. Estão sentados como no hemiciclo, da esquerda para a direita de quem olha para a mesa.</>}>{total} deputados, {grupos.filter((g) => PARTIDO_DO_GRUPO[g.sigla] !== "ninsc" && !/ninsc|n\.? ?insc/i.test(g.sigla)).length} partidos</TituloSeccao>
          <HemicicloInicio grupos={grupos.map((g) => ({
            sigla: g.sigla, nome: g.nome, lugares: g.lugares, cor: corVar(PARTIDO_DO_GRUPO[g.sigla] ?? g.sigla.toLowerCase()),
            rotulo: /ninsc/i.test(g.sigla) ? (g.lugares === 1 ? "Não inscrito" : "Não inscritos") : g.sigla,
          }))} />
          <Link href="/parlamento" className="prt-mais" data-sem-imagem="">Ver o Parlamento</Link>
        </section>
      )}

      <EuropeuInicio />

      <section className="prt-mundo" aria-labelledby="prt-mundo">
        <TituloSeccao id="prt-mundo" base="prt-titulo" fonte={fontesDe(d.europa.map((f) => f.fonte))} ler={<>Cada linha é um indicador e cada traço é um país da União Europeia, do pior valor, à esquerda, para o melhor, à direita. A bandeira mostra onde está Portugal e o número é o lugar entre os países com dados.</>}>Portugal entre os 27</TituloSeccao>
        <p>Cada traço é um país da União Europeia, do pior valor, à esquerda, ao melhor. <Link href="/europa" data-sem-imagem="">Portugal na Europa</Link></p>
        <ol>
          {d.europa.map((f) => (
            <li key={f.slug}>
              <Link href={`/indicadores/${f.slug}#europa`}>
                <span className="prt-faixa-nome">{f.nome}</span>
                <span className="prt-faixa" aria-hidden="true">
                  {f.pontos.map((p) => (p.c === "PT"
                    ? <i key={p.c} data-pt="" style={{ left: `${p.x}%` }} data-dica={`${p.n}: ${valorComUnidade(p.v, f.unidade, f.casas)}`}><BandeiraPais pais="PT" largura={26} redonda /></i>
                    : <i key={p.c} style={{ left: `${p.x}%` }} data-dica={`${p.n}: ${valorComUnidade(p.v, f.unidade, f.casas)}`} />))}
                </span>
                <span className="prt-faixa-lugar"><b>{f.lugar}.º</b> em {f.de}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="prt-contas" aria-labelledby="prt-contas">
        <TituloSeccao id="prt-contas" base="prt-titulo" fonte="Fontes: INE (salário médio) e Autoridade Tributária (tabelas de retenção)" ler={<>O quadro é o salário antes dos descontos. Cada bloco é uma parte e o tamanho é o dinheiro: a azul o que se recebe, a vermelho o IRS e a azul‑escuro a Segurança Social.</>}>De {numero(d.conta.bruto, 0)}&nbsp;€ brutos ficam {numero(mes.naConta, 0)}&nbsp;€</TituloSeccao>
        <p>O salário médio em Portugal, numa pessoa solteira e sem filhos, depois do IRS e da Segurança Social.</p>
        <div className="prt-salario">
          {[["Líquido", mes.naConta, "azul"], ["IRS", mes.irs, "coral"], ["Segurança Social", mes.ss, "marinho"]].map(([nome, v, cor]) => (
            <span key={nome as string} data-cor={cor} style={{ flexGrow: v as number }} data-dica={`${nome}: ${numero(v as number, 0)} €`}><b>{numero(v as number, 0)}&nbsp;€</b><small>{nome}</small></span>
          ))}
        </div>
        <Link href="/simuladores/salario-liquido" className="prt-mais" data-sem-imagem="">Fazer a sua conta</Link>
      </section>

      {pares.length > 2 && (
        <section className="prt-explorar" aria-labelledby="prt-explorar">
          <TituloSeccao id="prt-explorar" base="prt-titulo" fonte={fontesDe(pares.map((m) => lerSerie(m.id)?.fonte.entidade))}>1974 e hoje</TituloSeccao>
          <div role="table" aria-label="Portugal em 1974 e hoje">
            {pares.map((m) => (
              <div role="row" key={m.id}>
                <span role="cell">{numero(m.valores[1974], m.casas)}<small>{m.sufixo}</small></span>
                <span role="rowheader">{m.nome}</span>
                <span role="cell">{numero(m.agora.v, m.casas)}<small>{m.sufixo}</small></span>
              </div>
            ))}
          </div>
          <Link href="/maquina-do-tempo" className="prt-mais" data-sem-imagem="">Abrir a máquina do tempo</Link>
        </section>
      )}
    </div>
  );
}
