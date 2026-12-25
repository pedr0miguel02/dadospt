/** A ONU: quem a dirige, a sede, e os nomes em português do que vem dos dados abertos (data/organizacoes/onu.json, pipeline/pipeline/organizacoes.py). */
import type { Dirigente, Sede } from "./organizacoesTipos";

export const SEDE_ONU: Sede = { id: "novaiorque", nome: "Sede da ONU, em Nova Iorque", vista: { az: 40, el: 18, sol: 90, perto: 0.73 }, recorte: [760, 513] };

/** un.org, «Former Secretaries-General». A partir de janeiro de 2027 há uma interina, até a Assembleia Geral nomear o sucessor de Guterres. */
const ANTES: Dirigente[] = [
  { nome: "Trygve Lie", pais: "NO", terra: "Noruega", de: 1946, ate: 1952 }, { nome: "Dag Hammarskjöld", pais: "SE", terra: "Suécia", de: 1953, ate: 1961 }, { nome: "U Thant", pais: "MM", terra: "Birmânia, hoje Mianmar", de: 1961, ate: 1971 },
  { nome: "Kurt Waldheim", pais: "AT", terra: "Áustria", de: 1972, ate: 1981 }, { nome: "Javier Pérez de Cuéllar", pais: "PE", terra: "Peru", de: 1982, ate: 1991 }, { nome: "Boutros Boutros‑Ghali", pais: "EG", terra: "Egito", de: 1992, ate: 1996 },
  { nome: "Kofi Annan", pais: "GH", terra: "Gana", de: 1997, ate: 2006 }, { nome: "Ban Ki‑moon", pais: "KR", terra: "Coreia do Sul", de: 2007, ate: 2016 },
];
export const MUDANCA = "2027-01-01";
/** `hoje` no formato AAAA-MM-DD. */
export const secretariosOnu = (hoje: string): Dirigente[] => [...ANTES, { nome: "António Guterres", pais: "PT", terra: "Portugal", de: 2017, ate: hoje < MUDANCA ? null : 2026 }, ...(hoje < MUDANCA ? [] : [{ nome: "Catherine Pollard", pais: "GY", terra: "Guiana", de: 2027, ate: null }])];

/** Em que país foi cada missão de paz com portugueses. As que não estão aqui juntam-se em «Outras». */
export const GRUPOS_PAZ: { nome: string; em: string; cor: string; missoes: string[] }[] = [
  { nome: "Angola", em: "em Angola", cor: "#f2593d", missoes: ["UNAVEM II", "UNAVEM", "MONUA", "UNOA"] }, { nome: "Moçambique", em: "em Moçambique", cor: "#ff9d86", missoes: ["ONUMOZ"] }, { nome: "Ex‑Jugoslávia", em: "na ex‑Jugoslávia", cor: "#0b2257", missoes: ["UNPROFOR", "UNCRO", "UNPREDEP", "UNTAES", "IPTF", "UNPF", "UNMOP", "UNMIBH", "UNMIK"] },
  { nome: "Timor‑Leste", em: "em Timor‑Leste", cor: "#1764f2", missoes: ["UNTAET", "UNMISET", "UNOTIL", "UNMIT"] }, { nome: "Líbano", em: "no Líbano", cor: "#0e9384", missoes: ["UNIFIL"] }, { nome: "Mali", em: "no Mali", cor: "#8db6fa", missoes: ["MINUSMA"] }, { nome: "República Centro‑Africana", em: "na República Centro‑Africana", cor: "#ffc72e", missoes: ["MINUSCA", "MINURCA"] },
];
export const OUTRAS_PAZ = { nome: "Outras missões", em: "noutras missões", cor: "#8a97b3" };
