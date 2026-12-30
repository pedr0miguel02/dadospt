export interface Rotas { aeroportos: Record<string, [string, string, string, number, number]>; rotas: Record<string, string> }
export function distancia(o: number, a: number, l: number, b: number): number;
export function rumoPara(o: number, a: number, l: number, b: number): number;
export function normalizar(voo: string): string | null;
export function combina(r: Rotas, de: string, para: string, a: { lon: number; lat: number; rumo: number | null; sobe: number | null }): boolean;
export function rotaDoVoo(r: Rotas, voo: string, a: { lon: number; lat: number; rumo: number | null; sobe: number | null }): [string, string] | null;
