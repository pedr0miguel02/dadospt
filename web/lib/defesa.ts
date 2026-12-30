/**
 * As Forças Armadas em números publicados pelos ramos, pelo Estado-Maior-General, pelas Nações Unidas e no Diário da República.
 * Consulta: dezembro de 2026. As fontes de cada parte estão em FONTES.
 */
export const FONTES = {
  forcaAerea: "https://www.emfa.pt/paginas/fap/ficheiros/2025/Ficheiros%20gerais/Relatorio%20Anual%20Atividades%202025.pdf",
  aeronaves: "https://www.emfa.pt/aeronaves",
  exercito: "https://www.exercito.pt/pt/Comunicao%20%20Transparencia%20Admin/RELAT%C3%93RIO%20DE%20ATIVIDADES%202025.pdf",
  viaturas: "https://www.exercito.pt/pt/meios/equipamentos",
  marinha: "https://www.marinha.pt/pt/informacao-instituicional/Documents/AEM_2025.pdf",
  navios: "https://www.marinha.pt/pt/os_meios/",
  destacadas: "https://www.emgfa.pt/pt/comunicacao/Documents/2025%20FND.pdf",
  lpm: "https://files.diariodarepublica.pt/1s/2023/08/15900/0000200008.pdf",
  onu: "https://www.unroca.org/en/portugal/report/2025/",
  cfe: "https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/423149/CFE_2015.pdf",
};

export type Ramo = "ar" | "mar" | "terra";
export const RAMOS: Record<Ramo, { nome: string; curto: string; militares: number; oque: string; fonte: string; onde: string }> = {
  terra: { nome: "Exército", curto: "Exército", militares: 11783, oque: "Efetivo total de militares no fim de 2025", fonte: FONTES.exercito, onde: "Relatório de Atividades de 2025, p. 65" },
  mar: { nome: "Marinha", curto: "Marinha", militares: 6147, oque: "Militares na efetividade de serviço em 2025", fonte: FONTES.marinha, onde: "Anuário Estatístico de 2025, p. 92" },
  ar: { nome: "Força Aérea", curto: "Força Aérea", militares: 4830, oque: "Militares dos quadros permanentes e em contrato no fim de 2025, sem os que estão em formação", fonte: FONTES.forcaAerea, onde: "Relatório Anual de Atividades de 2025, anexo B" },
};

/** Um meio: o desenho (silhuetas.ts), o que faz e as características que o ramo publica. */
export interface Meio { id: string; ramo: Ramo; grupo: string; nome: string; faz: string; factos: [string, string][]; navios?: string; url: string; url2?: string }
const A = "https://www.emfa.pt/aeronave-", N = "https://www.marinha.pt/pt/os_meios/", X = FONTES.viaturas;
export const MEIOS: Meio[] = [
  { id: "f16", ramo: "ar", grupo: "Combate", nome: "F-16 AM", faz: "Caça para a defesa do espaço aéreo e o ataque a alvos no solo e no mar.", factos: [["Comprimento", "15,03 m"], ["Envergadura", "9,45 m"], ["Velocidade máxima", "2 160 km/h"], ["Raio de ação", "900 km"], ["Ao serviço desde", "1994, nesta versão desde 2003"], ["Esquadras", "201 e 301, Monte Real"]], url: `${A}18-lockheed-martin-f16-am` },
  { id: "p3c", ramo: "ar", grupo: "Patrulha e transporte", nome: "P-3C Orion", faz: "Patrulha do mar, deteção de submarinos e busca e salvamento.", factos: [["Comprimento", "35,6 m"], ["Envergadura", "30,4 m"], ["Velocidade máxima", "760 km/h"], ["Autonomia", "16 horas"], ["Ao serviço desde", "2010, nesta versão"], ["Esquadra", "601"]], url: `${A}15-lockheed-p3c-cup-orion` },
  { id: "kc390", ramo: "ar", grupo: "Patrulha e transporte", nome: "KC-390", faz: "Transporte de tropas e carga, reabastecimento em voo e evacuação médica.", factos: [["Comprimento", "35,2 m"], ["Envergadura", "35,05 m"], ["Velocidade máxima", "870 km/h"], ["Passageiros", "80, ou 74 macas"], ["Ao serviço desde", "2023"], ["Esquadra", "506"]], url: `${A}81-kc390` },
  { id: "c130", ramo: "ar", grupo: "Patrulha e transporte", nome: "C-130H Hercules", faz: "Transporte de tropas e carga e busca e salvamento.", factos: [["Comprimento", "29,79 m, ou 34,36 m na versão longa"], ["Envergadura", "40,41 m"], ["Velocidade máxima", "589 km/h"], ["Alcance", "6 480 km"], ["Ao serviço desde", "1977"], ["Esquadra", "501"]], url: `${A}2-lockheed-c130-h-h30-hercules` },
  { id: "c295", ramo: "ar", grupo: "Patrulha e transporte", nome: "C-295M", faz: "Transporte, vigilância marítima e busca e salvamento.", factos: [["Comprimento", "24,45 m"], ["Envergadura", "25,81 m"], ["Velocidade máxima", "470 km/h"], ["Alcance", "3 900 km"], ["Ao serviço desde", "2009"], ["Esquadra", "502"]], url: `${A}19-eads-c295m` },
  { id: "falcon900", ramo: "ar", grupo: "Patrulha e transporte", nome: "Falcon 900B", faz: "Transporte aéreo especial.", factos: [["Comprimento", "20,21 m"], ["Envergadura", "19,33 m"], ["Velocidade máxima", "1 065 km/h"], ["Passageiros", "14"], ["Esquadra", "504"]], url: `${A}83-dassault-falcon-900` },
  { id: "falcon50", ramo: "ar", grupo: "Patrulha e transporte", nome: "Falcon 50", faz: "Transporte aéreo especial e de doentes.", factos: [["Comprimento", "18,52 m"], ["Envergadura", "18,86 m"], ["Velocidade máxima", "887 km/h"], ["Passageiros", "12, ou 2 macas"], ["Esquadra", "504"]], url: `${A}12-dassault-falcon-50` },
  { id: "eh101", ramo: "ar", grupo: "Helicópteros", nome: "EH-101 Merlin", faz: "Busca e salvamento, transporte e vigilância.", factos: [["Comprimento", "19,3 m"], ["Diâmetro do rotor", "18,6 m"], ["Velocidade máxima", "277 km/h"], ["Raio de ação", "740 km"], ["Passageiros", "30, ou 16 macas"], ["Ao serviço desde", "2004"], ["Esquadras", "751 e 752"]], url: `${A}17-eh101-merlin` },
  { id: "uh60", ramo: "ar", grupo: "Helicópteros", nome: "UH-60 Black Hawk", faz: "Combate a incêndios e transporte.", factos: [["Comprimento", "19,5 m"], ["Diâmetro do rotor", "16,15 m"], ["Velocidade máxima", "314 km/h"], ["Passageiros", "12"], ["Ao serviço desde", "2023"], ["Esquadra", "551"]], url: `${A}82-uh60a-black-hawk-uh60l` },
  { id: "aw119", ramo: "ar", grupo: "Helicópteros", nome: "AW119 Koala", faz: "Instrução de pilotos, busca e salvamento e evacuação de doentes.", factos: [["Comprimento", "12,98 m"], ["Diâmetro do rotor", "10,83 m"], ["Velocidade máxima", "267 km/h"], ["Passageiros", "6"], ["Ao serviço desde", "2018"], ["Esquadra", "552"]], url: `${A}60-aw119-koala` },
  { id: "a29", ramo: "ar", grupo: "Instrução e drones", nome: "A-29N Super Tucano", faz: "Instrução de pilotos. Pode levar armamento e apoiar tropas em terra.", factos: [["Comprimento", "11,35 m"], ["Envergadura", "11,09 m"], ["Velocidade máxima", "520 km/h"], ["Alcance", "1 398 km"], ["Ao serviço desde", "2025"], ["Esquadra", "101"]], url: `${A}84-a29n-super-tucano` },
  { id: "tb30", ramo: "ar", grupo: "Instrução e drones", nome: "Epsilon TB-30", faz: "Instrução elementar e básica de pilotos.", factos: [["Comprimento", "7,59 m"], ["Envergadura", "7,92 m"], ["Velocidade máxima", "520 km/h"], ["Alcance", "1 224 km"], ["Esquadra", "101"]], url: `${A}9-aerospatiale-epsilon-tb30` },
  { id: "dhc1", ramo: "ar", grupo: "Instrução e drones", nome: "Chipmunk", faz: "Instrução elementar dos alunos da Academia da Força Aérea.", factos: [["Comprimento", "7,75 m"], ["Envergadura", "10,46 m"], ["Velocidade máxima", "287 km/h"], ["Esquadra", "802"]], url: `${A}8-chipmunk-mk-20-modif` },
  { id: "ask21", ramo: "ar", grupo: "Instrução e drones", nome: "Planador ASK 21", faz: "Instrução elementar, sem motor.", factos: [["Comprimento", "8,35 m"], ["Envergadura", "17 m"], ["Velocidade máxima", "280 km/h"], ["Esquadra", "802"]], url: `${A}5-ask21` },
  { id: "ogs42", ramo: "ar", grupo: "Instrução e drones", nome: "Drone OGS 42", faz: "Vigilância do mar e do território, sem tripulação a bordo.", factos: [["Comprimento", "2,75 m"], ["Envergadura", "4,2 m"], ["Autonomia", "9 horas, ou 6 com descolagem vertical"], ["Peso máximo", "40 kg"], ["Ao serviço desde", "2020"], ["Esquadra", "991"]], url: `${A}80-uavision-ogassa-ogs-42nvn` },

  { id: "bartolomeudias", ramo: "mar", grupo: "Combate", nome: "Fragatas da classe Bartolomeu Dias", faz: "Escolta no oceano e combate a navios, aviões e submarinos.", factos: [["Comprimento", "122,25 m"], ["Deslocamento", "3 320 t"], ["Velocidade máxima", "29 nós"], ["Guarnição", "158"], ["Armamento", "Peça de 76 mm, mísseis Sea Sparrow e Harpoon e torpedos"], ["Helicóptero", "Lynx Mk95"], ["Na Marinha desde", "2009"], ["Idade média", "31 anos"]], navios: "Bartolomeu Dias e D. Francisco de Almeida", url: `${N}fragatas/Paginas/nrp-bartolomeu-dias.aspx` },
  { id: "vascodagama", ramo: "mar", grupo: "Combate", nome: "Fragatas da classe Vasco da Gama", faz: "Escolta no oceano e combate a navios, aviões e submarinos.", factos: [["Comprimento", "115,9 m"], ["Deslocamento", "3 200 t"], ["Velocidade máxima", "32 nós"], ["Guarnição", "169"], ["Armamento", "Peça de 100 mm, mísseis Sea Sparrow e Harpoon e torpedos"], ["Helicóptero", "Lynx Mk95"], ["Na Marinha desde", "1991"], ["Idade média", "34 anos"]], navios: "Vasco da Gama, Álvares Cabral e Corte-Real", url: `${N}fragatas/Paginas/nrp-vasco-da-gama.aspx` },
  { id: "tridente", ramo: "mar", grupo: "Combate", nome: "Submarinos da classe Tridente", faz: "Vigilância e combate sem serem detetados.", factos: [["Comprimento", "67,9 m"], ["Deslocamento", "2 020 t em imersão"], ["Velocidade máxima", "mais de 20 nós em imersão"], ["Guarnição", "33"], ["Armamento", "Torpedos Black Shark, mísseis Sub-Harpoon e minas"], ["Construídos entre", "2007 e 2010"], ["Idade média", "16 anos"]], navios: "Tridente e Arpão", url: `${N}submarinos/Paginas/nrp-tridente.aspx`, url2: `${N}submarinos/Paginas/nrp-arpao.aspx` },
  { id: "vianadocastelo", ramo: "mar", grupo: "Patrulha", nome: "Patrulhas oceânicos da classe Viana do Castelo", faz: "Fiscalização da pesca, busca e salvamento e presença no alto mar.", factos: [["Comprimento", "83,1 m"], ["Deslocamento", "1 850 t"], ["Velocidade máxima", "21 nós"], ["Na Marinha desde", "2010"], ["Idade média", "15 anos"]], navios: "Viana do Castelo, Figueira da Foz, Sines e Setúbal", url: `${N}patrulhasoceanicos/Paginas/nrp-viana-do-castelo.aspx` },
  { id: "tejo", ramo: "mar", grupo: "Patrulha", nome: "Patrulhas costeiros da classe Tejo", faz: "Fiscalização e busca e salvamento junto à costa.", factos: [["Comprimento", "54 m"], ["Deslocamento", "345,8 t"], ["Velocidade máxima", "28 nós"], ["Na Marinha desde", "2016"], ["Idade média", "32 anos"]], navios: "Tejo, Douro e Mondego", url: `${N}patrulhas/Paginas/NRP-MONDEGO.aspx` },
  { id: "zaire", ramo: "mar", grupo: "Patrulha", nome: "Patrulha da classe Cacine", faz: "Fiscalização e patrulha.", factos: [["Comprimento", "48,1 m"], ["Deslocamento", "292 t"], ["Velocidade máxima", "20 nós"], ["Guarnição", "33"], ["Na Marinha desde", "1971"]], navios: "Zaire", url: `${N}patrulhas/Paginas/NRP-ZAIRE.aspx` },
  { id: "argos", ramo: "mar", grupo: "Patrulha", nome: "Lanchas da classe Argos", faz: "Fiscalização rápida junto à costa.", factos: [["Comprimento", "27 m"], ["Deslocamento", "94 t"], ["Velocidade máxima", "26 nós"], ["Guarnição", "8"], ["Na Marinha desde", "1991"]], navios: "Argos, Dragão, Escorpião, Cassiopeia e Hidra", url: `${N}lanchas/Paginas/nrp-argos.aspx` },
  { id: "centauro", ramo: "mar", grupo: "Patrulha", nome: "Lanchas da classe Centauro", faz: "Fiscalização rápida junto à costa.", factos: [["Comprimento", "27 m"], ["Deslocamento", "94 t"], ["Velocidade máxima", "26 nós"], ["Guarnição", "8"], ["Na Marinha desde", "2000"]], navios: "Centauro, Orion, Pégaso e Sagitário", url: `${N}lanchas/Paginas/nrp-centauro.aspx` },
  { id: "riominho", ramo: "mar", grupo: "Patrulha", nome: "Lancha Rio Minho", faz: "Patrulha do troço do rio Minho que faz fronteira com Espanha.", factos: [["Comprimento", "22,4 m"], ["Deslocamento", "70 t"], ["Calado", "0,77 m"], ["Construída em", "1991"]], navios: "Rio Minho", url: `${N}lanchas/Paginas/nrp-rio-minho.aspx` },
  { id: "dcarlos", ramo: "mar", grupo: "Ciência e instrução", nome: "Navios hidrográficos da classe D. Carlos I", faz: "Estudo do fundo do mar e do oceano.", factos: [["Comprimento", "68,3 m"], ["Deslocamento", "2 285 t"], ["Na Marinha desde", "1996"]], navios: "D. Carlos I e Almirante Gago Coutinho", url: `${N}hidrograficos/Paginas/nrp-d-carlosI.aspx` },
  { id: "andromeda", ramo: "mar", grupo: "Ciência e instrução", nome: "Lanchas hidrográficas da classe Andrómeda", faz: "Estudo de estuários e da costa.", factos: [["Comprimento", "31,4 m"], ["Deslocamento", "245 t"], ["Na Marinha desde", "1987"]], navios: "Andrómeda e Auriga", url: `${N}hidrograficos/Paginas/nrp-andromeda.aspx` },
  { id: "sagres", ramo: "mar", grupo: "Ciência e instrução", nome: "Navio-escola Sagres", faz: "Viagens de instrução dos cadetes e representação de Portugal.", factos: [["Comprimento", "89,5 m"], ["Deslocamento", "1 893 t"], ["Construído em", "1937"], ["Na Marinha desde", "1962"]], url: `${N}veleiros/Paginas/nrp-sagres.aspx` },
  { id: "creoula", ramo: "mar", grupo: "Ciência e instrução", nome: "Lugre Creoula", faz: "Treino de mar para jovens. Foi navio da pesca do bacalhau.", factos: [["Comprimento", "67,4 m"], ["Deslocamento", "1 300 t"], ["Construído em", "1937"], ["Na Marinha desde", "1987"]], url: `${N}veleiros/Paginas/ntm-creoula.aspx` },
  { id: "polar", ramo: "mar", grupo: "Ciência e instrução", nome: "Navio-escola Polar", faz: "Instrução de cadetes.", factos: [["Comprimento", "29,9 m"], ["Deslocamento", "77 t"], ["Na Marinha desde", "1983"]], url: `${N}veleiros/Paginas/nrp-polar.aspx` },
  { id: "zarco", ramo: "mar", grupo: "Ciência e instrução", nome: "Navio-escola Zarco", faz: "Instrução de cadetes.", factos: [["Comprimento", "23 m"], ["Deslocamento", "60 t"], ["Na Marinha desde", "2015"]], url: `${N}veleiros/Paginas/nrp-zarco.aspx` },

  { id: "leopard", ramo: "terra", grupo: "Viaturas de lagartas", nome: "Carro de combate Leopard 2 A6", faz: "O carro de combate do Exército, com uma peça de 120 mm.", factos: [["Comprimento", "10,97 m, com a peça"], ["Peso", "60 t"], ["Velocidade máxima", "68 km/h"], ["Guarnição", "4"], ["Ao serviço desde", "2008"]], url: X },
  { id: "m109", ramo: "terra", grupo: "Viaturas de lagartas", nome: "Obus autopropulsado M109 A5", faz: "Artilharia de 155 mm montada numa viatura blindada.", factos: [["Comprimento", "9 m"], ["Peso", "24,9 t"], ["Velocidade máxima", "53 km/h"], ["Guarnição", "6"], ["Ao serviço desde", "1981"]], url: X },
  { id: "m113", ramo: "terra", grupo: "Viaturas de lagartas", nome: "Viatura blindada M113", faz: "Transporte de tropas.", factos: [["Comprimento", "5,3 m"], ["Peso", "11,2 t"], ["Velocidade máxima", "64 km/h"], ["Lotação", "2 e 11 passageiros"], ["Ao serviço desde", "1977"]], url: X },
  { id: "pandur", ramo: "terra", grupo: "Viaturas de rodas", nome: "Viatura blindada Pandur II 8x8", faz: "Transporte de tropas, reconhecimento, comando, ambulância e luta contra blindados, conforme a versão.", factos: [["Comprimento", "7,62 m"], ["Peso", "18 a 22 t"], ["Velocidade máxima", "105 km/h"], ["Ao serviço desde", "2009"]], url: X },
  { id: "v150", ramo: "terra", grupo: "Viaturas de rodas", nome: "Viatura blindada Commando V-150", faz: "Reconhecimento. É anfíbia.", factos: [["Comprimento", "6,15 m"], ["Peso", "10,9 t"], ["Velocidade máxima", "90 km/h"], ["Guarnição", "5"], ["Ao serviço desde", "1989"]], url: X },
  { id: "vamtac", ramo: "terra", grupo: "Viaturas de rodas", nome: "Viatura tática VAMTAC ST5", faz: "Transporte protegido de forças ligeiras.", factos: [["Comprimento", "5,26 m"], ["Peso", "10,3 t"], ["Velocidade máxima", "100 km/h"], ["Lotação", "5"], ["Ao serviço desde", "2020"]], url: X },
  { id: "hmmwv", ramo: "terra", grupo: "Viaturas de rodas", nome: "Viatura tática HMMWV", faz: "Transporte, comunicações, ambulância e operações especiais.", factos: [["Comprimento", "4,84 m"], ["Peso", "4,8 t"], ["Velocidade máxima", "113 km/h"], ["Ao serviço desde", "2006"]], url: X },
  { id: "panhard", ramo: "terra", grupo: "Viaturas de rodas", nome: "Viatura blindada Panhard M11", faz: "Reconhecimento e combate com forças ligeiras.", factos: [["Comprimento", "3,96 m"], ["Peso", "3,5 t"], ["Velocidade máxima", "90 km/h"], ["Guarnição", "3"]], url: X },
  { id: "m114", ramo: "terra", grupo: "Artilharia rebocada e drone", nome: "Obus M114 A1", faz: "Artilharia de 155 mm, puxada por uma viatura.", factos: [["Comprimento", "7,32 m"], ["Peso", "5,8 t"], ["Cadência", "4 tiros por minuto"], ["Guarnição", "11"], ["Ao serviço desde", "1983"]], url: X },
  { id: "m119", ramo: "terra", grupo: "Artilharia rebocada e drone", nome: "Obus M119 LG", faz: "Artilharia de 105 mm. Pode ser lançada de paraquedas ou transportada por helicóptero.", factos: [["Comprimento", "6,13 m em posição de fogo"], ["Peso", "1,8 t"], ["Cadência", "12 tiros por minuto"], ["Guarnição", "6"], ["Ao serviço desde", "1998"]], url: X },
  { id: "raven", ramo: "terra", grupo: "Artilharia rebocada e drone", nome: "Drone RQ-11B Raven", faz: "Reconhecimento. É lançado à mão.", factos: [["Envergadura", "1,4 m"], ["Peso", "2,2 kg"], ["Raio de ação", "10 km"], ["Autonomia", "60 a 90 minutos"]], url: X },
];

/** As armas que o Exército apresenta no seu catálogo: o que são, o calibre, até onde chegam (em metros, quando o indica) e desde quando estão ao serviço. */
export const ARMAS: { nome: string; tipo: string; calibre: string; alcance: number | null; desde: number }[] = [
  { nome: "Morteiro pesado", tipo: "", calibre: "120 mm", alcance: 6500, desde: 1990 },
  { nome: "Morteiro pesado", tipo: "", calibre: "107 mm", alcance: 5360, desde: 1956 },
  { nome: "Stinger", tipo: "Míssil antiaéreo portátil", calibre: "70 mm", alcance: 5000, desde: 1994 },
  { nome: "Morteiro médio", tipo: "", calibre: "81 mm", alcance: 3000, desde: 1937 },
  { nome: "Milan", tipo: "Míssil contra blindados", calibre: "115 mm", alcance: 2000, desde: 1982 },
  { nome: "Carl-Gustaf M3", tipo: "Canhão sem recuo portátil", calibre: "84 mm", alcance: null, desde: 1982 },
  { nome: "HK GMG", tipo: "Lança-granadas automático", calibre: "40 mm", alcance: null, desde: 2018 },
  { nome: "FN SCAR-H e HK 417 A2", tipo: "Espingardas automáticas", calibre: "7,62 mm", alcance: null, desde: 2020 },
  { nome: "FN SCAR-L e HK 416 A5", tipo: "Espingardas automáticas", calibre: "5,56 mm", alcance: null, desde: 2020 },
  { nome: "Glock 17", tipo: "Pistola", calibre: "9 mm", alcance: null, desde: 2020 },
];

/** Horas de voo em 2025, por tipo de aeronave: planeadas e realizadas (em horas; os minutos vão em décimas). */
export const HORAS: [id: string, nome: string, planeadas: number, realizadas: number][] = [
  ["tb30", "Epsilon TB-30", 3500, 3498 + 10 / 60], ["f16", "F-16", 3500, 2644 + 55 / 60], ["c295", "C-295", 2872, 2567 + 25 / 60], ["uh60", "UH-60 Black Hawk", 2256, 917 + 5 / 60], ["eh101", "EH-101 Merlin", 2250, 2225 + 50 / 60], ["kc390", "KC-390", 1800, 1248 + 5 / 60], ["aw119", "AW119 Koala", 1750, 1845 + 20 / 60], ["ogs42", "Drone OGS 42", 1720, 633 + 55 / 60],
  ["p3c", "P-3C Orion", 1200, 1402], ["c130", "C-130", 1000, 1034 + 45 / 60], ["dhc1", "Chipmunk", 1000, 931 + 5 / 60], ["falcon50", "Falcon 50", 800, 889 + 30 / 60], ["falcon900", "Falcon 900B", 400, 308 + 40 / 60], ["ask21", "Planador ASK 21", 0, 31 + 30 / 60],
];
export const HORAS_TOTAL = { planeadas: 24048, realizadas: 20178 + 15 / 60 };

/** Militares por ano, em milhares, na série da NATO: em data/organizacoes/nato.json. */

export type Quem = "nato" | "ue" | "onu" | "outras" | "frontex";
export const QUEM: Record<Quem, { nome: string; militares: number; missoes: number }> = {
  nato: { nome: "NATO", militares: 1104, missoes: 15 }, outras: { nome: "Bilaterais e multilaterais", militares: 690, missoes: 11 }, onu: { nome: "Nações Unidas", militares: 227, missoes: 2 }, ue: { nome: "União Europeia", militares: 164, missoes: 8 }, frontex: { nome: "Frontex", militares: 20, missoes: 1 },
};
export const DESTACADAS = { missoes: 37, militares: 2205, navios: 7, aeronaves: 13, veiculos: 154 };
/** O raio do círculo de cada lugar: a área é proporcional ao número de militares. */
export const raioDefesa = (v: number) => Math.max(5, Math.sqrt(v) * 2.05);
/** As forças previstas para 2025, por lugar. */
export const LUGARES: { nome: string; lon: number; lat: number; m: [Quem, string, number][] }[] = [
  { nome: "Mediterrâneo", lon: 17.5, lat: 35.2, m: [["outras", "Força europeia de porta-aviões (ECGII), com uma fragata", 195], ["nato", "Operação Sea Guardian, com um avião P-3C", 59], ["ue", "Operação Irini, com um avião P-3C", 50], ["nato", "Operação Noble Shield, com um avião P-3C", 46], ["frontex", "Frontex, vigilância das fronteiras", 20], ["outras", "Força naval espanhola (Spamarfor)", 2]] },
  { nome: "Roménia", lon: 25, lat: 45.8, m: [["nato", "Força Nacional Destacada e operações especiais (eVA)", 283], ["outras", "Formação marítima (Maritime Capability Coalition)", 5], ["nato", "Estados-maiores (tFP)", 4]] },
  { nome: "República Centro-Africana", lon: 20.9, lat: 6.6, m: [["onu", "Minusca, com a Força de Reação Imediata", 225], ["ue", "Missão de formação da União Europeia (EUTM RCA)", 20], ["outras", "Célula de Informações Nacional", 5]] },
  { nome: "Lituânia e Estónia", lon: 23.9, lat: 55.6, m: [["nato", "Fuzileiros na Lituânia e um avião P-3C na Estónia (Assurance Measures)", 216]] },
  { nome: "Báltico e mar do Norte", lon: 6.5, lat: 57, m: [["nato", "Força naval permanente n.º 1, com uma fragata", 196], ["nato", "Mergulhadores contra minas (SNMCMG)", 6]] },
  { nome: "Itália", lon: 11.6, lat: 43.6, m: [["outras", "Força marítima europeia (Euromarfor), com uma fragata", 198]] },
  { nome: "Eslováquia", lon: 19.4, lat: 48.8, m: [["nato", "Grupo de combate multinacional, com carros de combate", 147], ["nato", "Unidade Conjunta Móvel, também no Báltico", 6]] },
  { nome: "Costa ocidental de África", lon: -16.6, lat: 5.4, m: [["outras", "Iniciativa Mar Aberto, com um patrulha oceânico", 115]] },
  { nome: "Estónia", lon: 25.6, lat: 58.9, m: [["nato", "Policiamento aéreo do Báltico, com quatro F-16", 95]] },
  { nome: "São Tomé e Príncipe", lon: 6.7, lat: 0.3, m: [["outras", "Fiscalização do mar, também em Cabo Verde, com um P-3C", 46], ["outras", "Capacitação da guarda costeira, com uma lancha", 37]] },
  { nome: "Cabo Verde", lon: -23.8, lat: 15.2, m: [["outras", "Fiscalização conjunta, com um patrulha oceânico", 58]] },
  { nome: "Moçambique", lon: 36, lat: -17.5, m: [["ue", "Assistência militar da União Europeia (EUMAM)", 50]] },
  { nome: "Atlântico", lon: -24, lat: 44, m: [["nato", "Operação Brilliant Shield, com um submarino", 38]] },
  { nome: "Guiné-Bissau", lon: -14.9, lat: 12, m: [["outras", "Missão portuguesa de capacitação", 27]] },
  { nome: "Alemanha e Polónia", lon: 13.4, lat: 51.6, m: [["ue", "Formação de militares ucranianos (EUMAM UA)", 20], ["nato", "Apoio à Ucrânia, em Wiesbaden (NSATU)", 4]] },
  { nome: "Índico e mar Vermelho", lon: 54, lat: 9, m: [["ue", "Operação Atalanta, contra a pirataria", 15], ["ue", "Operação Aspides, no mar Vermelho", 4]] },
  { nome: "Somália", lon: 45.3, lat: 2.6, m: [["ue", "Missão de formação da União Europeia", 4]] },
  { nome: "Kosovo", lon: 20.9, lat: 42.6, m: [["nato", "KFOR", 2]] },
  { nome: "Jordânia", lon: 36.4, lat: 31.2, m: [["outras", "Operação Gallant Phoenix", 2]] },
  { nome: "Colômbia", lon: -74, lat: 4.6, m: [["onu", "Missão de verificação das Nações Unidas", 2]] },
  { nome: "Bélgica", lon: 4.4, lat: 50.7, m: [["nato", "Redes de missão, no quartel-general de Mons", 1]] },
  { nome: "Iraque", lon: 44.2, lat: 33.3, m: [["nato", "Missão da NATO no Iraque", 1]] },
  { nome: "Golfo da Guiné", lon: 1.5, lat: 4.4, m: [["ue", "Iniciativa de segurança da União Europeia", 1]] },
];

/** Lei de Programação Militar de 2023 a 2034, em milhares de euros. */
export const LPM: { quem: string; total: number; cor: string; partes: [string, number][] }[] = [
  { quem: "Marinha", total: 1781367, cor: "mar", partes: [["Oceânica de superfície", 706201], ["Patrulha e fiscalização", 551567], ["Submarina", 311699], ["Comando e controlo naval", 62405], ["Reservas de guerra", 60173], ["Projeção de força", 48763], ["Oceanográfica e hidrográfica", 22800], ["Apoio à Autoridade Marítima Nacional", 9576], ["Guerra de minas", 8183]] },
  { quem: "Força Aérea", total: 1236944, cor: "ar", partes: [["Transporte aéreo", 311840], ["Busca e salvamento", 303069], ["Vigilância, reconhecimento e patrulha", 172750], ["Luta aérea", 158550], ["Projeção e proteção da força", 76620], ["Vigilância do espaço aéreo", 68700], ["Reservas de guerra", 62750], ["Comando e controlo aéreo", 58665], ["Instrução de pilotagem", 24000]] },
  { quem: "Exército", total: 1236191, cor: "terra", partes: [["Forças médias", 405296], ["Sustentação logística", 156660], ["Proteção da força", 150223], ["Comando e controlo terrestre", 119018], ["Apoio militar de emergência", 113889], ["Forças ligeiras", 98086], ["Reservas de guerra", 90277], ["Informações e reconhecimento", 41952], ["Forças pesadas", 26934], ["Defesa dos arquipélagos", 21452], ["Operações especiais", 7534], ["Transporte terrestre", 4870]] },
  { quem: "Serviços centrais", total: 1026879, cor: "centro", partes: [["Capacidades conjuntas", 1026879]] },
  { quem: "Estado-Maior-General", total: 288619, cor: "emgfa", partes: [["Comando e controlo", 235016], ["Ciberdefesa", 43469], ["Segurança e contrainformação", 5168], ["Apoio sanitário", 4043], ["Informações militares", 923]] },
];
export const LPM_TOTAL = 5570000;

/** Grandes equipamentos militares que saíram de Portugal e que entraram, ano a ano, declarados às Nações Unidas (categorias I a VII). Os anos sem nada também contam. */
export const TROCAS: { ano: number; sai: [pais: string, quantos: number, oque: string][]; entra: [pais: string, quantos: number, oque: string][] }[] = [
  { ano: 2025, sai: [["UA", 15, "viaturas blindadas M113"], ["UA", 4, "obuses M114 A1, de 155 mm"]], entra: [["BR", 1, "avião KC-390"], ["GB", 4, "helicópteros Lynx Mk95"], ["US", 2, "helicópteros UH-60"]] },
  { ano: 2024, sai: [["UA", 14, "viaturas blindadas M113"], ["UA", 9, "obuses M101 A1, de 105 mm"], ["UA", 8, "helicópteros SA 330 Puma"]], entra: [["BR", 1, "avião KC-390"], ["DE", 3, "aviões P-3C Orion"], ["GB", 1, "helicóptero Lynx Mk95"], ["US", 1, "helicóptero UH-60"]] },
  { ano: 2023, sai: [["UA", 3, "carros de combate Leopard 2 A6"], ["UA", 17, "viaturas blindadas M113"], ["UA", 2, "outras viaturas blindadas"]], entra: [] },
  { ano: 2022, sai: [["UA", 18, "viaturas blindadas M113"], ["US", 5, "aviões Alpha Jet"]], entra: [] },
  { ano: 2021, sai: [["TJ", 14, "viaturas Jeep J8"]], entra: [] },
  { ano: 2020, sai: [], entra: [["IT", 1, "helicóptero Koala"], ["FR", 44, "mísseis Milan 2T"]] },
  { ano: 2019, sai: [], entra: [["ES", 25, "viaturas VAMTAC ST5"]] },
  { ano: 2018, sai: [["GT", 32, "viaturas Jeep J8"], ["PA", 15, "viaturas Jeep J8"]], entra: [] },
  { ano: 2017, sai: [["GT", 32, "viaturas Jeep J8"], ["TJ", 10, "viaturas Jeep J8"], ["RO", 3, "aviões F-16"]], entra: [["US", 9, "viaturas ligeiras MV850 e MRZR2"]] },
  { ano: 2016, sai: [["GT", 41, "viaturas Jeep J8"], ["HN", 3, "viaturas Jeep J8"], ["TN", 48, "viaturas blindadas, sem modelo indicado"], ["RO", 9, "aviões F-16"]], entra: [] },
  { ano: 2015, sai: [["GT", 42, "viaturas Jeep J8"], ["TJ", 3, "viaturas Jeep J8"]], entra: [["ES", 18, "viaturas blindadas Pandur II 8x8"]] },
  { ano: 2014, sai: [], entra: [["AF", 6, "viaturas blindadas"], ["ES", 4, "viaturas blindadas"]] },
  { ano: 2013, sai: [["PE", 36, "viaturas ligeiras de patrulha"], ["HN", 11, "viaturas ligeiras de patrulha"], ["PA", 10, "viaturas ligeiras de patrulha"], ["GT", 5, "viaturas ligeiras de patrulha"], ["BZ", 3, "viaturas ligeiras de patrulha"], ["PL", 1, "carro de combate, para um museu"]], entra: [] },
  { ano: 2012, sai: [["GT", 5, "viaturas ligeiras de patrulha"]], entra: [] },
  { ano: 2011, sai: [], entra: [["IT", 14, "torpedos Black Shark"]] },
  { ano: 2010, sai: [], entra: [["DE", 2, "submarinos"], ["NL", 1, "fragata"]] },
  { ano: 2009, sai: [], entra: [["NL", 10, "carros de combate Leopard 2"], ["NL", 1, "fragata"], ["NL", 20, "mísseis Harpoon e Sea Sparrow"]] },
  { ano: 2008, sai: [["UY", 2, "fragatas da classe João Belo"]], entra: [["NL", 8, "viaturas HMMWV e Leopard 2"], ["US", 17, "viaturas HMMWV"]] },
  { ano: 2007, sai: [], entra: [["AT", 8, "viaturas blindadas Pandur II 8x8"]] },
  { ano: 2006, sai: [["ES", 20, "viaturas VAMTAC, devolvidas"]], entra: [["NL", 5, "aviões P-3C Orion"]] },
];

/** O que Portugal declarou ter a 1 de janeiro de cada ano, ao abrigo do tratado das forças convencionais na Europa. */
export const CFE = { anos: [2010, 2011, 2012, 2013, 2014, 2015], series: [["Carros de combate", [216, 224, 224, 220, 220, 220]], ["Outras viaturas blindadas de combate", [424, 424, 411, 425, 398, 400]], ["Artilharia", [381, 165, 381, 377, 377, 375]], ["Aviões de combate", [120, 89, 89, 84, 84, 84]]] as [string, number[]][] };

/** Compras anunciadas ou em construção. */
export const COMPRAS: { oque: string; quanto?: string; texto: string; fonte: string; url: string }[] = [
  { oque: "Três fragatas", texto: "Acordo entre os Estados português e italiano, assinado a 20 de julho de 2026, com a manutenção incluída. É pago com empréstimos europeus do programa SAFE.", fonte: "Ministério da Defesa", url: "https://www.defesa.gov.pt/pt/comunicacao/comunicados/Lists/PDEFINTER_DocumentoList/20260720_MDN_AcordoSAFE.pdf" },
  { oque: "Navio D. João II", quanto: "132 milhões de euros", texto: "Plataforma com 107,6 metros para operar drones no ar, no mar e debaixo de água. Está em construção na Roménia e a entrada ao serviço está prevista para o primeiro semestre de 2027.", fonte: "Ministério da Defesa", url: "https://www.defesa.gov.pt/pt/comunicacao/noticias/Paginas/Flutuacao_NRP_DJoaoII_testada_Romenia-.aspx" },
  { oque: "Seis patrulhas oceânicos", texto: "Terceira série de navios deste tipo, em construção em Viana do Castelo.", fonte: "Revista da Armada, dezembro de 2024", url: "https://www.marinha.pt/conteudos_externos/Revista_Armada/PDF/2024/RA_601.pdf" },
  { oque: "Modernização da frota Pandur", quanto: "283,4 milhões de euros", texto: "Abrange até 65 viaturas blindadas do Exército.", fonte: "Conselho de Ministros, 19 de novembro de 2026", url: "https://portugal.gov.pt/gc25/governo/comunicados-do-conselho-de-ministros/comunicado-do-conselho-de-ministros-de-19-de-novembro-de-2026" },
  { oque: "Programa SAFE", quanto: "mais de 5,8 mil milhões de euros", texto: "Empréstimos da União Europeia para fragatas, artilharia, satélites, veículos de combate, munições, defesa antiaérea e drones.", fonte: "Conselho de Ministros, 6 de agosto de 2026", url: "https://portugal.gov.pt/pt/gc25/governo/comunicados-do-conselho-de-ministros/comunicado-do-conselho-de-ministros-de-6-de-agosto-de-2026" },
];
