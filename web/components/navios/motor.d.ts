import type { Frota } from "./frota";

export type Vista = "lisboa" | "madeira" | "continente" | "acores";
export interface Vivo { ver(v: Vista): void; eleger(id: string | null, ir?: boolean): void; aproximar(z: number): void; rasto(c: [number, number][] | null): void; largar(sim: boolean): void; fechar(): void }
/** Põe o mapa das embarcações em direto dentro de `caixa`. */
export function abrirVivo(caixa: HTMLElement, frota: Frota, diz: { eleito(id: string | null): void; vista(v: Vista | null): void; vazio(sim: boolean): void }): Promise<Vivo>;

export type Zona = "tudo" | "continente" | "acores" | "madeira";
export interface Rotas { tipo(k: string): Promise<void>; ver(z: Zona): void; aproximar(z: number): void; fechar(): void }
/** Põe o mapa das rotas (EMSA) dentro de `caixa`. */
export function abrirRotas(caixa: HTMLElement, o: { ano: number; teto: number; caixa: number[]; tipo: string; picos: { n: string; tipo: string; lon: number; lat: number; texto: string }[]; zona(z: Zona | null): void }): Promise<Rotas>;
