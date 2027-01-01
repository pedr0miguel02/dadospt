/**
 * Os ficheiros de dados mais pesados publicam-se comprimidos (.gz), com um quarto do tamanho: quem os comprime no fim da compilação
 * (scripts/depois-da-compilacao.mjs) e quem os pede no navegador (lib/pedirJson.ts) têm de estar de acordo sobre quais são.
 */
const QUAIS = /^\/dados\/(contratos\/((camara|alteracoes|provas|mais|e|m)-.+|recentes|camaras-anos|partidos|eleicoes|rede|sinais)\.json|eleicoes\/.+)$/;

/** @param {string} caminho endereço do ficheiro no site */
export const comprimido = (caminho) => QUAIS.test(caminho);
