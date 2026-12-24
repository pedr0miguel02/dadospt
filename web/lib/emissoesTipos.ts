export interface Instalacao { id: number; n: string; t: string; s: string; v: (number | null)[]; l?: string; lat?: number; lon?: number }
export interface DadosEmissoes { anos: number[]; setores: Record<string, string>; instalacoes: Instalacao[]; fonte: string; pagina: string; url: string; atualizado: string }
