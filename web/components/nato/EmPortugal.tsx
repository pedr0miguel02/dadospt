/** A NATO em Portugal: as datas e o que cá está hoje. */
import { TituloSeccao } from "@/components/TituloSeccao";

const DATAS: [string, string, string][] = [
  ["1949", "Fundador", "Portugal assina o tratado em Washington, a 4 de abril, com outros onze países."],
  ["1952", "Reunião de Lisboa", "Numa reunião no Instituto Superior Técnico, em fevereiro, a aliança cria o cargo de secretário‑geral e passa a ter um conselho permanente."],
  ["1967", "O primeiro comando", "Abre, numa casa perto de Sintra, o primeiro comando da NATO em Portugal, para a vigilância desta parte do Atlântico. Passou para Oeiras em 1971 e fechou em 2012."],
  ["2010", "Cimeira de Lisboa", "Os chefes de Estado e de governo aprovam, a 19 e 20 de novembro, o Conceito Estratégico da década seguinte."],
  ["2021", "Academia da NATO", "É inaugurada em Oeiras a academia de formação de técnicos de comunicações e informática."],
];
const HOJE: [string, string, string, string][] = [
  ["Oeiras", "STRIKFORNATO", "As forças navais de ataque e apoio da NATO. O comando está em Oeiras desde 2012 e é chefiado pelo almirante da Sexta Esquadra dos Estados Unidos.", "https://sfn.nato.int/about.aspx"],
  ["Oeiras", "Academia NCI", "Forma em comunicações, ciberdefesa e sistemas de comando, a mais de 8 000 alunos por ano.", "https://www.ncia.nato.int/what-we-do/nci-academy"],
  ["Monsanto, Lisboa", "JALLC", "Estuda as operações e os exercícios da aliança para identificar melhorias.", "https://www.jallc.nato.int/"],
  ["Fonte da Telha, Almada", "Estação de satélites", "Uma das antenas em terra das comunicações por satélite da NATO.", "https://www.nato.int/en/about-us/organization/nato-on-the-map"],
];

export function EmPortugal() {
  return (
    <section className="nt-portugal" data-fundo="marinho" aria-labelledby="em-portugal">
      <TituloSeccao id="em-portugal">A NATO em Portugal</TituloSeccao>
      <ol className="nt-datas">{DATAS.map(([ano, nome, texto]) => <li key={ano}><b>{ano}</b><div><h3>{nome}</h3><p>{texto}</p></div></li>)}</ol>
      <h3 className="nt-hoje-titulo">Organismos da NATO em Portugal</h3>
      <ul className="nt-hoje">{HOJE.map(([onde, nome, texto, url]) => <li key={nome}><p className="nt-onde">{onde}</p><h4><a href={url}>{nome}</a></h4><p>{texto}</p></li>)}</ul>
      <p className="org-fonte">Fonte: NATO, <a href="https://www.nato.int/en/about-us/nato-history/history-by-theme/my-country-and-nato/portugal-and-nato">Portugal and NATO</a> e páginas dos organismos</p>
    </section>
  );
}
