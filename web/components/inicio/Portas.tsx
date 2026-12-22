/**
 * As áreas do site na página inicial. Cada uma mostra um desenho com os dados do dia (o céu das cidades, os lugares do Parlamento,
 * Portugal entre os 27…) e, por baixo, as páginas que lá estão, pelos grupos do menu (lib/areas.ts).
 */
import { CaixaProcura } from "@/components/CaixaProcura";
import { IconeTempo } from "@/components/meteorologia/IconeTempo";
import Link from "@/components/Ligacao";
import { lugaresHemiciclo } from "@/lib/hemiciclo";
import { areas, type Area } from "@/lib/areas";
import { numero, valorComUnidade } from "@/lib/formato";
import { areasInicio } from "@/lib/inicio";
import { indicadoresMaquina } from "@/lib/maquina";
import { ceuDoTipo } from "@/lib/meteoClasses";
import { daEsquerdaParaADireita, PARTIDO_DO_GRUPO } from "@/lib/parlamento";
import { corVar } from "@/lib/partidos";

import "@/components/eleicoes/eleicoes.css";
import "./inicio.css";

const DESTAQUE = ["Porto", "Lisboa", "Faro", "Ponta Delgada", "Funchal"];
const NORTE_SUL = ["Viana do Castelo", "Bragança", "Braga", "Vila Real", "Viseu", "Aveiro", "Guarda", "Coimbra", "Castelo Branco", "Leiria", "Portalegre", "Santarém", "Évora", "Setúbal", "Beja"];

function Paginas({ area }: { area: Area }) {
  return (
    <div className="prt-paginas">
      {area.grupos.map((g) => (
        <p key={g.titulo}>
          <span>{g.titulo}</span>
          {g.itens.map((i) => <Link key={i.href} href={i.href}>{i.nome}</Link>)}
        </p>
      ))}
    </div>
  );
}

export async function Portas() {
  const d = await areasInicio();
  const mapa = Object.fromEntries(areas().map((a) => [a.id, a])) as Record<string, Area>;
  const grupos = d.parlamento ? daEsquerdaParaADireita(d.parlamento.grupos) : [];
  const total = grupos.reduce((a, g) => a + g.lugares, 0);
  const lugares = total ? lugaresHemiciclo(total) : [];

  const cores = grupos.flatMap((g) => Array.from({ length: g.lugares }, () => g));
  // As cinco cidades do costume em destaque; as outras capitais numa escala comum, de norte para sul
  const tempo = d.dia?.tempo ?? [];
  const cidades = DESTAQUE.flatMap((n) => tempo.filter((c) => c.nome === n));
  const outras = NORTE_SUL.flatMap((n) => tempo.filter((c) => c.nome === n));
  const tMin = Math.min(...tempo.map((c) => c.min)), tMax = Math.max(...tempo.map((c) => c.max));
  const naEscala = (v: number) => ((v - tMin) / (tMax - tMin || 1)) * 100;
  const mes = d.conta.mes;
  const partes = [
    { nome: "Líquido", v: mes.naConta, classe: "prt-c1" },
    { nome: "IRS", v: mes.irs, classe: "prt-c2" },
    { nome: "Segurança Social", v: mes.ss, classe: "prt-c3" },
  ];
  // Oito contrastes entre um ano de outro tempo e hoje
  const maquina = indicadoresMaquina();
  const pares = (["pt.saude.mortalidade-infantil", "pt.populacao.fecundidade", "pt.saude.esperanca-vida", "pt.populacao.esperanca-vida", "pt.populacao.idade-mediana", "pt.precos.ipc.media12", "pt.populacao.nados-vivos", "pt.populacao.casamentos-catolicos", "pt.populacao.fora-casamento", "pt.saude.medicos-inscritos"])
    .flatMap((id) => maquina.filter((m) => m.id === id && m.valores[1974] !== undefined)).slice(0, 8);
  const contraste = pares.length >= 3 ? pares : maquina.filter((m) => m.valores[1974] !== undefined).slice(0, 4);


  return (
    <div className="prt">
      <section className="prt-tempo" aria-labelledby="prt-tempo">
        <h3 id="prt-tempo"><Link href="/meteorologia">Tempo e ambiente</Link></h3>
        <ul className="prt-cidades">
          {cidades.map((c) => (
            <li key={c.nome} data-dica={`${c.nome}: ${c.descricao.toLowerCase()}, de ${numero(c.min, 0)} a ${numero(c.max, 0)} °C`}>
              <span>{c.nome}</span>
              <IconeTempo ceu={ceuDoTipo(c.tipo)} tamanho={46} />
              <b>{numero(c.max, 0)}°</b>
              <small>{numero(c.min, 0)}°</small>
            </li>
          ))}
        </ul>
        {outras.length > 0 && (
          <ul className="prt-amplitudes">
            {outras.map((c) => (
              <li key={c.nome} data-dica={`${c.nome}: ${c.descricao.toLowerCase()}, de ${numero(c.min, 0)} a ${numero(c.max, 0)} °C`}>
                <span>{c.nome}</span><small>{numero(c.min, 0)}°</small>
                <i><b style={{ left: `${naEscala(c.min)}%`, right: `${100 - naEscala(c.max)}%` }} /></i>
                <small>{numero(c.max, 0)}°</small>
              </li>
            ))}
          </ul>
        )}
        {d.agora && <p className="prt-frase">Agora, o mais quente é {d.agora.quente.nome}, com {numero(d.agora.quente.valor, 1)}&nbsp;°C, e o mais frio {d.agora.fria.nome}, com {numero(d.agora.fria.valor, 1)}&nbsp;°C.</p>}
        {d.bacias.length > 0 && d.albufeiras && (
          <div className="prt-agua">
            <p><Link href="/albufeiras">Água nas albufeiras: <b>{numero(d.albufeiras.percentagem, 0)} %</b></Link></p>
            <ul>
              {d.bacias.map((b, k) => (
                <li key={b.nome} style={{ "--v": b.atual / 100, "--m": b.media / 100, "--i": k } as React.CSSProperties} data-dica={`${b.nome}: ${numero(b.atual, 0)} % da capacidade\nA média deste mês desde 1990 é ${numero(b.media, 0)} %`}>
                  <i aria-hidden="true" /><span>{b.nome.replace("Ribeiras do ", "").replace("Cávado e ribeiras costeiras", "Cávado")}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Paginas area={mapa.tempo} />
      </section>

      <section className="prt-politica" aria-labelledby="prt-politica">
        <h3 id="prt-politica"><Link href="/eleicoes">Política</Link></h3>
        {lugares.length > 0 && (
          <svg className="prt-hemiciclo" viewBox="0 0 1000 520" role="img" aria-label={`Os ${total} deputados: ${grupos.map((g) => `${g.sigla} ${g.lugares}`).join(", ")}`}>
            {lugares.map((l, k) => {
              const g = cores[k];
              return <circle key={k} cx={l.x} cy={l.y} r={l.r} style={{ fill: corVar(PARTIDO_DO_GRUPO[g.sigla] ?? g.sigla.toLowerCase()) }} data-dica={`${g.nome}: ${g.lugares} deputados`} />;
            })}
            <text x="500" y="470" textAnchor="middle">{total}</text>
            <text x="500" y="512" textAnchor="middle" className="prt-hemiciclo-sub">deputados</text>
          </svg>
        )}
        <Paginas area={mapa.politica} />
      </section>

      <section className="prt-mundo" aria-labelledby="prt-mundo">
        <h3 id="prt-mundo"><Link href="/europa">Europa e mundo</Link></h3>
        <ol className="prt-faixas">
          {d.europa.map((f) => (
            <li key={f.slug}>
              <Link href={`/indicadores/${f.slug}#europa`}>
                <span className="prt-faixa-nome">{f.nome}</span>
                <span className="prt-faixa" aria-hidden="true">
                  {f.pontos.map((p) => <i key={p.c} data-pt={p.c === "PT" || undefined} style={{ left: `${p.x}%` }} data-dica={`${p.n}: ${valorComUnidade(p.v, f.unidade, f.casas)}`} />)}
                </span>
                <span className="prt-faixa-lugar"><b>{f.lugar}.º</b> em {f.de}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="prt-frase">Cada ponto é um país da União Europeia; Portugal a azul. À direita, o melhor.</p>
        <Paginas area={mapa.mundo} />
      </section>

      <section className="prt-lugar" aria-labelledby="prt-lugar">
        <h3 id="prt-lugar"><Link href="/concelhos">Território</Link></h3>
        <p className="prt-frase">Escreva o nome do seu concelho e veja os números dele, a câmara, os contratos, o tempo e os serviços mais perto.</p>
        <CaixaProcura />
        <Paginas area={mapa.territorio} />
      </section>

      <section className="prt-contas" aria-labelledby="prt-contas">
        <h3 id="prt-contas"><Link href="/simuladores">Simuladores</Link></h3>
        <p className="prt-frase">De um salário de <strong>{numero(d.conta.bruto, 0)} €</strong>, o médio em Portugal, chegam à conta de uma pessoa solteira:</p>
        <p className="prt-liquido"><b>{numero(mes.naConta, 0)} €</b> por mês</p>
        <div className="prt-barra">
          {partes.map((p) => <span key={p.nome} className={p.classe} style={{ flexGrow: p.v }} data-dica={`${p.nome}: ${numero(p.v, 0)} €`}><i>{p.nome}</i>{numero(p.v, 0)} €</span>)}
        </div>
        <ul className="prt-barra-chave">{partes.map((p) => <li key={p.nome}><i className={p.classe} />{p.nome} <b>{numero(p.v, 0)} €</b></li>)}</ul>
        <Paginas area={mapa.simuladores} />
      </section>

      <section className="prt-explorar" aria-labelledby="prt-explorar">
        <h3 id="prt-explorar"><Link href="/maquina-do-tempo">Explorar</Link></h3>
        <div className="prt-contraste" role="table" aria-label="Portugal em 1974 e hoje">
          <div role="row" className="prt-contraste-topo"><span role="columnheader" /><b role="columnheader">1974</b><b role="columnheader">Hoje</b></div>
          {contraste.map((m) => (
            <div role="row" key={m.id}>
              <span role="rowheader">{m.nome}</span>
              <span role="cell">{numero(m.valores[1974], m.casas)}{m.sufixo}</span>
              <span role="cell">{numero(m.agora.v, m.casas)}{m.sufixo}</span>
            </div>
          ))}
        </div>
        <Paginas area={mapa.explorar} />
      </section>
    </div>
  );
}
