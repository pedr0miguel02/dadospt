/**
 * Três palavras para levar na viagem, nas línguas oficiais de cada Estado-membro (as mais faladas primeiro):
 * olá, obrigado e o brinde. Nas línguas que não usam o alfabeto latino, vai também a leitura.
 */

export interface Expressoes { lingua: string; ola: string; obrigado: string; saude: string; leitura?: [string, string, string] }

const ALEMAO: Expressoes = { lingua: "Alemão", ola: "Hallo", obrigado: "Danke", saude: "Prost!" };
const FRANCES: Expressoes = { lingua: "Francês", ola: "Bonjour", obrigado: "Merci", saude: "Santé !" };
const NEERLANDES: Expressoes = { lingua: "Neerlandês", ola: "Hallo", obrigado: "Dank je", saude: "Proost!" };
const GREGO: Expressoes = { lingua: "Grego", ola: "Γεια σου", obrigado: "Ευχαριστώ", saude: "Γεια μας!", leitura: ["iá su", "efharistó", "iá mas"] };
const SUECO: Expressoes = { lingua: "Sueco", ola: "Hej", obrigado: "Tack", saude: "Skål!" };
const INGLES: Expressoes = { lingua: "Inglês", ola: "Hello", obrigado: "Thank you", saude: "Cheers!" };

/** Por código do Eurostat (a Grécia é EL). */
export const EXPRESSOES: Record<string, Expressoes[]> = {
  AT: [{ ...ALEMAO, ola: "Servus" }],
  BE: [NEERLANDES, FRANCES, ALEMAO],
  BG: [{ lingua: "Búlgaro", ola: "Здравей", obrigado: "Благодаря", saude: "Наздраве!", leitura: ["zdravéi", "blagodariá", "nazdráve"] }],
  CY: [GREGO, { lingua: "Turco", ola: "Merhaba", obrigado: "Teşekkürler", saude: "Şerefe!" }],
  CZ: [{ lingua: "Checo", ola: "Ahoj", obrigado: "Děkuji", saude: "Na zdraví!" }],
  DE: [ALEMAO],
  DK: [{ lingua: "Dinamarquês", ola: "Hej", obrigado: "Tak", saude: "Skål!" }],
  EE: [{ lingua: "Estónio", ola: "Tere", obrigado: "Aitäh", saude: "Terviseks!" }],
  EL: [GREGO],
  ES: [{ lingua: "Espanhol", ola: "Hola", obrigado: "Gracias", saude: "¡Salud!" }],
  FI: [{ lingua: "Finlandês", ola: "Hei", obrigado: "Kiitos", saude: "Kippis!" }, SUECO],
  FR: [FRANCES],
  HR: [{ lingua: "Croata", ola: "Bok", obrigado: "Hvala", saude: "Živjeli!" }],
  HU: [{ lingua: "Húngaro", ola: "Szia", obrigado: "Köszönöm", saude: "Egészségedre!" }],
  IE: [{ lingua: "Irlandês", ola: "Dia duit", obrigado: "Go raibh maith agat", saude: "Sláinte!" }, INGLES],
  IT: [{ lingua: "Italiano", ola: "Ciao", obrigado: "Grazie", saude: "Salute!" }],
  LT: [{ lingua: "Lituano", ola: "Labas", obrigado: "Ačiū", saude: "Į sveikatą!" }],
  LU: [{ lingua: "Luxemburguês", ola: "Moien", obrigado: "Merci", saude: "Prost!" }, FRANCES, ALEMAO],
  LV: [{ lingua: "Letão", ola: "Sveiki", obrigado: "Paldies", saude: "Priekā!" }],
  MT: [{ lingua: "Maltês", ola: "Bonġu", obrigado: "Grazzi", saude: "Saħħa!" }, INGLES],
  NL: [NEERLANDES],
  PL: [{ lingua: "Polaco", ola: "Cześć", obrigado: "Dziękuję", saude: "Na zdrowie!" }],
  RO: [{ lingua: "Romeno", ola: "Bună", obrigado: "Mulțumesc", saude: "Noroc!" }],
  SE: [SUECO],
  SI: [{ lingua: "Esloveno", ola: "Živijo", obrigado: "Hvala", saude: "Na zdravje!" }],
  SK: [{ lingua: "Eslovaco", ola: "Ahoj", obrigado: "Ďakujem", saude: "Na zdravie!" }],
};
