"""A conta da luz (página /simuladores/conta-da-luz): as ofertas de eletricidade para casa e as tarifas reguladas.

ERSE, simulador de preços de energia: o ficheiro com as ofertas em vigor, que a ERSE abre a quem o quiser usar. O nome muda a
cada atualização e vem na configuração do simulador (csvPath). Traz os preços de cada potência (termo fixo, em €/dia, e energia, em €/kWh,
sem IVA) e as condições de cada oferta. Ficam as de eletricidade, para clientes domésticos, até 20,7 kVA e em vigor.
ERSE, quadros de tarifas: a tarifa de acesso às redes e o desconto da tarifa social, que já estão dentro dos preços das ofertas e
servem para separar a conta em redes e energia e para aplicar o IVA certo a cada parte. Há um quadro por cada mudança de tarifas:
vale aquele cujos preços do mercado regulado são iguais aos do simulador. Em dezembro sai o do ano seguinte, que fica à parte.
Saída: data/temas/luz.json.
"""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from datetime import date, datetime, timedelta, timezone
from html import unescape
from pathlib import Path
from urllib.parse import quote, urljoin

from .folhas import Livro
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "luz.json"
SIMULADOR = "https://simuladorprecos.erse.pt/"
CONFIGURACAO = SIMULADOR + "config/Settings.json"
TARIFAS = "https://www.erse.pt/atividade/regulacao/tarifas-e-precos-eletricidade/"
POTENCIAS = [1.15, 2.3, 3.45, 4.6, 5.75, 6.9, 10.35, 13.8, 17.25, 20.7]
REGULADA = "TUR"
# Como o simulador escreve cada comercializador
NOMES = {
    "TUR": "Mercado regulado", "ALFAENERGIA": "Alfa Energia", "AUDAX": "Audax Renovables", "COOP": "Coopérnico", "EDPC": "EDP Comercial", "END": "Endesa",
    "EZUENERGIA": "EZU Energia", "GALP": "Galp", "GOLD": "Goldenergy", "IBD": "Iberdrola", "JAFPLUS": "JAFPLUS", "LOGICA": "Logica Energy", "LUZBOA": "LuzBoa",
    "LUZIGAS": "Luzigás", "MEOENERGIA": "MEO Energia", "NABALIAENERGIA": "Nabalia Energia", "NOSSAENERGIA": "Nossa Energia", "OENEO": "Oeneo Energy",
    "ENIPLENITUDE": "Plenitude", "PORTULOGOS": "Portulogos", "REPSOL": "Repsol", "YESENERGY": "Yes Energy", "USENERGY": "Usenergy", "ACCIONA": "Acciona",
    "AXPO": "Axpo", "MUON": "Muon", "ZUG POWER": "Zug Power", "ELERGONE": "Elergone", "DOUROGAS": "Dourogás",
}


def valor(s: str | None) -> float:
    """«0,1711», «2E-05» ou vazio (zero)."""
    t = (s or "").strip().replace(",", ".")
    return float(t) if t and t != "-" else 0.0


def dia(s: str | None) -> str | None:
    t = (s or "").strip()
    return datetime.strptime(t, "%d/%m/%Y").strftime("%Y-%m-%d") if t else None


def limpo(s: str | None) -> str:
    t = re.sub(r"\s+", " ", (s or "").replace("\u00a0", " ")).strip()
    return "" if t in {"-", "."} else t


def tabelas(conteudo: bytes) -> tuple[list[dict], list[dict]]:
    """(condições, preços) das ofertas, tal como estão no zip."""
    z = zipfile.ZipFile(io.BytesIO(conteudo))
    achadas = {}
    for nome in z.namelist():
        curto = re.split(r"[\\/]", nome)[-1].lower()
        if curto.endswith(".csv"):
            achadas[curto.split(".")[0]] = list(csv.DictReader(io.StringIO(z.read(nome).decode("utf-8-sig")), delimiter=";"))
    return achadas["condcomerciais"], achadas["precos_elegn"]


def _bloco(linhas: list[list], titulo: str) -> list[list]:
    """As linhas de um quadro, do título até ao título seguinte."""
    dentro: list[list] = []
    for r in linhas:
        t = " ".join(str(x) for x in r if isinstance(x, str))
        if "PREÇOS" in t:
            if dentro:
                break
            if titulo in re.sub(r"\s+", " ", t):
                dentro.append(r)
        elif dentro:
            dentro.append(r)
    if not dentro:
        raise ValueError(f"ERSE: não encontrei o quadro «{titulo}»")
    return dentro[1:]


def _precos(bloco: list[list], col: int) -> tuple[dict[float, float], list[float]]:
    """(potência → €/dia, [simples, fora de vazio, vazio, ponta, cheias, vazio]) de um quadro; `col` é a coluna dos preços."""
    fixo: dict[float, float] = {}
    energia: list[float] = []
    na_energia = False
    for r in bloco:
        r = r + [None] * (col + 1 - len(r))
        if any(isinstance(x, str) and "Energia ativa" in x for x in r[: col + 1]):
            na_energia = True
            continue
        v = r[col]
        if not isinstance(v, float):
            continue
        if na_energia:
            energia.append(round(v, 6))
        else:
            pot = next(x for x in reversed(r[:col]) if isinstance(x, float))
            fixo[5.75 if pot == 5.7 else round(pot, 2)] = round(v, 6)
    return fixo, energia[:6]


def quadro(conteudo: bytes) -> dict:
    """Um ficheiro de tarifas da ERSE: preços do mercado regulado, acesso às redes e desconto da tarifa social."""
    livro = Livro(conteudo)
    folha = {n.strip(): n for n in livro.folhas}
    indice = " ".join(str(x) for r in livro.linhas(folha["Índice"]) for x in r if isinstance(x, str))
    m = re.search(r"atualizado em:\s*(\d{1,2})/([a-zç]+)/(\d{4})", indice, re.I)
    meses = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
    lido = f"{m[3]}-{meses.index(m[2].lower()) + 1:02d}-{int(m[1]):02d}" if m else None
    reg = list(livro.linhas(folha["TVCFtrans_CUR_Continente_BT"]))
    alto, e_alto = _precos(_bloco(reg, "(≤20,7 kVA e >2,3 kVA)"), 4)
    baixo, e_baixo = _precos(_bloco(reg, "EM BTN (≤2,3 kVA)"), 4)
    ace = list(livro.linhas(folha["Tarifas Acesso"]))
    acesso, e_acesso = _precos(_bloco(ace, "EM BTN (≤20,7 kVA)"), 3)
    soc = list(livro.linhas(folha["Tarifa Social Acesso"]))
    social, e_social = _precos(_bloco(soc, "DESCONTO TARIFA SOCIAL"), 4)
    fixo = {**baixo, **alto}
    if sorted(fixo) != POTENCIAS or sorted(acesso) != POTENCIAS or sorted(social) != POTENCIAS[:6] or any(len(x) != 6 for x in (e_alto, e_baixo, e_acesso, e_social)):
        raise ValueError("ERSE: um quadro de tarifas mudou de forma")
    return {
        "atualizado": lido,
        "regulada": {"fixo": [fixo[p] for p in POTENCIAS], "baixa": e_baixo, "alta": e_alto},
        "acesso": {"fixo": [acesso[p] for p in POTENCIAS], "energia": e_acesso},
        "social": {"fixo": [social[p] for p in POTENCIAS[:6]], "energia": e_social},
    }


def quadros(http: Cliente) -> list[dict]:
    pagina = http.obter(TARIFAS).texto
    lista = []
    for m in re.finditer(r'<a[^>]*href="([^"]*tarifas_net[^"]*\.xlsx)"[^>]*>(.*?)</a>', pagina, re.S):
        nome = limpo(unescape(re.sub(r"<[^>]+>", " ", m[2])))
        q = quadro(http.obter(urljoin(TARIFAS, quote(unescape(m[1]), safe="/:%")), tamanho_maximo=5_000_000).conteudo)
        lista.append({**q, "nome": nome, "url": urljoin(TARIFAS, unescape(m[1]))})
    if not lista:
        raise ValueError("ERSE: a página das tarifas já não tem os quadros")
    return lista


def energia_de(p: dict, contagem: int) -> list[float]:
    return [round(valor(p[c]), 6) for c in ("TV|TVFV|TVP", "TVV|TVC", "TVVz")[:contagem]]


def ofertas(condicoes: list[dict], precos: list[dict], hoje: str) -> tuple[list[dict], dict[str, dict]]:
    """As ofertas de eletricidade para casa em vigor, com os preços de cada potência (€/dia e €/kWh, sem IVA)."""
    por: dict[tuple[str, str], dict[int, dict[float, dict]]] = {}
    for p in precos:
        if p["Pot_Cont"] and valor(p["Pot_Cont"]) in POTENCIAS and not p["ORD"]:
            por.setdefault((p["COM"], p["COD_Proposta"]), {}).setdefault(int(p["Contagem"]), {})[valor(p["Pot_Cont"])] = p
    lista, quem = [], {}
    for c in condicoes:
        ini, fim = dia(c["Data ini"]), dia(c["Data fim"])
        if c["Fornecimento"] != "ELE" or c["Segmento"] == "Ndom" or c["COM"] == "U1" or (fim and fim < hoje) or (ini and ini > hoje):
            continue
        q = por.get((c["COM"], c["COD_Proposta"]))
        if not q:
            continue
        tab: dict[str, dict] = {}
        for n, porpot in sorted(q.items()):
            fixo = [round(valor(porpot[p]["TF"]), 6) if p in porpot else None for p in POTENCIAS]
            # O preço da energia muda pouco de potência para potência: guarda-se só onde muda
            en: list[list[float]] = []
            for k, p in enumerate(POTENCIAS):
                if p in porpot and (not en or en[-1][1:] != energia_de(porpot[p], n)):
                    en.append([k, *energia_de(porpot[p], n)])
            tab[str(n)] = {"f": fixo, "e": en}
        sim = lambda campo: c[campo].strip().upper() == "S"  # noqa: E731
        o = {
            "c": c["COM"], "id": c["COD_Proposta"], "n": limpo(c["NomeProposta"]), "p": tab, "ini": ini, "fim": fim, "dur": int(valor(c["DuracaoContrato"])) or None,
            "servicos": valor(c["CustoServicos_c/IVA (€/ano)"]),
            "todos": [valor(c[x]) for x in ("ReembFixo (€/ano)", "ReembTF_ELE (%)", "ReembTW_ELE (%)", "ReembW_ELE (€/kWh)")],
            "novos": [valor(c[x]) for x in ("DescontNovoCliente_c/IVA (€/ano)", "Desc. TF_ELE (%) - Novo Cliente", "Desc. TW_ELE (%) - Novo Cliente", "Desc. W_ELE (€/kWh) - Novo Cliente")],
            "max": valor(c["ConsFim_ELE"]) or None, "min": valor(c["ConsIni_ELE"]) or None,
            "fid": sim("FiltroFidelização"), "ren": sim("FiltroRenovavel_ELE"), "res": sim("FiltroRestrições"), "idx": sim("FiltroPrecosIndex_ELE"),
            "pag": c["FiltroPagamento"].strip(), "fat": c["Filtrofaturacao"].strip(),
            "txt": limpo(c["TxTOferta"]), "cond": limpo(c["TxTRestricoesAdic"]) if sim("FiltroRestrições") else "", "srv": limpo(c["TxTServicoAdic"]) if sim("FiltroServicosAdic") else "",
            "link": limpo(c["LinkOfertaCom"]) or limpo(c["LinkCOM"]),
        }
        lista.append({k: v for k, v in o.items() if v not in (None, "", 0.0, False) and not (k in {"todos", "novos"} and not any(v))})
        quem.setdefault(c["COM"], {"nome": NOMES.get(c["COM"], c["COM"].title()), "tel": limpo(c["ContactoComercialTel"])})
    return lista, quem


def em_vigor(lista: list[dict], regulada: dict) -> dict:
    """O quadro de tarifas cujos preços regulados são os do simulador."""
    for q in lista:
        r = q["regulada"]
        fixos = all(f is None or abs(f - g) < 1e-4 for f, g in zip(regulada["p"]["1"]["f"], r["fixo"], strict=True))
        simples = [e for _, e in regulada["p"]["1"]["e"]]
        if fixos and abs(simples[0] - r["baixa"][0]) < 1e-4 and abs(simples[-1] - r["alta"][0]) < 1e-4:
            return q
    raise ValueError("ERSE: nenhum quadro de tarifas tem os preços regulados do simulador")


def conferir(d: dict) -> None:
    if len(d["ofertas"]) < 60 or len(d["comercializadores"]) < 8:
        raise ValueError(f"ERSE: só {len(d['ofertas'])} ofertas")
    if sum(o["c"] == REGULADA for o in d["ofertas"]) != 1:
        raise ValueError("ERSE: falta a tarifa regulada")
    acesso = d["tarifas"]["acesso"]
    for o in d["ofertas"]:
        for n, t in o["p"].items():
            if any(f is not None and not 0.03 <= f <= 12 for f in t["f"]) or any(not 0 <= x <= 1 for e in t["e"] for x in e[1:]) or len(t["e"][0]) != int(n) + 1:
                raise ValueError(f"ERSE: preço fora do normal em {o['c']}, {o['n']}")
    if not (0.03 < acesso["fixo"][0] < acesso["fixo"][-1] < 5 and 0 < acesso["energia"][0] < 0.3):
        raise ValueError("ERSE: tarifa de acesso fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["lido"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(hours=20):
        return False
    http = http or Cliente(tempo_limite=90)
    cfg = json.loads(http.obter(CONFIGURACAO).texto)
    endereco = cfg["csvPath"].strip()
    m = re.search(r"/(\d{4})(\d{2})(\d{2})[ _%]", endereco)
    condicoes, precos = tabelas(http.obter(quote(endereco, safe="/:%"), tamanho_maximo=20_000_000).conteudo)
    hoje = date.today().isoformat()
    lista, quem = ofertas(condicoes, precos, hoje)
    regulada = next((o for o in lista if o["c"] == REGULADA), None)
    if not regulada:
        raise ValueError("ERSE: o simulador não trouxe a tarifa regulada")
    todos = quadros(http)
    vigor = em_vigor(todos, regulada)
    # O quadro publicado em dezembro com outros preços é o do ano seguinte
    seguinte = next((q for q in todos if q is not vigor and q["atualizado"] and q["atualizado"][5:7] == "12" and f"{int(q['atualizado'][:4]) + 1}-01-01" > hoje), None)
    d = {
        "atualizado": f"{m[1]}-{m[2]}-{m[3]}" if m else hoje, "lido": agora.strftime("%Y-%m-%dT%H:%MZ"),
        "fonte": "ERSE", "url": "https://www.erse.pt/simuladores/precos-de-energia/", "potencias": POTENCIAS,
        "tarifas": {k: vigor[k] for k in ("nome", "url", "regulada", "acesso", "social")},
        "seguinte": {"desde": f"{int(seguinte['atualizado'][:4]) + 1}-01-01", **{k: seguinte[k] for k in ("url", "regulada", "acesso", "social")}} if seguinte else None,
        "comercializadores": quem, "ofertas": lista,
    }
    conferir(d)
    mudou = {k: v for k, v in d.items() if k != "lido"} != {k: v for k, v in antes.items() if k != "lido"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return mudou
