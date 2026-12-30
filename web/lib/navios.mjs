/**
 * Leitura das posições dos navios (Open Waters AIS) e das escalas publicadas pelos portos de Lisboa e da Madeira. Funções puras, usadas por
 * api/navios.mjs, api/portos.mjs e api/navio.mjs e pelos testes.
 */
const n = (/** @type {unknown} */ v) => (typeof v === "number" && Number.isFinite(v) ? v : null), inteiro = (/** @type {unknown} */ v) => { const x = n(v); return x === null ? null : Math.round(x); };
const limpo = (/** @type {unknown} */ v, /** @type {number} */ max) => String(v ?? "").replace(/[\u0000-\u001f<>@]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Um número IMO tem sete algarismos e o último confirma os outros. Os portos dão números próprios às embarcações que não o têm. @param {unknown} v */
export function imoValido(v) {
  const s = String(v ?? "").trim();
  return /^\d{7}$/.test(s) && [...s.slice(0, 6)].reduce((t, d, i) => t + Number(d) * (7 - i), 0) % 10 === Number(s[6]) ? s : null;
}

/** Continente, Madeira e Açores: sul, oeste, norte, este. Um pedido sem chave aceita até cem graus quadrados. @type {[number, number, number, number][]} */
export const CAIXAS = [[36.3, -10.7, 42.2, -7.2], [31.9, -18.2, 33.6, -15.8], [36.5, -31.8, 40.1, -24.5]];
/** Fica de fora quem está do lado espanhol da foz do Minho e da foz do Guadiana. @param {number} lon @param {number} lat */
export const noMarPortugues = (lon, lat) => CAIXAS.some(([s, o, m, e]) => lat >= s && lat <= m && lon >= o && lon <= e) && !(lon > -11 && (lat > 41.866 || (lon > -7.405 && lat < 37.6)));

/** Só contam as posições dos recetores de voluntários: as outras fontes que a rede reúne não autorizam a publicação. @param {unknown} fonte */
export const deVoluntario = (fonte) => /^(station|udp|mmsi|peer):/.test(String(fonte ?? ""));
/** Uma posição com mais de meia hora já não diz onde está um navio a navegar; parado, espera-se até uma hora. */
const IDADE = { navega: 1_200, parado: 3_600 };

/**
 * Uma linha por embarcação: [MMSI, nome, IMO, tipo (código AIS), comprimento, boca, bandeira, longitude e latitude em centésimos de milésimo de grau,
 * nós, rumo, proa, estado de navegação, destino, hora prevista, calado, idade em segundos].
 * @param {any} resposta @param {number} agora @param {Record<string, Record<string, string>>} portos
 */
export function lerNavios(resposta, agora, portos) {
  /** @type {any[][]} */
  const v = [];
  for (const f of resposta?.features ?? []) {
    const p = f?.properties ?? {}, lon = n(f?.geometry?.coordinates?.[0]), lat = n(f?.geometry?.coordinates?.[1]), t = Date.parse(p.position_at), mmsi = String(p.mmsi ?? "").padStart(9, "0");
    if (lon === null || lat === null || !Number.isFinite(t) || (p.kind ?? "vessel") !== "vessel" || !/^[2-7]\d{8}$/.test(mmsi) || !deVoluntario(p.source) || !noMarPortugues(lon, lat)) continue;
    const nos = n(p.sog) !== null && p.sog < 60 ? Math.round(p.sog * 10) / 10 : null, idade = Math.max(0, Math.round((agora - t) / 1000));
    if (idade > ((nos ?? 0) > 0.5 ? IDADE.navega : IDADE.parado)) continue;
    const medida = (/** @type {unknown} */ x, /** @type {number} */ max) => { const m = inteiro(x); return m && m > 1 && m <= max ? m : null; };
    v.push([mmsi, limpo(p.name, 24), imoValido(p.imo), inteiro(p.type), medida(p.length, 420), medida(p.beam, 70), /^[A-Z]{2}$/.test(p.flag ?? "") ? p.flag : null, Math.round(lon * 1e5), Math.round(lat * 1e5),
      nos, inteiro(p.cog), inteiro(p.heading), inteiro(p.nav_status), destinoDe(p.destination, portos), limpo(p.eta, 11) || null, n(p.draught) || null, idade]);
  }
  return v.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/**
 * O destino que a tripulação escreveu. Quando é um código de porto das Nações Unidas (UN/LOCODE), devolve [nome, país]; se não, o texto como está.
 * @param {unknown} v @param {Record<string, Record<string, string>>} portos @returns {[string, string] | string | null}
 */
export function destinoDe(v, portos) {
  const s = limpo(v, 24).toUpperCase(), partes = String(v ?? "").slice(0, 40).toUpperCase().split(/\s*(?:=?>+|\/|<>)\s*/), codigo = (/** @type {string} */ x) => { const m = /^([A-Z]{2})[ -]?([A-Z0-9]{3})$/.exec(x.trim()), p = m && portos[m[1]]?.[m[2]]?.replace(/, Madeira$/, ""); return m && p ? /** @type {[string, string]} */ ([portugues(p), m[1]]) : null; };
  if (!/[A-Z]/.test(s)) return null;
  // «PTLEI>PTLIS» ou «PT LEI => PT LIS»: conta o último
  return codigo(partes.filter(Boolean).at(-1) ?? "") ?? s;
}

/** Os recetores em Portugal que estão a trabalhar: o nome da localidade de cada um. @param {any} lista @returns {string[]} */
export function recetores(lista) {
  const s = new Set();
  for (const e of Array.isArray(lista) ? lista : []) {
    const m = /^(.+), Portugal$/.exec(String(e?.near ?? ""));
    if (m && deVoluntario(e.source ?? e.station) && (n(e.last_age_s) ?? Infinity) < 3600 && (n(e.vessels) ?? 0) > 0) s.add(limpo(m[1], 40));
  }
  return [...s].sort((a, b) => a.localeCompare(b, "pt"));
}

/** O nome português de portos que as fontes escrevem noutra língua ou sem acentos. @type {Record<string, string>} */
const EM_PORTUGUES = {
  Rotterdam: "Roterdão", Antwerpen: "Antuérpia", Antwerp: "Antuérpia", Amsterdam: "Amesterdão", Hamburg: "Hamburgo", London: "Londres", Rouen: "Ruão", Marseille: "Marselha", Genova: "Génova", Genoa: "Génova", Napoli: "Nápoles", Naples: "Nápoles", Venezia: "Veneza",
  Valencia: "Valência", Sevilla: "Sevilha", Cadiz: "Cádis", "La Coruna": "Corunha", "La Coruña": "Corunha", "A Coruna": "Corunha", "A Coruña": "Corunha", "El Ferrol": "Ferrol", Bilbao: "Bilbau", Malaga: "Málaga", Istanbul: "Istambul", "Tanger Med": "Tânger Med",
  Tanger: "Tânger", Tangier: "Tânger", Stockholm: "Estocolmo", Copenhagen: "Copenhaga", København: "Copenhaga", Constantza: "Constança", Constanta: "Constança", "New Orleans": "Nova Orleães", "New York": "Nova Iorque", Singapore: "Singapura", "Malta (Valetta)": "Valeta", Valletta: "Valeta",
  // Só há um porto com este nome na lista das Nações Unidas
  Santarem: "Santarém, Brasil", Praia: "Praia, Cabo Verde",
  "Cape Town": "Cidade do Cabo", Philadelphia: "Filadélfia", "Praia da Vitoria": "Praia da Vitória", "Angra do Heroismo": "Angra do Heroísmo", Dublin: "Dublim", Bordeaux: "Bordéus", Göteborg: "Gotemburgo", Gothenburg: "Gotemburgo", Piraeus: "Pireu",
};
/** @param {string} s */
const portugues = (s) => EM_PORTUGUES[s] ?? s;

/** Portos desconhecidos ou alto mar: não há porto para mostrar. @param {unknown} v */
const porto = (v) => { const s = limpo(v, 60); return !s || /^portos desconhecidos/i.test(s) ? null : portugues(s.replace(/, La$/, "").replace(/ \(Gran Canaria\)$/, "").replace(/^Porto Santo Island$/, "Porto Santo").replace(/ (De|Do|Da|Dos|Das|Del|La|Las|Los|El)(?= )/g, (t) => t.toLowerCase())); };
/** @param {unknown} v */
const hora = (v) => /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)/.exec(String(v ?? ""))?.slice(1).join("T") ?? null;

/** Os terminais do porto de Lisboa como a administração do porto os regista, por extenso. @type {[RegExp, string][]} */
const TERMINAIS = [
  [/ALCANTARA.*LISCONT/, "Terminal de Contentores de Alcântara"], [/CONTENT ST.*APOLONIA/, "Terminal de Contentores de Santa Apolónia"], [/APOLONIA.*PASSAGEIROS/, "Terminal de Cruzeiros de Lisboa"],
  [/MULTIPURPOSE/, "Terminal Multipurpose de Lisboa"], [/PO[ÇC]O DO BISPO/, "Cais do Poço do Bispo"], [/GR\.ALIM\.BEATO/, "Terminal de Granéis do Beato"], [/CAIS DO BEATO/, "Cais do Beato"], [/TRAFARIA/, "Terminal de Granéis da Trafaria"],
  [/SOVENA|PALEN[ÇC]A/, "Terminal de Palença, Almada"], [/BARREIRO/, "Terminal do Barreiro"], [/REPSOL|BANATICA/, "Terminal da Banática, Almada"], [/MAR DA PALHA/, "Fundeadouro do Mar da Palha"], [/QUADRO CENTRAL/, "Fundeadouro do Quadro Central"],
  [/ALFEITE/, "Base Naval do Alfeite"], [/ESTALEIRO NAVAL DA ROCHA/, "Estaleiro da Rocha"], [/CAIS DA ROCHA/, "Cais da Rocha"], [/ECLUSA/, "Cais da Rocha"], [/CAIS DO ORIENTE/, "Cais do Oriente"], [/DOCA DE ALCANTARA/, "Doca de Alcântara"],
  [/CARREIRAS DE REPARA/, "Carreiras de reparação naval"], [/SEIXAL/, "Estaleiro do Seixal"], [/EST\.ASSIST/, "Estação de assistência naval"], [/JURISDI/, "Área do porto"],
];
const PEQUENAS = new Set(["De", "Do", "Da", "Dos", "Das", "E"]);
const titulo = (/** @type {string} */ s) => s.toLowerCase().replace(/(^|[\s/.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).split(" ").map((p, i) => (i && PEQUENAS.has(p) ? p.toLowerCase() : p)).join(" ");
/** @param {unknown} v */
export const terminalDe = (v) => { const s = limpo(v, 80); return TERMINAIS.find(([r]) => r.test(s.toUpperCase()))?.[1] ?? titulo(s); };

/** O tipo de navio registado pelo porto, reduzido às famílias que a página desenha. @param {unknown} v */
export function familiaDe(v) {
  const s = limpo(v, 60).toLowerCase();
  if (/cruzeiro/.test(s)) return "cruzeiro";
  if (/contentor/.test(s)) return "contentores";
  if (/tanque|petroleiro|qu[ií]mico|g[aá]s/.test(s)) return "tanque";
  if (/granel/.test(s)) return "graneleiro";
  if (/ro-?ro|autom[oó]ve|ve[ií]culos/.test(s)) return "roro";
  if (/veleiro|vela|iate|recreio/.test(s)) return "vela";
  if (/guerra|patrulha|militar/.test(s)) return "militar";
  if (/empurrador|reboca/.test(s)) return "rebocador";
  if (/passag|ferry/.test(s)) return "passageiros";
  if (/pesca/.test(s)) return "pesca";
  if (/carga/.test(s)) return "carga";
  return "apoio";
}

/** «Porta-Contentores» → «Porta-contentores», «Navio Guerra» → «Navio de guerra». @param {unknown} v */
export function tipoLegivel(v) {
  const s = limpo(v, 60).replace(/ ?\(.*\)$/, "").toLowerCase().replace(/^ro-?ro$/, "ro-ro").replace(/^navio guerra$/, "navio de guerra").replace(/^passageiros.*$/, "navio de passageiros").replace(/^tanque(?: \/ )?/, (t) => (t === "tanque" ? "navio-tanque" : "navio-tanque, ")).replace(/ \/ /g, ", ");
  return s ? s[0].toUpperCase() + s.slice(1) : null;
}

/**
 * As escalas do porto de Lisboa. O ano de construção não vai: em alguns navios o registo do porto não bate certo com o número IMO. Do que a administração do porto publica, ficam de fora os contactos dos agentes.
 * @param {any} lista
 */
export function lerApl(lista) {
  const vistos = new Set(), v = [];
  for (const x of Array.isArray(lista) ? lista : []) {
    const nome = limpo(x?.navio, 40), eta = hora(x?.eta), chave = `${nome}|${eta}`, c = n(x?.comprimento);
    if (!nome || vistos.has(chave)) continue;
    vistos.add(chave);
    v.push({ nome, imo: imoValido(x.imo), familia: familiaDe(x.tipoNavioConstrucao), tipo: tipoLegivel(x.tipoNavioConstrucao), comprimento: c && c > 2 && c < 420 ? Math.round(c) : null, bandeira: /^[A-Z]{2}$/.test(x.bandeira ?? "") ? x.bandeira : null,
      sitio: terminalDe(x.zona), de: porto(x.portoProcedencia), para: porto(x.portoDestino), chegou: hora(x.ata), chega: eta, parte: hora(x.etd), motivo: limpo(x.motivoEntrada, 80) || null });
  }
  return v;
}

const ENT = /** @type {Record<string, string>} */ ({ amp: "&", quot: '"', "#039": "'", apos: "'", nbsp: " ", lt: "", gt: "" });
/** As escalas de um porto da Madeira, na página da administração dos portos. @param {string} html */
export function lerApram(html) {
  const partes = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "\n").replace(/&(#?\w+);/g, (t, e) => ENT[e] ?? (/^#\d+$/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : t)).split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const data = (/** @type {string | undefined} */ s) => { const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)$/.exec(s ?? ""); return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}` : null; };
  const v = [];
  for (let i = 1; i < partes.length; i++) {
    if (partes[i] !== "Porto de Escala") continue;
    const fim = partes.indexOf("Porto de Escala", i + 1), bloco = partes.slice(i, fim < 0 ? i + 14 : fim), depois = (/** @type {string} */ r) => { const k = bloco.indexOf(r); return k < 0 ? undefined : bloco[k + 1]; };
    const chega = data(depois("Chegada")), parte = data(depois("Partida"));
    if (!chega) continue;
    v.push({ nome: limpo(partes[i - 1], 40), sitio: limpo(depois("Porto de Escala"), 60).replace(/^[^-]+- /, ""), de: porto(depois("Porto de Origem")), para: porto(depois("Porto de Destino")), chega, parte });
  }
  return v;
}

/** «2026-12-30T04:20» na hora de Lisboa. @param {number} ms */
export const horaLisboa = (ms) => new Date(ms).toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }).slice(0, 16).replace(" ", "T");
