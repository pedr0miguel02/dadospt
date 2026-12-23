/**
 * Pedidos à API do INE pelo próprio site, com cópia na CDN da Vercel.
 *
 * O site pede /fonte/ine/metadados e /fonte/ine/valores (vercel.json reencaminha para aqui, com
 * tipo=metadados|valores). A função pede ao INE (pindicaMeta.jsp / pindica.jsp), devolve a resposta
 * sem os cookies do INE e diz à CDN para a guardar: durante 10 minutos serve-a sem perguntar ao INE;
 * até uma hora continua a servi-la de imediato enquanto pede uma nova ao INE em segundo plano
 * (stale-while-revalidate); depois disso o pedido seguinte vai ao INE. Assim as páginas abrem logo e
 * um valor publicado pelo INE aparece no site no máximo uma hora depois (em geral em minutos).
 * Quando o INE demora, a página mostra a cópia guardada do site até chegar a resposta.
 *
 * Só passam os parâmetros da API do INE (código do indicador, língua, op e dimensões), para isto não
 * servir de passagem para outros endereços. Cada visitante tem um limite de pedidos por minuto e a fila
 * à espera do INE tem um tamanho máximo: um robô a inventar combinações não esgota os limites gratuitos
 * da Vercel nem leva o INE a bloquear o site. Acima do limite, a página mostra a cópia guardada.
 */

export const config = { maxDuration: 30 };

const DESTINOS = {
  metadados: "https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp",
  valores: "https://www.ine.pt/ine/json_indicador/pindica.jsp",
};

const PARAMETRO = /^(varcd|lang|op|Dim\d{1,2})$/;
const VALOR = /^[A-Za-z0-9,._\- ]{1,4000}$/;
/** Os únicos valores que o site pede nestes dois parâmetros. */
const FIXOS = { lang: /^PT$/, op: /^[12]$/ };
/** Avarias passageiras do INE: não se guardam (o próximo pedido tenta de novo). */
const AVARIA = /jdbc|conexao|connection|timeout/i;
/** Tempo total para responder (o browser desiste aos 20 s e mostra a cópia guardada). */
const TEMPO_LIMITE_MS = 18_000;
/** Cada tentativa: quando o INE não aceita a ligação, a falha só chega ao fim de ~10 s. */
const TEMPO_POR_TENTATIVA_MS = 12_000;

/** 10 minutos frescos; até uma hora servido de imediato enquanto se renova em segundo plano. */
const GUARDAR = "public, s-maxage=600, stale-while-revalidate=3000";

/** No máximo quatro pedidos ao INE ao mesmo tempo em cada instância da função (o INE responde 429 a rajadas). */
const MAX_SIMULTANEOS = 4;
/** Pedidos à espera de vez; acima disto responde-se logo «ocupado», sem deixar a fila crescer. */
const MAX_FILA = 40;
let ativos = 0;
/** @type {(() => void)[]} */
const fila = [];
/**
 * @template T
 * @param {() => Promise<T>} f
 * @returns {Promise<T>}
 */
async function naVez(f) {
  if (ativos >= MAX_SIMULTANEOS) await new Promise((ok) => fila.push(() => ok(undefined)));
  ativos++;
  try {
    return await f();
  } finally {
    ativos--;
    fila.shift()?.();
  }
}

/** Pedidos por visitante e por minuto que chegam aqui (os que a CDN já tem guardados não contam). */
const MAX_POR_MINUTO = 120;
/** @type {Map<string, number>} */
let contagem = new Map();
let minuto = 0;
/** @param {string | null} visitante O endereço IP que a Vercel indica; só fica em memória durante esse minuto. */
export function aMais(visitante, agora = Date.now()) {
  const m = Math.floor(agora / 60_000);
  if (m !== minuto) { minuto = m; contagem = new Map(); }
  if (!visitante) return false;
  const n = (contagem.get(visitante) ?? 0) + 1;
  contagem.set(visitante, n);
  return n > MAX_POR_MINUTO;
}

/**
 * @param {string} corpo
 * @param {number} estado
 * @param {string | null} cdn
 */
function resposta(corpo, estado, cdn) {
  /** @type {Record<string, string>} */
  const cabecalhos = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cdn ? "public, max-age=60" : "no-store",
    "X-Robots-Tag": "noindex",
  };
  if (cdn) cabecalhos["CDN-Cache-Control"] = cdn;
  return new Response(corpo, { status: estado, headers: cabecalhos });
}

/** @param {Request} request */
export async function GET(request) {
  const url = new URL(request.url);
  const tipo = url.searchParams.get("tipo");
  if (tipo !== "metadados" && tipo !== "valores") return resposta('{"erro":"tipo inválido"}', 400, null);

  const params = new URLSearchParams();
  for (const [k, v] of url.searchParams) {
    if (k === "tipo") continue;
    const fixo = k === "lang" || k === "op" ? FIXOS[k] : null;
    if (!PARAMETRO.test(k) || !VALOR.test(v) || params.has(k) || (fixo && !fixo.test(v))) return resposta('{"erro":"parâmetro inválido"}', 400, null);
    params.set(k, v);
  }
  if (!/^\d{7}$/.test(params.get("varcd") ?? "")) return resposta('{"erro":"código do indicador inválido"}', 400, null);
  if (aMais(request.headers.get("x-real-ip"))) return resposta('{"erro":"pedidos a mais"}', 429, null);
  if (fila.length >= MAX_FILA) return resposta('{"erro":"ocupado"}', 503, null);

  // O INE às vezes responde 502/503 ou com uma avaria passageira e, logo a seguir, responde bem:
  // tenta-se até três vezes, dentro do tempo limite.
  const inicio = Date.now();
  const destino = `${DESTINOS[tipo]}?${params.toString()}`;
  /** @type {{ estado: number, texto: string } | null} */
  let ultima = null;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (tentativa > 0) await new Promise((r) => setTimeout(r, 400 * tentativa));
    const resta = TEMPO_LIMITE_MS - (Date.now() - inicio);
    if (resta < 2_000) break;
    try {
      const { r, texto } = await naVez(async () => {
        // O tempo à espera da vez também conta
        const agora = TEMPO_LIMITE_MS - (Date.now() - inicio);
        if (agora < 2_000) throw new Error("sem tempo");
        const r = await fetch(destino, {
          headers: { Accept: "application/json", "User-Agent": "Lusometro (lusometropt@outlook.pt)" },
          signal: AbortSignal.timeout(Math.min(agora, TEMPO_POR_TENTATIVA_MS)),
        });
        return { r, texto: await r.text() };
      });
      ultima = { estado: r.status, texto };
      const passageira = !r.ok || !texto.trim() || (texto.includes('"Falso"') && AVARIA.test(texto));
      if (!passageira) break;
      console.error(`INE ${r.status} em ${tipo} ${params.get("varcd")} (tentativa ${tentativa + 1})`);
      // Pedidos a mais (429): uma só nova tentativa, depois da espera que o INE pedir (até 2 s) ou de 1,5 s
      if (r.status === 429) {
        if (tentativa > 0) break;
        const pedida = Number(r.headers.get("retry-after"));
        if (pedida > 2) break;
        await new Promise((ok) => setTimeout(ok, pedida > 0 ? pedida * 1000 : 1500));
      }
    } catch (e) {
      console.error(`INE sem resposta em ${tipo} ${params.get("varcd")} (tentativa ${tentativa + 1}): ${e instanceof Error ? e.name : e}`);
      // Ligação recusada ou sem resposta: não se insiste (outra tentativa levaria mais 10 s)
      break;
    }
  }
  if (!ultima) return resposta('{"erro":"o INE não respondeu a tempo"}', 504, null);
  if (ultima.estado === 429) return resposta('{"erro":"o INE pediu para esperar"}', 503, null);
  if (ultima.estado < 200 || ultima.estado > 299) return resposta(JSON.stringify({ erro: `INE: HTTP ${ultima.estado}` }), 502, null);
  const texto = ultima.texto;
  if (!texto.trim()) return resposta('{"erro":"resposta vazia do INE"}', 502, null);

  // Recusas do INE (código inexistente, pedido grande demais) guardam-se como as outras respostas;
  // avarias passageiras não.
  const avaria = texto.includes('"Falso"') && AVARIA.test(texto);
  // Uma recusa do INE fica só um minuto na CDN: o INE às vezes recusa por engano quando está sobrecarregado
  const recusa = texto.includes('"Falso"');
  return resposta(texto, 200, avaria ? null : recusa ? "public, s-maxage=60" : GUARDAR);
}
