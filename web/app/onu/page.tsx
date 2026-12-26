import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/app/edificios-da-uniao/edificios.css";
import "@/components/organizacoes/organizacoes.css";
import "@/components/onu/polar.css";
import "@/components/onu/votacoes.css";
import "./onu.css";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Conselho } from "@/components/onu/Conselho";
import { Mundo } from "@/components/onu/Mundo";
import { Paz } from "@/components/onu/Paz";
import { Quota } from "@/components/onu/Quota";
import { Roda } from "@/components/onu/Roda";
import { Sol } from "@/components/onu/Sol";
import { Votacoes } from "@/components/onu/Votacoes";
import { Casa } from "@/components/organizacoes/Casa";
import { Ficha } from "@/components/organizacoes/Ficha";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { hojeLisboa } from "@/lib/calendario";
import { cartaoOnu } from "@/lib/cartoes/mundo";
import { MUDANCA, secretariosOnu, SEDE_ONU } from "@/lib/onu";
import { dadosOnu, mandatoDePortugal, mesaDoConselho, pazPorPais, quemPaga } from "@/lib/onuDados";
import { acordoPorAno, assembleia, listaDeVotos, mapaPolar, portugalPorAno, votacoesOnu } from "@/lib/onuVotos";
import { dataLonga } from "@/lib/periodos";
import { votacoes } from "@/lib/procuraOnu";

export const metadata: Metadata = {
  title: "Portugal na ONU",
  description: "Portugal nas Nações Unidas: países com votações mais próximas das de Portugal, todas as votações da Assembleia Geral desde 1946, Conselho de Segurança, militares portugueses em missões de paz e contribuições de cada país.",
  alternates: { canonical: "/onu" },
};

const ISO_VETO: Record<string, string> = { Rússia: "RU", "Estados Unidos": "US", "Reino Unido": "GB", China: "CN", França: "FR" };

export default function Onu() {
  const d = dadosOnu(), hoje = hojeLisboa(), mesa = mesaDoConselho(d, hoje), interina = hoje >= MUDANCA, mandato = mesa && mandatoDePortugal(d, mesa.ano), anos = portugalPorAno().filter((x) => x.Y + x.A + x.N > 0), acordo = acordoPorAno(), v = votacoesOnu(), ag = assembleia(), iniciais = votacoes(listaDeVotos()).slice(0, 8);
  // O último ano com as votações todas: a biblioteca publica os votos com meses de atraso
  const ultimo = anos.at(-1)!.ano, completo = +v.ultima.slice(5, 7) === 12 ? ultimo : ultimo - 1, quem = quemPaga(d);
  const dados = <a href="https://psdata.un.org/">Nações Unidas, Peace and Security Data Hub</a>, biblioteca = <><a href="https://digitallibrary.un.org/record/4060887">Biblioteca Dag Hammarskjöld, das Nações Unidas</a>, General Assembly Voting Data, edição de {dataLonga(v.edicao)}</>;
  return (
    <Pagina>
      <div className="pagina-org pagina-onu">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoOnu()} />
        </div>
        <Mundo mapa={mapaPolar()} anos={anos.map((x) => x.ano)} atual={completo} inicial={acordo[completo]} fonte={<>Fonte: {biblioteca}. Contas do Lusómetro</>} />
        <Ficha iso="un" daBandeira="das Nações Unidas" factos={[
          ["Fundação", "24 de outubro de 1945, com 51 países"], ["Membros", "193 países, um voto para cada um na Assembleia Geral"],
          ["Bandeira", <>O mapa do mundo visto do Polo Norte, entre dois ramos de oliveira, símbolo da paz<Info sobre="a bandeira">O emblema foi aprovado a 7 de dezembro de 1946 e a bandeira a 20 de outubro de 1947. O azul foi escolhido por oposição ao vermelho da guerra. O uso do emblema é reservado à ONU: nesta página serve apenas para a identificar.</Info></>],
          ["Hino", <>Não tem hino oficial<Info sobre="o hino">Em 1971 estreou‑se um Hino às Nações Unidas, com música de Pau Casals e poema de W. H. Auden, que nunca foi adotado como oficial.</Info></>],
          ["Línguas", "Árabe, chinês, espanhol, francês, inglês e russo"],
        ]}>Organização das Nações Unidas. Reúne quase todos os países do mundo, com o objetivo de manter a paz e promover a cooperação internacional.</Ficha>
        <Roda titulo="Secretário‑geral" lista={secretariosOnu(hoje)} fim={+hoje.slice(0, 4) + (+hoje.slice(5, 7) - 1) / 12 + 0.08}
          abre={interina
            ? <>Desde 1 de janeiro de 2027, Catherine Pollard, da Guiana, dirige a organização a título provisório{hoje < "2027-03-01" && ", até 28 de fevereiro"}. É a primeira mulher no cargo. Sucede ao português António Guterres, que exerceu o cargo durante dez anos.</>
            : <>O português António Guterres dirige a organização desde 2017 e termina o mandato a 31 de dezembro de 2026. No dia seguinte assume funções Catherine Pollard, da Guiana, a título provisório, até 28 de fevereiro. É a primeira mulher no cargo.</>}
          info={<>O secretário‑geral é nomeado pela Assembleia Geral, por proposta do Conselho de Segurança, em regra por cinco anos. No fim de 2026, o Conselho não chegou a acordo sobre o sucessor de António Guterres e a Assembleia nomeou uma secretária‑geral interina.</>}
          sobre={[
            { nome: "Presidente da Assembleia Geral", texto: <>Khalilur Rahman, do Bangladeche, na sessão de 2026 e 2027. A de 1995 e 1996 foi presidida por um português, Diogo Freitas do Amaral.</> },
            { nome: "Representante de Portugal", texto: <>O embaixador Rui Vinhas, desde junho de 2024.</> },
          ]}
          fonte={<>Fonte: Nações Unidas (<a href="https://www.un.org/sg/en/node/401498">secretários‑gerais</a>, <a href="https://press.un.org/en/2026/ga12821.doc.htm">nomeação de Catherine Pollard</a> e <a href="https://www.un.org/en/ga/president/81/">presidente da Assembleia</a>) e <a href="https://onu.missaoportugal.mne.gov.pt/">Missão de Portugal junto da ONU</a>. Fotografia de António Guterres: Ministério dos Negócios Estrangeiros da Áustria (CC BY 2.0)</>} />
        <Sol anos={anos} fonte={<>Fonte: {biblioteca}</>} />
        <Votacoes iniciais={iniciais} letrasIniciais={Object.fromEntries(iniciais.filter((x) => x.orgao === "AG").map((x) => [x.i, ag.votos[x.i][7]]))} paises={ag.paises} mapa={mapaPolar()} total={v.assembleia + v.conselho + v.chumbados} anos={[1946, +iniciais[0].dia.slice(0, 4)]}
          fonte={<>Fontes: {biblioteca}; <a href="https://psdata.un.org/">Peace and Security Data Hub</a>, para o Conselho de Segurança</>} />
        {mesa && <Conselho mesa={mesa} hoje={hoje} mandato={mandato ?? String(mesa.ano)} vetos={Object.entries(d.vetos.por).sort((a, b) => b[1] - a[1]).map(([nome, n]) => [ISO_VETO[nome], nome === "Rússia" ? "Rússia e URSS" : nome, n])} total={d.vetos.total} fonte={<>Fonte: {dados}</>} />}
        <Paz dados={pazPorPais(d)} mortes={d.paz.mortes} fonte={<>Fonte: {dados}</>} />
        <Quota quota={d.quota} paises={quem.paises} raio={quem.raio} hoje={d.quotas.ano} pago={d.pago ? { valor: (d.pago.dolares / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 }), dia: new Date(`${d.pago.dia}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long" }) } : null} fonte={<>Fonte: Nações Unidas, <a href="https://www.un.org/en/ga/contributions/scale.shtml">escala de quotas</a> e <a href="https://www.un.org/en/ga/contributions/honourroll.shtml">quadro de honra</a></>} />
        <Casa id="sede" titulo="A sede, em Nova Iorque" sede={SEDE_ONU} texto="Fica em Manhattan, junto ao rio East. O terreno pertence à ONU e tem estatuto internacional."
          factos={[["Torre do Secretariado", "39 andares, de 1950"], ["Sala da Assembleia Geral", "1952"], ["Terreno", "Comprado com 8,5 milhões de dólares oferecidos por John D. Rockefeller Jr."], ["Projeto", "Uma equipa de arquitetos de vários países, dirigida por Wallace Harrison"]]}
          fonte={<>Fontes: <a href="https://www.un.org/sites/un2.un.org/files/23-00051d_vs_factsheet_headquarters.pdf">Nações Unidas</a>; modelo em três dimensões da <a href="https://opendata.cityofnewyork.us/">cidade de Nova Iorque</a> e fotografia aérea do <a href="https://gis.ny.gov/">estado de Nova Iorque</a>, de que o Lusómetro fez a maquete</>} />
      </div>
    </Pagina>
  );
}
