/** Quem dirigiu uma organização: nome, país (ISO), nome do país e de que ano a que ano. */
export interface Dirigente { nome: string; pais: string; terra: string; de: number; ate: number | null }
/** Uma sede com maquete (public/maquetes). */
export interface Sede { id: string; nome: string; vista: { az: number; el: number; sol: number; perto: number }; recorte: [number, number] }
/** Fotografias cedidas pela própria NATO, que as deixa usar com crédito em conteúdo informativo (nato.int, «Use of NATO content»). As outras estão em lib/fotos.ts. */
export const FOTO_NATO: Record<string, { src: string; credito: string }> = { "Mark Rutte": { src: "/fotos/pessoas/mark-rutte.webp", credito: "Fotografia: NATO" } };
