"""Taxas do IMI de cada município, por ano, tal como a Autoridade Tributária e Aduaneira (AT) as
publica no Portal das Finanças ("Consultar Taxas IMI/CA por Município e Ano", consulta pública,
sem autenticação), com a dedução fixa por agregado familiar e as taxas por freguesia, quando o
município as fixou.

    python -m pipeline imi             # só se a última verificação tiver mais de 2 horas (lê-se em todas as recolhas)
    python -m pipeline imi --forcar    # verifica já

A página dá, por ano e por distrito (ou ilha), o código e o nome de cada município, a taxa dos
prédios urbanos avaliados nos termos do CIMI, a dos rústicos e ligações para as taxas por freguesia
e para a dedução fixa por agregado. Os valores entram tal como publicados.

O "ano" é o do imposto: as taxas do IMI de 2025 são as do imposto que se paga em 2026. Os
municípios comunicam a taxa à AT até 31 de dezembro desse ano; sem comunicação aplica-se a taxa
mínima (artigo 112.º do CIMI), mas o site mostra só o que a AT publica.

A cada execução volta a ler-se o ano corrente (as taxas chegam até 31 de dezembro), com as
deduções e as taxas por freguesia, e as taxas do ano anterior (que ainda podem ser corrigidas; as
deduções e as freguesias desse ano só se leem se faltarem). Os anos mais antigos só se leem se
faltarem no ficheiro. Grava data/imi/taxas.json.
"""

from __future__ import annotations

import html
import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .armazenamento import escrever_json
from .eleicoes.comum import _chave_nome, concelhos_referencia
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "imi" / "taxas.json"
BASE = "https://www.portaldasfinancas.gov.pt"
PAGINA = BASE + "/pt/main.jsp?body=/imi/consultarTaxasIMIForm.jsp"
PRIMEIRO_ANO = 2003  # antes de 2003 era a Contribuição Autárquica
INTERVALO = timedelta(hours=2)

# Distritos e ilhas da AT -> distrito do site (os concelhos dos Açores começam por 4, os da Madeira por 3)
DISTRITOS_AT = {
    "01": "AVEIRO", "02": "BEJA", "03": "BRAGA", "04": "BRAGANCA", "05": "C BRANCO", "06": "COIMBRA", "07": "EVORA",
    "08": "FARO", "09": "GUARDA", "10": "LEIRIA", "11": "LISBOA", "12": "PORTALEGRE", "13": "PORTO", "14": "SANTAREM",
    "15": "SETUBAL", "16": "VIANA DO CASTELO", "17": "VILA REAL", "18": "VISEU", "19": "ANGRA DO HEROISMO",
    "20": "HORTA", "21": "PONTA DELGADA", "22": "FUNCHAL",
}


def _texto(fragmento: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragmento))).strip()


def _taxa(t: str) -> float | None:
    m = re.match(r"^(\d+),(\d+)\s*%$", t.strip())
    return float(f"{m.group(1)}.{m.group(2)}") if m else None


def ler_distrito(pagina: str) -> list[dict]:
    """As linhas da tabela de um distrito: código AT, nome, taxas e ligações."""
    i = pagina.find("Lista das taxas IMI por Munic")
    if i < 0:
        if "não existem" in pagina.lower() or "nao existem" in pagina.lower():
            return []
        raise ValueError("página sem a tabela das taxas")
    fim = pagina.find("</table>", i)
    linhas = re.findall(r"<tr[^>]*>(.*?)</tr>", pagina[i:fim], flags=re.S)
    cabecalho: list[str] | None = None
    out = []
    for ln in linhas:
        celulas = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", ln, flags=re.S)
        textos = [_texto(c) for c in celulas]
        if not textos:
            continue
        if textos[0].startswith("Código"):
            cabecalho = [re.sub(r"\s+", "", t.lower()) for t in textos]
            continue
        if cabecalho is None or not re.fullmatch(r"\d{4}", textos[0]):
            continue
        col = {nome: k for k, nome in enumerate(cabecalho)}
        urbanos = next((k for nome, k in col.items() if "avaliados" in nome), None)
        rusticos = next((k for nome, k in col.items() if "rústicos" in nome or "rusticos" in nome), None)
        freg = next((k for nome, k in col.items() if "freguesia" in nome), None)
        agregado = next((k for nome, k in col.items() if "agregado" in nome), None)
        if urbanos is None:
            raise ValueError(f"cabeçalho inesperado: {cabecalho}")
        linha = {
            "codigo_at": textos[0],
            "nome": textos[1],
            "taxa": _taxa(textos[urbanos]),
            "rusticos": _taxa(textos[rusticos]) if rusticos is not None else None,
            "freguesias": bool(freg is not None and re.search(r"href=", celulas[freg])),
            "deducao_ligacao": None,
        }
        if agregado is not None and "dedução" in cabecalho[agregado].replace("deducao", "dedução"):
            m = re.search(r'href="([^"]*consultaDeducao[^"]*)"', celulas[agregado])
            if m:
                linha["deducao_ligacao"] = html.unescape(m.group(1))
        if linha["taxa"] is None and not (textos[urbanos] == "-" and linha["freguesias"]):
            raise ValueError(f"taxa ilegível: {textos}")
        out.append(linha)
    return out


def ler_deducao(pagina: str) -> dict[str, float] | None:
    """Dedução fixa (€) por número de dependentes: {"1": 30, "2": 70, "3": 140}; None se não houver."""
    if "existeDeducao = false" in pagina:
        return None
    i = pagina.find("tabelaDeducoes")
    if i < 0:
        return None
    seg = pagina[i:pagina.find("</table>", pagina.find("</table>", i) + 8)]
    out: dict[str, float] = {}
    for ln in re.findall(r"<tr[^>]*>(.*?)</tr>", seg, flags=re.S):
        t = [_texto(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", ln, flags=re.S)]
        if len(t) >= 3 and re.match(r"^\d", t[0]) and t[2].lower().startswith("sim"):
            n = re.match(r"^(\d)", t[0]).group(1)
            valor = float(t[1].replace(".", "").replace(",", "."))
            out[n] = valor
    return out or None


def ler_freguesias(pagina: str) -> dict[str, float]:
    """Taxas por freguesia (nome -> taxa dos prédios urbanos; a dos avaliados, quando há duas)."""
    out: dict[str, float] = {}
    col: int | None = None
    for ln in re.findall(r"<tr[^>]*>(.*?)</tr>", pagina, flags=re.S):
        t = [_texto(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", ln, flags=re.S)]
        if t and t[0].lower().startswith("freguesia"):
            urb = [k for k, x in enumerate(t) if "urbana" in x.lower()]
            aval = [k for k in urb if "avaliad" in t[k].lower() and "não" not in t[k].lower() and "nao" not in t[k].lower()]
            col = (aval or urb or [None])[-1] if aval else (urb[0] if urb else None)
            continue
        if col is not None and len(t) > col and t[0]:
            v = _taxa(t[col].replace(" %", " %"))
            if v is not None:
                out[t[0]] = v
    return out


class _Nomes:
    """Nome do município na AT -> código DTMN do site (dentro do distrito, para as homónimas)."""

    def __init__(self) -> None:
        self.ref = concelhos_referencia()

    def codigo(self, nome: str, distrito_at: str) -> str:
        if distrito_at in ("19", "20", "21"):
            pref = ("4",)
        elif distrito_at == "22":
            pref = ("31", "32")
        else:
            pref = (distrito_at,)
        chave = _chave_nome(nome)
        chave = {"vilapraiadavitoria": "praiadavitoria"}.get(chave, chave)
        if chave == "calheta" and pref == ("4",):
            chave = "calhetadesaojorge"
        candidatos = [c for c, n in self.ref.items() if c.startswith(pref) and _chave_nome(n) == chave]
        if len(candidatos) != 1:
            raise ValueError(f"município da AT sem correspondência: {nome} ({distrito_at}) -> {candidatos}")
        return candidatos[0]


def _sem_acentos(t: str) -> str:
    t = unicodedata.normalize("NFD", t)
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").upper()
    t = t.replace("S. ", "SAO ").replace("STA. ", "SANTA ").replace("STO. ", "SANTO ")
    return re.sub(r"\s+", " ", t).strip()


class _Freguesias:
    """
    Nome da freguesia na AT -> nome oficial. A página da AT perde as letras acentuadas (vêm como «?»:
    «PROEN?A-A-VELHA») e abrevia «São» («S. MIGUEL DE ACHA»); o nome certo vem das freguesias das
    últimas autárquicas (data/eleicoes, sítio do MAI). Sem correspondência única, fica o nome da AT.
    """

    def __init__(self) -> None:
        self.por_concelho: dict[str, list[str]] = {}
        pasta = RAIZ / "data" / "eleicoes" / "freguesias" / "autarquicas"
        anos = sorted(p for p in pasta.iterdir() if p.is_dir()) if pasta.exists() else []
        if anos:
            for f in sorted(anos[-1].glob("*.json")):
                for concelho, orgaos in json.loads(f.read_text(encoding="utf-8")).items():
                    nomes = {n for orgao in orgaos.values() for n in orgao}
                    self.por_concelho[concelho] = sorted(nomes)

    def nome(self, concelho: str, nome_at: str) -> str:
        padrao = re.escape(_sem_acentos(nome_at)).replace(r"\?", ".")
        candidatos = [n for n in self.por_concelho.get(concelho, []) if re.fullmatch(padrao, _sem_acentos(n))]
        return candidatos[0] if len(candidatos) == 1 else nome_at


def _ler(cliente: Cliente, url: str) -> str:
    return cliente.obter(url).texto


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    """Atualiza data/imi/taxas.json. Devolve True se o ficheiro mudou."""
    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("ultima_verificacao")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("IMI: verificado há menos de 2 horas; nada a fazer.")
        return False
    cliente = cliente or Cliente()
    nomes = _Nomes()
    freguesias = _Freguesias()
    anos: dict[str, dict] = {k: dict(v) for k, v in (antigo.get("anos") or {}).items()}
    detalhes_em: dict[str, str] = dict(antigo.get("detalhes_em") or {})
    ultimo = agora.year
    for ano in range(PRIMEIRO_ANO, ultimo + 1):
        if str(ano) in anos and ano < ultimo - 1:
            continue
        municipios: dict[str, dict] = {}
        anterior = anos.get(str(ano), {})
        # Deduções e taxas por freguesia: só nos três anos mais recentes. Lêem-se de novo quando a taxa
        # do município muda e, para todos, uma vez por semana (podem mudar sem a taxa mudar).
        detalhe = ano >= ultimo - 2
        lido = detalhes_em.get(str(ano))
        semana = not lido or agora - datetime.fromisoformat(lido.replace("Z", "+00:00")) >= timedelta(days=7)
        completo = detalhe and (str(ano) not in anos or semana)
        for cod, nome_d in DISTRITOS_AT.items():
            url = f"{BASE}/pt/main.jsp?body=/imi/consultarTaxasIMI.jsp&ano={ano}&distrito={cod}{nome_d.replace(' ', '%20')}"
            for linha in ler_distrito(_ler(cliente, url)):
                dtmn = nomes.codigo(linha["nome"], cod)
                # Sem taxa do município ("-"): só há taxas por freguesia
                reg: dict = {"taxa": linha["taxa"]}
                if linha["rusticos"] is not None:
                    reg["rusticos"] = linha["rusticos"]
                velho = anterior.get(dtmn, {})
                if not completo and velho.get("taxa") == linha["taxa"]:
                    for k in ("freguesias", "deducao"):
                        if k in velho:
                            reg[k] = velho[k]
                    municipios[dtmn] = reg
                    continue
                if linha["freguesias"] and detalhe:
                    fr = ler_freguesias(_ler(cliente, f"{BASE}/external/imi/consultaTaxasFreguesias.action?ano={ano}&municipio={linha['codigo_at']}"))
                    if fr:
                        reg["freguesias"] = {freguesias.nome(dtmn, n): t for n, t in fr.items()}
                if linha["deducao_ligacao"] and detalhe:
                    d = ler_deducao(_ler(cliente, f"{BASE}/pt/{linha['deducao_ligacao'].lstrip('/')}"))
                    if d:
                        reg["deducao"] = d
                municipios[dtmn] = reg
        if municipios:
            anos[str(ano)] = dict(sorted(municipios.items()))
            if completo:
                detalhes_em[str(ano)] = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
        print(f"IMI {ano}: {len(municipios)} municípios", flush=True)
    novo = {
        "fonte": "Autoridade Tributária e Aduaneira, Portal das Finanças: Consultar Taxas IMI/CA por Município e Ano",
        "url": PAGINA,
        "ultima_verificacao": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "detalhes_em": {k: v for k, v in sorted(detalhes_em.items()) if k in anos},
        "anos": dict(sorted(anos.items())),
    }
    mudou = novo["anos"] != antigo.get("anos")
    if mudou:
        novo["atualizado_em"] = novo["ultima_verificacao"]
    else:
        novo["atualizado_em"] = antigo.get("atualizado_em", novo["ultima_verificacao"])
    escrever_json(SAIDA, novo)
    return mudou
