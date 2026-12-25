/** Os tipos da página dos voos. Sem leitura de ficheiros: serve ao servidor e ao navegador. */
export interface Aeroporto { nome: string; pais: string; lat: number; lon: number; iata: string }
/** Uma rota de um aeroporto português: passageiros por ano, nos dois sentidos, e voos no último ano. */
export interface Rota { de: string; para: string; v: number[]; voos: number }
export interface PaisVoos { iso: string; nome: string; v: number[]; meses: number[] | null }
/** Uma ligação entre um aeroporto português e uma cidade, em 2019 e no último ano. */
export interface Mudanca { de: string; para: string; pais: string; antes: number; agora: number }
/** «Londres, Heathrow» → «Londres»: a cidade, sem o nome do aeroporto. */
export const cidade = (n: string) => n.split(",")[0];
/** O nome para o painel, em maiúsculas: quando a cidade tem vários aeroportos, leva o código («LONDRES LHR»). */
export const noPainel = (a: Aeroporto) => (a.nome.includes(",") ? `${cidade(a.nome)} ${a.iata}` : a.nome).toLocaleUpperCase("pt-PT");
export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
