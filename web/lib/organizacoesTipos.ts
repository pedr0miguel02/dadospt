/** Quem dirigiu uma organização: nome, país (ISO), nome do país e de que ano a que ano. */
export interface Dirigente { nome: string; pais: string; terra: string; de: number; ate: number | null }
/** Uma sede com maquete (public/maquetes). */
export interface Sede { id: string; nome: string; vista: { az: number; el: number; sol: number; perto: number }; recorte: [number, number] }
