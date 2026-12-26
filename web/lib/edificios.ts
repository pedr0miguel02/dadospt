import { hojeLisboa } from "./calendario";
/** Os sete edifícios onde se decide na União Europeia: o que lá está, quem preside e o que muda em Portugal. As maquetes estão em lib/maquetes.json e public/maquetes. */
export type IdEdificio = "berlaymont" | "europa" | "spaak" | "weiss" | "tribunal" | "bei" | "bce";
export type IdCidade = "bruxelas" | "estrasburgo" | "luxemburgo" | "frankfurt";
export interface Edificio {
  id: IdEdificio; nome: string; casa: string; cidade: IdCidade; /** O que se faz lá dentro. */ faz: string; preside: { cargo: string; nome: string; url: string };
  /** Altura em metros; `modelo` quando é a medida no modelo oficial em 3D. */ altura: { m: number; modelo?: boolean; url?: string }; /** Quando abriu. */ ano: string; nota: string;
  vista: { az: number; el: number; sol: number; perto: number }; /** Fachadas fotografadas ou desenhadas. */ foto: boolean; recorte: [number, number];
}
export const CIDADES: Record<IdCidade, { nome: string; em: string; x: number; y: number; km: number }> = {
  // Posição no mapa (lib/mapaEuropa.ts) e distância em linha reta a Lisboa
  bruxelas: { nome: "Bruxelas", em: "em Bruxelas", x: 301.1, y: 234.5, km: 1715 }, estrasburgo: { nome: "Estrasburgo", em: "em Estrasburgo", x: 323.2, y: 259.7, km: 1742 },
  luxemburgo: { nome: "Luxemburgo", em: "no Luxemburgo", x: 312.3, y: 248.3, km: 1714 }, frankfurt: { nome: "Frankfurt", em: "em Frankfurt", x: 330.1, y: 243.7, km: 1893 },
};
export const LISBOA_MAPA = [180.3, 345.2] as const;

/** Christine Lagarde deixa o cargo a 7 de fevereiro de 2027 (comunicado do BCE de 29 de outubro de 2026); Pablo Hernández de Cos começa a 8 (BCE, 14 de dezembro; Conselho Europeu, 16 de dezembro). */
const BCE_PRESIDENTE = hojeLisboa() < "2027-02-08" ? "Christine Lagarde" : "Pablo Hernández de Cos";

export const EDIFICIOS: Edificio[] = [
  { id: "berlaymont", nome: "Berlaymont", casa: "Comissão Europeia", cidade: "bruxelas", faz: "Propõe as leis europeias, verifica se os países as cumprem e gere o orçamento da União.", preside: { cargo: "Presidente da Comissão", nome: "Ursula von der Leyen", url: "https://commission.europa.eu/about/organisation/president_pt" },
    altura: { m: 62, modelo: true }, ano: "1967", nota: "O edifício tem quatro alas curvas, de tamanhos diferentes, e o nome do convento que existia no local, o das Damas de Berlaymont. Esteve encerrado treze anos, até 2004, para remoção do amianto.", vista: { az: -30, el: 17, sol: 30, perto: 0.8 }, foto: false, recorte: [340, 174] },
  { id: "europa", nome: "Europa", casa: "Conselho Europeu e Conselho da União Europeia", cidade: "bruxelas", faz: "Reúne os 27 chefes de Estado ou de governo e os ministros de cada país, que votam as leis.", preside: { cargo: "Presidente do Conselho Europeu", nome: "António Costa", url: "https://www.consilium.europa.eu/pt/european-council/president/" },
    altura: { m: 52, modelo: true }, ano: "Dezembro de 2016", nota: "As duas fachadas novas usam 3750 caixilhos de janelas antigas, de demolições em toda a União. No interior há uma sala em forma de lanterna; o restante é um palácio dos anos 20.", vista: { az: 140, el: 18, sol: 100, perto: 0.78 }, foto: false, recorte: [202, 128] },
  { id: "spaak", nome: "Paul‑Henri Spaak", casa: "Parlamento Europeu", cidade: "bruxelas", faz: "É a sala de Bruxelas do Parlamento Europeu, usada nas sessões mais curtas. As comissões parlamentares reúnem‑se nesta cidade.", preside: { cargo: "Presidente do Parlamento Europeu", nome: "Roberta Metsola", url: "https://the-president.europarl.europa.eu/" },
    altura: { m: 70, modelo: true }, ano: "1993", nota: "Tem o nome do político belga que foi um dos fundadores da União. A forma oval deu‑lhe a alcunha de Caprice des Dieux, nome de um queijo francês.", vista: { az: 20, el: 22, sol: 75, perto: 0.82 }, foto: false, recorte: [217, 172] },
  { id: "weiss", nome: "Louise Weiss", casa: "Parlamento Europeu", cidade: "estrasburgo", faz: "É a sede oficial do Parlamento Europeu. Recebe as sessões plenárias mensais, em que é votada a maior parte das leis.", preside: { cargo: "Presidente do Parlamento Europeu", nome: "Roberta Metsola", url: "https://the-president.europarl.europa.eu/" },
    altura: { m: 60, url: "https://www.strasbourg.eu/en/web/strasbourg-int/european-parliament" }, ano: "Dezembro de 1999", nota: "A torre redonda tem um topo inacabado de forma intencional, que representa uma Europa em construção. Tem 1133 gabinetes.", vista: { az: -60, el: 22, sol: 0, perto: 0.84 }, foto: true, recorte: [534, 196] },
  { id: "tribunal", nome: "Tribunal de Justiça", casa: "Tribunal de Justiça da União Europeia", cidade: "luxemburgo", faz: "Interpreta as leis europeias e julga os países que não as cumprem. As suas decisões são obrigatórias para todos os tribunais nacionais.", preside: { cargo: "Presidente do Tribunal de Justiça", nome: "Koen Lenaerts", url: "https://curia.europa.eu/jcms/jcms/Jo2_7027/pt" },
    altura: { m: 118, url: "https://curia.europa.eu/site/jcms/qua3_6438/en/" }, ano: "1973, a torre mais alta em 2019", nota: "A torre mais alta tem 118 metros e é o edifício mais alto do Luxemburgo. Os gabinetes dos juízes ficam num anel à volta do antigo palácio.", vista: { az: 28, el: 20, sol: 80, perto: 0.82 }, foto: true, recorte: [638, 348] },
  { id: "bei", nome: "Banco Europeu de Investimento", casa: "Banco Europeu de Investimento", cidade: "luxemburgo", faz: "Empresta dinheiro a longo prazo a países, câmaras e empresas para projetos de interesse da União.", preside: { cargo: "Presidente do Banco", nome: "Nadia Calviño", url: "https://www.eib.org/en/about/governance-and-structure/statutory-bodies/management-committee/?lang=pt" },
    altura: { m: 44, modelo: true }, ano: "1980; edifício novo em 2008", nota: "São dois edifícios contíguos: o mais antigo, em betão e em degraus, e o mais recente, sob uma cobertura de vidro em arco.", vista: { az: 66, el: 18, sol: 116, perto: 0.92 }, foto: true, recorte: [882, 166] },
  { id: "bce", nome: "Banco Central Europeu", casa: "Banco Central Europeu", cidade: "frankfurt", faz: "Fixa os juros da Zona Euro para manter a inflação perto dos 2 % e supervisiona os maiores bancos.", preside: { cargo: "Presidente do Banco", nome: BCE_PRESIDENTE, url: "https://www.ecb.europa.eu/ecb/decisions/eb/html/executive-board-terms-of-office.pt.html" },
    altura: { m: 185, url: "https://www.ecb.europa.eu/ecb/premises/html/index.pt.html" }, ano: "Março de 2015", nota: "São duas torres de vidro, de 43 e 45 andares, unidas por um átrio. Ao lado foi preservado o antigo mercado abastecedor da cidade, com 250 metros de comprimento.", vista: { az: 24, el: 12, sol: 80, perto: 0.8 }, foto: false, recorte: [483, 436] },
];
/** O que muda em Portugal, com os números do site (preenchido no servidor, em lib/edificiosDados.ts). */
export interface EmPortugal { texto: string; href?: string; ligacao?: string }
export const edificio = (id: IdEdificio) => EDIFICIOS.find((e) => e.id === id)!;
