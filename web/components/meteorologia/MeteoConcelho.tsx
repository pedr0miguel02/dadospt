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
import { CLASSES_INCENDIO, dadosMeteorologia, dadosTempo, precipitacaoDoConcelho } from "@/lib/meteorologia";

import { AvisosConcelho } from "./AvisosConcelho";
import { PrevisaoConcelho } from "./PrevisaoConcelho";
import { TituloSeccao } from "@/components/TituloSeccao";

/** Nas ilhas, a previsão do local do IPMA na mesma ilha (pelos dois primeiros algarismos do código do concelho). */
const ILHAS: Record<string, string> = {
  "31": "Funchal", "32": "Porto Santo", "41": "Vila do Porto", "42": "Ponta Delgada", "43": "Angra do Heroísmo", "44": "Santa Cruz da Graciosa",
  "45": "Velas", "46": "Madalena", "47": "Horta", "48": "Santa Cruz das Flores", "49": "Vila do Corvo",
};
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const nomeDia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`));
const mm = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} mm`;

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
      <TituloSeccao base="" id="mt-concelho-titulo" ler={<>O quadro azul mostra a previsão para os próximos dias, com a temperatura mínima e a máxima. No gráfico seguinte, cada coluna é um dos últimos dias, da temperatura mais baixa à mais alta, e o círculo por baixo é proporcional à precipitação.</>}>Meteorologia</TituloSeccao>
      {previsao && previsao.dias.some((x) => x.d) && <PrevisaoConcelho nome={previsao.local.nome} dias={previsao.dias} tipos={tempo?.tipos ?? {}} />}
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
          Calor e frio desde {clima.anos[0]}
          <Info sobre="os graus-dia"><Ler>Cada faixa é um ano desde 1980: vermelha se teve mais calor do que o habitual e azul se teve menos. Na grelha, cada coluna é um ano e cada linha é um mês: quanto mais escuro, mais calor. Os botões permitem escolher calor ou frio.</Ler>Os graus-dia somam a diferença entre a temperatura média de cada dia e um limiar, o que reflete a intensidade e a duração do calor ou do frio.
            O Eurostat publica-os por sub-região. A cor de cada ano depende da sua posição entre todos os anos da mesma região.
          </Info>
        </TituloSeccao>
        <RiscasCalor anos={clima.anos} regioes={clima.regioes} />
        <p className="ranking-nota">Fonte: Eurostat, com os dados meteorológicos do Centro Comum de Investigação da Comissão Europeia.</p>
      </section>
    )}
    </>
  );
}
