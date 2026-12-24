/** As perguntas do «Acha que sabe?», como o servidor as escreve (lib/acha.ts) e o jogo as lê. */
import type { FormaH, FundoH } from "./historias";

interface Base { id: string; pergunta: string; ajuda?: string; href: string; fonte: string; contexto: string }
/** Deslizar a régua até ao número. */
export interface PRegua extends Base { tipo: "regua"; sufixo: string; casas: number; min: number; max: number; passo: number; valor: number }
/** Pintar quantos, em cada 100. */
export interface PGente extends Base { tipo: "gente"; valor: number; casas: number; forma: FormaH }
/** Desenhar o resto da linha. */
export interface PLinha extends Base { tipo: "linha"; sufixo: string; casas: number; pontos: [number, number][]; corte: number; max: number }
/** Deslizar a régua dos anos. */
export interface PAno extends Base { tipo: "ano"; min: number; max: number; valor: number }
/** Reconhecer uma linha entre quatro. */
export interface PLinhas extends Base { tipo: "linhas"; nome: string; pontos: [number, number][] }
/** Pôr por ordem: Portugal e mais quatro países, tirados à sorte. */
export interface POrdem extends Base { tipo: "ordem"; sufixo: string; casas: number; itens: [string, number][]; topo: string; fundo: string }
/** Cinco duelos entre lugares, tirados à sorte. */
export interface PDuelo extends Base { tipo: "duelo"; sufixo: string; casas: number; itens: [string, number][]; menos?: boolean }
/** Dar o tamanho certo a um círculo, ao lado de outro. */
export interface PTamanho extends Base { tipo: "tamanho"; sufixo: string; casas: number; ref: [string, number]; alvo: [string, number] }
/** Tocar no concelho. */
export interface PMapa extends Base { tipo: "mapa"; sufixo: string; casas: number; ordem: string[]; valores: number[] }
export type Pergunta = PRegua | PGente | PLinha | PAno | PLinhas | POrdem | PDuelo | PTamanho | PMapa;
export type TipoPergunta = Pergunta["tipo"];
export const FUNDO: Record<TipoPergunta, FundoH> = { regua: "marinho", gente: "azul", linha: "ceu", ano: "coral", linhas: "marinho", ordem: "amarelo", duelo: "coral", tamanho: "verde", mapa: "ceu" };
