/** Os hinos dos 27 países da União Europeia: Portugal primeiro, os outros por ordem alfabética. As gravações estão em public/hinos. */
export interface Hino { pais: string; titulo: string; /** O título em português, ou o que há a dizer dele. */ traducao: string; autores: string }
export const HINOS: Hino[] = [
  { pais: "PT", titulo: "A Portuguesa", traducao: "", autores: "Música de Alfredo Keil, letra de Henrique Lopes de Mendonça" },
  { pais: "DE", titulo: "Das Lied der Deutschen", traducao: "A Canção dos Alemães, terceira estrofe", autores: "Música de Joseph Haydn, letra de August Heinrich Hoffmann von Fallersleben" },
  { pais: "AT", titulo: "Land der Berge, Land am Strome", traducao: "Terra das montanhas, terra junto ao rio", autores: "Música atribuída a Mozart e a Johann Holzer, letra de Paula von Preradović" },
  { pais: "BE", titulo: "La Brabançonne", traducao: "A Brabançona", autores: "Música de François Van Campenhout, letra de Charles Rogier" },
  { pais: "BG", titulo: "Mila Rodino", traducao: "Querida pátria", autores: "Música e letra de Tsvetan Radoslavov" },
  { pais: "CZ", titulo: "Kde domov můj", traducao: "Onde é a minha pátria", autores: "Música de František Škroup, letra de Josef Kajetán Tyl" },
  { pais: "CY", titulo: "Hino à Liberdade", traducao: "O mesmo hino da Grécia", autores: "Música de Nikolaos Mantzaros, letra de Dionysios Solomos" },
  { pais: "HR", titulo: "Lijepa naša domovino", traducao: "A nossa bela pátria", autores: "Música de Josip Runjanin, letra de Antun Mihanović" },
  { pais: "DK", titulo: "Der er et yndigt land", traducao: "Há um país encantador", autores: "Música de Hans Ernst Krøyer, letra de Adam Oehlenschläger" },
  { pais: "SK", titulo: "Nad Tatrou sa blýska", traducao: "Relampeja sobre os Tatras", autores: "Música popular, letra de Janko Matúška" },
  { pais: "SI", titulo: "Zdravljica", traducao: "Um brinde", autores: "Música de Stanko Premrl, letra de France Prešeren" },
  { pais: "ES", titulo: "Marcha Real", traducao: "Não tem letra oficial", autores: "Música de autor desconhecido, do século XVIII" },
  { pais: "EE", titulo: "Mu isamaa, mu õnn ja rõõm", traducao: "Minha pátria, minha felicidade e alegria", autores: "Música de Fredrik Pacius, a mesma do hino da Finlândia, letra de Johann Voldemar Jannsen" },
  { pais: "FI", titulo: "Maamme", traducao: "O nosso país", autores: "Música de Fredrik Pacius, letra de Johan Ludvig Runeberg" },
  { pais: "FR", titulo: "La Marseillaise", traducao: "A Marselhesa", autores: "Música e letra de Claude Joseph Rouget de Lisle" },
  { pais: "GR", titulo: "Hino à Liberdade", traducao: "Usado também por Chipre", autores: "Música de Nikolaos Mantzaros, letra de Dionysios Solomos" },
  { pais: "HU", titulo: "Himnusz", traducao: "Hino", autores: "Música de Ferenc Erkel, letra de Ferenc Kölcsey" },
  { pais: "IE", titulo: "Amhrán na bhFiann", traducao: "A Canção do Soldado", autores: "Música de Patrick Heeney e Peadar Kearney, letra de Peadar Kearney" },
  { pais: "IT", titulo: "Il Canto degli Italiani", traducao: "O Canto dos Italianos", autores: "Música de Michele Novaro, letra de Goffredo Mameli" },
  { pais: "LV", titulo: "Dievs, svētī Latviju!", traducao: "Deus abençoe a Letónia!", autores: "Música e letra de Kārlis Baumanis" },
  { pais: "LT", titulo: "Tautiška giesmė", traducao: "Canto Nacional", autores: "Música e letra de Vincas Kudirka" },
  { pais: "LU", titulo: "Ons Heemecht", traducao: "A nossa pátria", autores: "Música de Jean‑Antoine Zinnen, letra de Michel Lentz" },
  { pais: "MT", titulo: "L‑Innu Malti", traducao: "O Hino Maltês", autores: "Música de Robert Samut, letra de Dun Karm Psaila" },
  { pais: "NL", titulo: "Wilhelmus", traducao: "Guilherme", autores: "Música e letra de autores incertos, do século XVI" },
  { pais: "PL", titulo: "Mazurek Dąbrowskiego", traducao: "A Mazurca de Dąbrowski", autores: "Música popular, letra de Józef Wybicki" },
  { pais: "RO", titulo: "Deșteaptă‑te, române!", traducao: "Desperta, romeno!", autores: "Música atribuída a Anton Pann, letra de Andrei Mureșanu" },
  { pais: "SE", titulo: "Du gamla, du fria", traducao: "Tu, antiga, tu, livre", autores: "Música popular, letra de Richard Dybeck" },
];
/** O ficheiro do som: Chipre tem o hino da Grécia. */
export const ficheiroHino = (pais: string) => `/hinos/${(pais === "CY" ? "gr" : pais).toLowerCase()}.m4a`;
export const somHino = (pais: string) => (pais === "CY" ? "GR" : pais);
