"""Quem é o dono de cada jornal, rádio, televisão e sítio de notícias, no Portal da Transparência da ERC.

O portal tem três coisas que aqui interessam: a lista dos órgãos de comunicação social, a das entidades que os têm, e, para cada
sociedade, quem tem quanto do capital. Seguindo os donos dos donos, chega-se ao fim da linha ou ao ponto em que o portal deixa de dizer.

**Nunca se guarda o nome de uma pessoa singular**: conta-se que existe e que parte tem. O mesmo para heranças e para titulares que o
portal regista como entidade mas cujo nome não tem ar de o ser (`organizacao`).

O portal é lento (cerca de um segundo por sociedade, onze por ficha financeira), por isso lê-se aos poucos: uma vez por dia, as listas
todas e as fichas mais antigas. Os avisos legais do portal pedem a fonte, a data e a hora da recolha: vão com os dados.

Saída: data/temas/media.json.
"""

from __future__ import annotations

import html
import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente, PedidoInvalido

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "media.json"
SITIO = "https://portaltransparencia.erc.pt"
API = SITIO + "/Umbraco/Api/"
PESSOAIS = {"Pessoa singular", "Herança indivisa"}
SOCIEDADES = {"Sociedade por quotas", "Sociedades unipessoais por quotas", "Sociedade anónima", "Sociedade em comandita simples", "Sociedade de direito estrangeiro", ""}
CAPITAL_POR_DIA, CONTAS_POR_DIA = 90, 6

_ORG = re.compile(
    r"\b(l\.?da|limitada|unipessoal|s\.? ?a|s\.?g\.?p\.?s|c\.?r\.?l|e\.?i\.?m|e\.?p\.?e|inc|ltd|limited|llc|plc|gmbh|kg|n\.? ?v|b\.? ?v|c\.? ?v|s\.? ?p\.? ?a|s\.? ?l|s\.?c\.?sp)\b\.?|s\.? ?[àa]\.? ?r\.? ?l"
    r"|\b(sociedade|sociedad|associa[çc][ãa]o|assoc|funda[çc][ãa]o|foundation|cooperativa|c[âa]mara|munic[íi]pio|estado|dire[c]?[çc][ãa]o-geral|regi[ãa]o aut[óo]noma|grupo|group|holding|holdings|par[óo]quia|f[áa]brica da igreja|patriarcado"
    r"|arquidiocese|diocese|confer[êe]ncia episcopal|conven[çc][ãa]o|semin[áa]rio|igreja|uni[ãa]o|centro|clube|instituto|universidade|sindicato|ordem|miseric[óo]rdia|junta de freguesia|liga|partido|r[áa]dio|fundo|fund|fondul|investments?|investment"
    r"|management|trading|telecommunications|caixa econ[óo]mica|editora|publica[çc][õo]es|a[çc][õo]es pr[óo]prias)\b", re.I)
_PESSOAL = re.compile(r"^\s*(heran[çc]a|herdeiros|cabe[çc]a de casal|comum e sem determina)", re.I)
# Uma pessoa registada como tal no portal só é entidade se o nome começar ou acabar como o de uma entidade («Santos» não chega)
_ORG_CERTA = re.compile(r"^(instituto|associa[çc][ãa]o|funda[çc][ãa]o|sociedade|cooperativa|c[âa]mara|munic[íi]pio|par[óo]quia|diocese|grupo)\b|\b(l\.?da|s\.?a|sgps|crl)\.?$", re.I)


def texto(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


def chave(nome: str) -> str:
    """O nome sem acentos, pontuação nem maiúsculas: a mesma empresa aparece escrita de várias maneiras."""
    s = "".join(c for c in unicodedata.normalize("NFD", nome) if not unicodedata.combining(c)).lower().replace("&", " e ")
    return re.sub(r"[^a-z0-9]+", "", s)


def numero(v: str | None) -> float | None:
    """'45,020' e '350617,6200' (vírgula decimal, sem milhares)."""
    if v is None or not str(v).strip():
        return None
    try:
        return float(str(v).replace(".", "").replace(",", ".")) if "," in str(v) else float(v)
    except ValueError:
        return None


def organizacao(nome: str, tipo_portal: str, sociedade: str | None) -> str | None:
    """O nome, se for de uma entidade; None se for (ou puder ser) de uma pessoa."""
    n = re.sub(r"\s*\([^)]*acionista[^)]*\)", "", re.sub(r"\s+", " ", nome or "")).strip(" ,")
    if not n or _PESSOAL.search(n) or sociedade in PESSOAIS:
        return None
    if tipo_portal == "2":
        return n if _ORG_CERTA.search(n) else None
    return n if sociedade or _ORG.search(n) else None


def tabela(pagina: str, parametro: str) -> list[list[str]]:
    """As linhas de uma lista do portal: [identificador, quatro colunas]."""
    out = []
    for r in re.findall(r"<tr.*?</tr>", pagina, flags=re.S):
        c = [texto(x) for x in re.findall(r"<td.*?</td>", r, flags=re.S)]
        m = re.search(parametro + r"=([0-9a-f-]{36})", r)
        if len(c) == 4 and m:
            out.append([m[1], *c])
    return out


class Portal:
    """O portal, pela rede. Os testes e a primeira carga usam outro com as mesmas respostas em ficheiro."""

    def __init__(self) -> None:
        self.http = Cliente(tempo_limite=90)

    def listas(self) -> tuple[str, str]:
        return self.http.obter(SITIO + "/ocs/?idOcs=all", tamanho_maximo=20_000_000).texto, self.http.obter(SITIO + "/entidades-ocs/?idActividade=all", tamanho_maximo=20_000_000).texto

    def capital(self, entidade: str) -> dict:
        return json.loads(self.http.obter(f"{API}EstruturaCapitalSocial/GetEmpresasQueDetemEstaEmpresa?idEntidade={entidade}").texto)

    def contas(self, entidade: str, ano: int) -> list | None:
        """A ficha financeira do ano; None quando o portal responde 404, que é o que faz quando a sociedade não a entregou."""
        try:
            return json.loads(self.http.obter(f"{API}CaracterizacaoFinanceira/GetDadosFinanceira?idEntidade={entidade}&anoFinanceiro={ano}&isEntidadeSingular=false").texto)
        except PedidoInvalido as e:
            if str(e).startswith("HTTP 404"):
                return None
            raise


def ler_capital(resposta: dict, entidade: str, sociedades: dict[str, str]) -> tuple[list, dict[str, str]]:
    """Quem tem capital desta entidade: [[identificador ou None, percentagem], …] e os nomes das entidades que aparecem."""
    donos, nomes = [], {}
    for x in resposta.get("data") or []:
        d, o = ("record1", "record2") if x["record2roleid_name"].startswith("Detém") else ("record2", "record1")
        if x[o + "id"] != entidade:
            continue
        i, p = x[d + "id"], numero(x["erc_percentagem"])
        n = organizacao(x[d + "id_name"], x[d + "objecttypecode"], sociedades.get(i))
        if n and i != entidade:
            nomes[i] = n
            donos.append([i, p])
        else:
            # "pessoa" quando o portal o diz; "?" quando o portal o regista como entidade mas o nome não o confirma
            donos.append(["pessoa" if x[d + "objecttypecode"] == "2" or sociedades.get(i) in PESSOAIS else "?", p])
    return sorted(donos, key=lambda l: (-(l[1] or 0), l[0])), nomes


def ler_contas(resposta: list | None) -> list[float | None] | None:
    """[rendimentos, resultado líquido, ativo], ou None sem ficha ou com confidencialidade pedida."""
    if not resposta or not isinstance(resposta, list):
        return None
    x = resposta[0]
    if str(x.get("Erc_solicitopedidoconfidencialidade")).lower() == "true":
        return None
    v = [numero(x.get(k)) for k in ("Erc_rendimentostotais", "Erc_resultadosliquidos", "Erc_ativototal")]
    return v if any(v) else None


def publico(nome_meio: str, dono: str) -> str | None:
    """O nome de um título que é de uma pessoa, a não ser que o próprio título seja o nome dela."""
    p = {w for w in re.findall(r"[a-z]{3,}", unicodedata.normalize("NFD", dono).encode("ascii", "ignore").decode().lower())}
    t = re.findall(r"[a-z]{3,}", unicodedata.normalize("NFD", nome_meio).encode("ascii", "ignore").decode().lower())
    return None if sum(w in p for w in t) >= 2 else nome_meio


def conferir(d: dict) -> None:
    if len(d["meios"]) < 1500 or len(d["entidades"]) < 1000:
        raise ValueError(f"listas curtas: {len(d['meios'])} títulos, {len(d['entidades'])} entidades")
    donos = {m[2] for m in d["meios"] if isinstance(m[2], str)} - {"pessoa", "?"}
    if len(donos - d["entidades"].keys()):
        raise ValueError("títulos com dono que não está na lista")
    for i, e in d["entidades"].items():
        if e["tipo"] in PESSOAIS:
            raise ValueError("pessoa singular nos dados")
        for q, _ in e.get("donos", []):
            if q not in ("pessoa", "?") and q not in d["entidades"]:
                raise ValueError(f"dono desconhecido em {i}")


def recolher(forcar: bool = False, portal: Portal | None = None, capital: int = CAPITAL_POR_DIA, contas: int = CONTAS_POR_DIA) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and antes["lido"][:10] == agora.date().isoformat():
        return False
    p = portal or Portal()
    ocs, ent = p.listas()
    lista_e, lista_m = tabela(ent, "IdEntidade"), tabela(ocs, "IdOcs")
    soc = {i: s for i, _, s, _, _ in lista_e}
    velhas: dict[str, dict] = antes.get("entidades", {})
    ents: dict[str, dict] = {}
    por_nome: dict[str, str] = {}
    for i, nome, s, a, dis in lista_e:
        por_nome.setdefault(chave(nome), i)
        if s in PESSOAIS:
            continue
        n = organizacao(nome, "1", s or None)
        ents[i] = {"nome": n, "tipo": s, "media": a == "Comunicação Social", "distrito": dis, **{k: velhas[i][k] for k in ("donos", "visto", "contas", "vistas") if i in velhas and k in velhas[i]}}
    # As entidades de fora da lista (os donos dos donos) vêm da leitura anterior
    for i, e in velhas.items():
        if i not in ents and e.get("fora"):
            ents[i] = e
    meios = []
    for i, nome, tipo, dono, dis in lista_m:
        k = por_nome.get(chave(dono))
        s = soc.get(k) if k else None
        if k and s not in PESSOAIS:
            meios.append([nome, tipo, k, dis])
        elif s not in PESSOAIS and (o := organizacao(dono, "1", None)):
            # Sem ficha de entidade: o nome do dono só vai se for de uma organização
            meios.append([nome, tipo, ["", o], dis])
        else:
            meios.append([publico(nome, dono) if tipo else None, tipo, "pessoa" if s in PESSOAIS else "?", dis])
    # O capital: primeiro as que nunca se leram, depois as lidas há mais tempo
    hoje = agora.date().isoformat()

    def fila() -> list[str]:
        return sorted((i for i, e in ents.items() if e["tipo"] in SOCIEDADES and e.get("visto") != hoje), key=lambda i: (ents[i].get("visto", ""), i))

    feitos = 0
    while feitos < capital and (f := fila()):
        i = f[0]
        r = p.capital(i)
        donos, nomes = ler_capital(r, i, soc)
        for j, n in nomes.items():
            if j not in ents:
                ents[j] = {"nome": n, "tipo": "", "media": False, "distrito": "", "fora": True}
        ents[i]["visto"], feitos = hoje, feitos + 1
        ents[i]["donos"] = donos
    # As contas: as sociedades de comunicação social com mais títulos, mais as anónimas; o último ano fechado
    n_meios: dict[str, int] = {}
    for m in meios:
        if isinstance(m[2], str):
            n_meios[m[2]] = n_meios.get(m[2], 0) + 1
    alvo = [i for i, e in ents.items() if e["media"] and n_meios.get(i) and (e["tipo"] == "Sociedade anónima" or n_meios[i] >= 4)]
    ano, pedidos, sem_ficha = agora.year - 1, 0, 0
    for i in sorted(alvo, key=lambda i: (ents[i].get("vistas", ""), -n_meios[i], i))[:contas]:
        for a in (ano, ano - 1):
            if str(a) in ents[i].get("contas", {}) and a != ano:
                continue
            r = p.contas(i, a)
            pedidos, sem_ficha = pedidos + 1, sem_ficha + (r is None)
            c = ler_contas(r)
            if c:
                ents[i].setdefault("contas", {})[str(a)] = c
        ents[i]["vistas"] = hoje
    if pedidos >= 6 and sem_ficha == pedidos:
        raise ValueError("o portal respondeu 404 a todas as fichas financeiras: o endereço pode ter mudado")
    # Só ficam de fora da lista os donos a que ainda se chega
    chega, pilha = set(), [i for i in ents if not ents[i].get("fora")]
    while pilha:
        i = pilha.pop()
        if i in chega:
            continue
        chega.add(i)
        pilha += [q for q, _ in ents[i].get("donos", []) if q in ents]
    d = {"fonte": "Entidade Reguladora para a Comunicação Social, Portal da Transparência dos Media", "url": SITIO, "lido": agora.strftime("%Y-%m-%dT%H:%MZ"),
         "meios": sorted(meios, key=lambda m: ((m[0] or "~").lower(), str(m[2]))), "entidades": {i: ents[i] for i in sorted(chega)}}
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
