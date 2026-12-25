/**
 * Página de cada concelho: a previsão para a capital do distrito, os avisos do IPMA para o distrito (ou
 * região), o perigo de incêndio rural de hoje e amanhã, a temperatura e a chuva dos últimos dias e o calor e o frio desde 1980.
 */
import { deLugar } from "@/lib/lugares";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";

import { Analise } from "@/components/Analise";
import { Meteograma } from "@/components/clima/Meteograma";
import { RiscasCalor } from "@/components/clima/RiscasCalor";
import { Info, Ler } from "@/components/Info";
import { analiseTempoConcelho } from "@/lib/analiseTempo";
import { dadosTemperatura, nuts3De, regioesClima } from "@/lib/clima";
import { CEUS, corTemp } from "@/lib/ceus";
import { ANGULO_RUMO, ceuDoTipo, RUMOS, VENTO } from "@/lib/meteoClasses";
import { CLASSES_INCENDIO, dadosMeteorologia, dadosTempo, precipitacaoDoConcelho } from "@/lib/meteorologia";

import { IconeTempo } from "./IconeTempo";

import { AvisosConcelho } from "./AvisosConcelho";
import { TituloSeccao } from "@/components/TituloSeccao";

/** Nas ilhas, a previsão do local do IPMA na mesma ilha (pelos dois primeiros algarismos do código do concelho). */
const ILHAS: Record<string, string> = {
  "31": "Funchal", "32": "Porto Santo", "41": "Vila do Porto", "42": "Ponta Delgada", "43": "Angra do Heroísmo", "44": "Santa Cruz da Graciosa",
  "45": "Velas", "46": "Madalena", "47": "Horta", "48": "Santa Cruz das Flores", "49": "Vila do Corvo",
};
const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long" });
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const DIA_CURTO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const nomeDia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`));
const grau = (v: number | null) => (v === null ? "—" : `${Math.round(v)}°`);
const mm = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} mm`;

export async function MeteoConcelho({ codigo, nome, distrito, nomeDistrito }: { codigo: string; nome: string; distrito: string; nomeDistrito: string }) {
  const d = dadosMeteorologia();
  if (!d) return null;
  const avisos = d.avisos.filter((a) => a.regiao === distrito);
  const incendio = (d.incendio ?? []).map((x) => ({ data: x.data, classe: CLASSES_INCENDIO.find((c) => c.id === x.valores[codigo]) })).filter((x) => x.classe);
  const temp = dadosTemperatura();
  const prec = new Map(precipitacaoDoConcelho(codigo, 60).map((x) => [x.data, x.mm]));
  const dias = temp?.concelhos[codigo]
    ? temp.datas.map((data, k) => ({ data, min: temp.concelhos[codigo][k]?.[0] ?? null, max: temp.concelhos[codigo][k]?.[1] ?? null, mm: prec.get(data) ?? null })).filter((x) => x.max !== null).slice(-30)
    : [];
  const sub = nuts3De(codigo);
  const clima = sub ? await regioesClima([sub, "PT"]) : null;
  // A previsão da capital do distrito (nas regiões autónomas, a da ilha)
  const tempo = dadosTempo();
  const ilha = ILHAS[codigo.slice(0, 2)];
  const local = tempo?.previsao?.locais.find((l) => l.regiao === distrito && l.nome === (ilha ?? nomeDistrito));
  const previsao = tempo?.previsao && local ? { local, dias: tempo.previsao.datas.map((data, k) => ({ data, d: tempo.previsao!.valores[local.id]?.[k] ?? null })) } : null;
  const onde = distrito === "20" ? "nos Açores" : distrito === "30" ? "na Madeira" : `no distrito ${deLugar(nomeDistrito)}`;
  return (
    <>
    <section className="ct-camara mt-concelho" aria-labelledby="mt-concelho-titulo">
      <TituloSeccao base="" id="mt-concelho-titulo" ler={<>No quadro azul está a previsão para os próximos dias: cada barra vai da mínima à máxima. Em baixo, cada coluna é um dos últimos dias, da temperatura mais baixa à mais alta, e a bolinha por baixo é a chuva: quanto maior, mais choveu.</>}>Meteorologia</TituloSeccao>
      {previsao && previsao.dias[0].d && (() => {
        const hoje = previsao.dias[0].d!;
        const [c1, c2, brilho] = CEUS[ceuDoTipo(hoje[3])];
        const validos = previsao.dias.flatMap(({ d }) => (d ? [d] : []));
        const tmin = Math.min(...validos.flatMap((d) => (d[0] !== null ? [d[0]] : [])));
        const tmax = Math.max(...validos.flatMap((d) => (d[1] !== null ? [d[1]] : [])));
        const pos = (v: number) => ((v - tmin) / Math.max(tmax - tmin, 1)) * 100;
        return (
          <div className="ptc" style={{ "--ceu-1": c1, "--ceu-2": c2, "--brilho": brilho } as React.CSSProperties}>
            <div className="ptc-hoje">
              <h3 className="ptc-local">{previsao.local.nome}</h3>
              <p className="ptc-quando">Hoje, {DIA_CURTO.format(new Date(`${previsao.dias[0].data}T12:00:00Z`))}</p>
              <div className="ptc-grande">
                <IconeTempo ceu={ceuDoTipo(hoje[3])} titulo={tempo?.tipos[String(hoje[3])]} tamanho={68} />
                <p className="ptc-max">{grau(hoje[1])}</p>
                <p className="ptc-min">mín. {grau(hoje[0])}</p>
              </div>
              <p className="ptc-descricao">{tempo?.tipos[String(hoje[3])]}</p>
              <p className="ptc-extra">
                {hoje[2] !== null && <span>Chuva {Math.round(hoje[2])}&nbsp;%</span>}
                {VENTO[hoje[4]] && (
                  <span>
                    Vento {VENTO[hoje[4]]}
                    {RUMOS[hoje[5]] && <> de {RUMOS[hoje[5]]} <i className="ptc-seta" aria-hidden="true" style={{ rotate: `${(ANGULO_RUMO[hoje[5]] ?? 0) + 180}deg` }} /></>}
                  </span>
                )}
              </p>
            </div>
            <ol className="ptc-dias" aria-label="Previsão para os próximos dias">
              {previsao.dias.map(({ data, d }, k) => d && (
                <li key={data}>
                  <span className="ptc-dia">{k === 0 ? "Hoje" : k === 1 ? "Amanhã" : SEMANA.format(new Date(`${data}T12:00:00Z`)).replace(/-feira$/, "").replace(/^./, (l) => l.toUpperCase())}</span>
                  <IconeTempo ceu={ceuDoTipo(d[3])} titulo={tempo?.tipos[String(d[3])]} tamanho={30} />
                  <span className="ptc-prob">{d[2] !== null && d[2] >= 20 ? `${Math.round(d[2])}\u00a0%` : ""}</span>
                  <span className="ptc-tmin">{grau(d[0])}</span>
                  <span className="ptc-barra" aria-hidden="true">
                    {d[0] !== null && d[1] !== null && (
                      <i style={{ left: `${pos(d[0])}%`, width: `${Math.max(pos(d[1]) - pos(d[0]), 4)}%`, background: `linear-gradient(to right, ${corTemp(d[0])}, ${corTemp(d[1])})` }} />
                    )}
                  </span>
                  <span className="ptc-tmax">{grau(d[1])}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })()}
      <h3 className="mt-concelho-sub"><IconeTema tema="aviso" tamanho={22} classe="sub-icone" />Avisos {onde}</h3>
      <AvisosConcelho avisos={avisos} lido={d.avisos_lidos ?? d.atualizado} onde={onde} />
      {incendio.length > 0 && (
        <>
          <h3 className="mt-concelho-sub"><IconeTema tema="incendio" tamanho={22} classe="sub-icone" />Perigo de incêndio rural</h3>
          <ul className="mt-incendio-dias">
            {incendio.map((x) => (
              <li key={x.data}>
                <span className="mt-cor" style={{ background: x.classe!.cor }} aria-hidden="true" />
                <span>{nomeDia(x.data).replace(/^./, (l) => l.toUpperCase())}: <b>{x.classe!.rotulo.toLowerCase()}</b></span>
              </li>
            ))}
          </ul>
        </>
      )}
      {dias.length > 1 && (
        <>
          <h3 className="mt-concelho-sub"><IconeTema tema="meteorologia" tamanho={22} classe="sub-icone" />Os últimos {dias.length} dias</h3>
          <Meteograma dias={dias} nome={nome} />
          <Analise itens={analiseTempoConcelho(codigo, nome)} />
        </>
      )}
      <p className="ranking-nota">
        Fonte: IPMA. A temperatura e a chuva são valores médios da área do concelho em cada dia. Todo o país em{" "}
        <Link href="/meteorologia">meteorologia</Link>.
      </p>
    </section>
    {clima && clima.regioes.length > 0 && (
      <section className="ct-camara mt-concelho" aria-labelledby="mt-clima-titulo">
        <TituloSeccao base="" id="mt-clima-titulo">
          O calor e o frio desde {clima.anos[0]}
          <Info sobre="os graus-dia"><Ler>Cada risca é um ano desde 1980: vermelha se teve mais calor do que é costume, azul se teve menos. Na grelha de baixo, cada coluna é um ano e cada linha é um mês: quanto mais escuro, mais calor. O botão troca o calor pelo frio.</Ler>Os graus-dia somam quanto a temperatura média de cada dia passou de um limiar: juntam a força e a duração do calor ou do frio.
            O Eurostat publica-os por sub-região. Cada risca é um ano, com a cor do lugar que ocupa entre todos os anos da mesma região;
            por baixo está cada mês.
          </Info>
        </TituloSeccao>
        <RiscasCalor anos={clima.anos} regioes={clima.regioes} />
        <p className="ranking-nota">Fonte: Eurostat, com os dados meteorológicos do Centro Comum de Investigação da Comissão Europeia.</p>
      </section>
    )}
    </>
  );
}
