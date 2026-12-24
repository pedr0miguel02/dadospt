/** O artigo dos nomes de concelhos portugueses, para as frases: «na Guarda», «no Funchal», «nas Caldas da Rainha», «em Lisboa». */
const O = new Set(["Alandroal", "Barreiro", "Bombarral", "Cadaval", "Cartaxo", "Corvo", "Crato", "Entroncamento", "Fundão", "Funchal", "Gavião", "Marco de Canaveses", "Montijo", "Nordeste", "Peso da Régua", "Porto", "Porto Moniz", "Porto Santo", "Redondo", "Sabugal", "Sardoal", "Seixal"]);
const A = new Set(["Amadora", "Azambuja", "Batalha", "Calheta", "Calheta de São Jorge", "Chamusca", "Covilhã", "Figueira da Foz", "Golegã", "Guarda", "Horta", "Lourinhã", "Lousã", "Madalena", "Maia", "Marinha Grande", "Mealhada", "Mêda", "Moita", "Murtosa", "Nazaré", "Ponta do Sol", "Povoação", "Póvoa de Lanhoso", "Póvoa de Varzim", "Praia da Vitória", "Ribeira Brava", "Ribeira Grande", "Sertã", "Trofa", "Vidigueira"]);
const AS = new Set(["Caldas da Rainha", "Lajes das Flores", "Lajes do Pico", "Velas"]);

const artigo = (nome: string) => (O.has(nome) ? "o" : A.has(nome) ? "a" : AS.has(nome) ? "as" : "");
/** «na Guarda», «no Porto», «em Lisboa». */
export const emLugar = (nome: string) => `${prepEm(nome)} ${nome}`;
export const prepEm = (nome: string) => (artigo(nome) ? `n${artigo(nome)}` : "em");
/** «da Guarda», «do Porto», «de Lisboa». */
export const deLugar = (nome: string) => `${prepDe(nome)} ${nome}`;
export const prepDe = (nome: string) => (artigo(nome) ? `d${artigo(nome)}` : "de");
