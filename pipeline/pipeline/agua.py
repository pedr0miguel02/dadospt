"""A água da torneira em cada concelho: quanto custa, quanta se perde pelo caminho e se é segura.

Três origens oficiais:
- **ERSAR, ficheiros de dados de base** (um Excel por ano, desde 2011): o encargo de uma família com a água, o saneamento e os resíduos em cada
  entidade gestora, e, no ano mais recente, para onde foi a água que entrou na rede. São só do continente. Os anos fechados não se voltam a ler.
- **ERSAR, indicadores da qualidade do serviço**: que entidade serve cada concelho, e os indicadores com a classificação do regulador.
- **INE, com dados da ERSAR e das entidades das regiões autónomas**: a percentagem de água segura, em 308 concelhos.

**Quebra de série em 2022**: até 2021 o encargo só tinha a parte fixa e a variável do tarifário; desde 2022 inclui também as taxas e o IVA
(guias técnicos 22 e 27 da ERSAR). Os dois troços nunca se ligam.

Os avisos legais da ERSAR deixam reproduzir com a referência a www.ersar.pt e a nota de direitos: vão com os dados.

Saída: data/temas/agua.json.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

from .folhas import Livro
from .ine_dados import INE, municipio, numero
from .rede import Cliente, PedidoInvalido

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "agua.json"
PAGINA = "https://www.ersar.pt/pt_setor_grandes-numeros_dados-de-base.html"
API = "https://indicadores-aqs.ersar.pt/api/v1/"
INE_SEGURA = "0008663"
RAMOS = {"AA": 1, "AR": 2, "RU": 3}
COM_TAXAS = 2022
# Para onde vai a água que entra na rede (m³ por ano)
BALANCO = {"dAA048b": "entrada", "dAA052b": "medida", "dAA053b": "faturadaSemMedir", "dAA054b": "gratisMedida", "dAA055b": "gratisSemMedir", "dAA056b": "furtada", "dAA061b": "erros", "dAA062b": "fugas"}
OUTROS = {"dAA043b": "avarias", "dAA041b": "falhas", "dAA026b": "condutas", "dAA019b": "casas"}
_ENCARGO = re.compile(r"^\s*encargo (m[ée]dio com o servi[çc]o|anual com (o )?tarif[áa]rio geral)", re.I)
_SOCIAL = re.compile(r"^\s*encargo anual com (o )?tarif[áa]rio social", re.I)
# Entidades que só mudaram de nome entre o ficheiro e os indicadores
IGUAIS = {"Companhia da Água Marco": "Águas do Marco"}


def valor(v) -> float | None:
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    t = str(v).strip().replace(" ", "")
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    try:
        return float(t)
    except ValueError:
        return None                                      # NA, NR, ND


def ligacoes(pagina: str) -> dict[int, str]:
    """O endereço do ficheiro de cada ano, na página dos dados de base (em ligações ou na lista que a página lê)."""
    out = {}
    for u in re.findall(r'(?:href=|"path"\s*:\s*)"([^"]+\.xlsx)"', pagina, flags=re.I):
        u = html.unescape(u)
        m = re.search(r"_(20)?(\d\d)\.xlsx$", u, flags=re.I)
        if m:
            out[2000 + int(m[2])] = quote(u, safe=":/%")
    return out


def ler_ficheiro(conteudo: bytes, completo: bool) -> dict:
    """O encargo de cada entidade por ramo; com `completo`, também o tarifário social, o modelo de gestão e o balanço da água."""
    livro = Livro(conteudo)
    linhas = livro.linhas(next(f for f in livro.folhas if f.lower().startswith("dados")))
    cab = [re.sub(r"\s+", "", str(c or "")).lower() for c in next(linhas)]

    def coluna(*nomes: str) -> int:
        return next(i for i, c in enumerate(cab) if c in nomes)

    ie, ir, it, ic, iv, ix = coluna("empresa"), coluna("ramoatividade"), coluna("tiposistema"), coluna("codigovariavel", "codigodado"), coluna("variavel"), coluna("valor", "valorregulador")
    out: dict = {r: {} for r in RAMOS}
    extra: dict = {}
    for l in linhas:
        l += [None] * (len(cab) - len(l))
        ramo, nome, texto = l[ir], str(l[ie] or "").strip(), str(l[iv] or "")
        if l[it] != "Baixa" or ramo not in out or not nome:
            continue
        if _ENCARGO.search(texto):
            v = valor(l[ix])
            if v:
                out[ramo][nome] = round(v, 2)
        elif completo:
            e = extra.setdefault(ramo, {}).setdefault(nome, {})
            if _SOCIAL.search(texto):
                e["social"] = valor(l[ix])
            elif re.fullmatch(r"d(AA|AR|RU)002b", str(l[ic])):
                e["modelo"] = str(l[ix] or "").strip()
            elif l[ic] in BALANCO or l[ic] in OUTROS:
                e[(BALANCO | OUTROS)[l[ic]]] = valor(l[ix])
    return {"encargo": out, **({"extra": extra} if completo else {})}


class Indicadores:
    """A interface da aplicação de indicadores da ERSAR."""

    def __init__(self, http: Cliente) -> None:
        self.http = http

    def pedir(self, caminho: str) -> dict:
        return json.loads(self.http.obter(API + caminho).texto)


def ler_indicadores(api: Indicadores) -> dict:
    """{ano, concelhos: {código: {ramo: [[entidade, peso], …]}}, indicadores: [...], valores: {código do indicador: {concelho: [valor, classe]}}}."""
    base = api.pedir("initapp")
    codigo = {c["id"]: c["dico"] for c in base["cities"]}
    out: dict = {"ano": int(base["moments"][0]), "concelhos": {c: {} for c in codigo.values()}, "indicadores": [], "valores": {}}
    for ramo, s in RAMOS.items():
        lista = [x for x in api.pedir(f"get-indicators?service_id={s}&system_id=1")["items"] if x["type_id"] == 1]
        nota = {x["indicator_id"]: x["indicator_description"] for x in api.pedir(f"get_city_values?service_id={s}&system_id=1&city_id=1")["items"]}
        for x in lista:
            itens = api.pedir(f"indicator_ranking?indicator_id={x['id']}&service_id={s}&system_id=1").get("items") or []
            vals: dict[str, list] = {}
            for i in itens:
                c, peso = codigo[i["city_id"]], valor(i["entity_weight"]) or 0
                l = out["concelhos"][c].setdefault(ramo, [])
                if i["entity"] not in [e for e, _ in l]:
                    l.append([i["entity"], peso])
                v = valor(i["value"])
                if v is not None and (c not in vals or peso > vals[c][2]):
                    vals[c] = [v, int(i["classification"]) if str(i.get("classification") or "").isdigit() else 0, peso]
            if not vals:
                continue
            chave = x["code"] if x["code"] not in out["valores"] else f"{x['code']}*"
            out["indicadores"].append({"codigo": chave, "ramo": ramo, "nome": x["name"].strip(), "unidade": x["unit"], "nota": (nota.get(x["id"]) or "").strip()})
            out["valores"][chave] = {c: v[:2] for c, v in vals.items()}
    for r in out["concelhos"].values():
        for l in r.values():
            l.sort(key=lambda e: -e[1])
    return out


def segura(ine: INE, guardados: dict, forcar: bool) -> dict:
    """A percentagem de água segura por ano: o país e cada concelho. Os anos lidos ficam; o último lê-se sempre."""
    ate = datetime.now(timezone.utc).year - 1
    out = dict(guardados)
    for a in range(2014, ate + 1):
        if str(a) in out and not forcar and a < ate - 1:
            continue
        try:
            l = ine.ler(INE_SEGURA, a).get(str(a)) or []
        except ValueError:
            if a < ate:
                raise
            continue                                     # o último ano pode ainda não ter saído
        vals = {m: v for x in l if (m := municipio(x)) and (v := numero(x)) is not None}
        pais = next((numero(x) for x in l if x["geocod"] == "PT"), None)
        if len(vals) > 280:
            out[str(a)] = {"pais": pais, "concelhos": vals}
    return out


def nome_no_ficheiro(entidade: str, concelho: str, encargos: dict[str, float]) -> str | None:
    """A entidade no ficheiro de um ano: a mesma, a que mudou de nome, ou a do próprio concelho, se só houver uma."""
    for n in (entidade, IGUAIS.get(entidade)):
        if n in encargos:
            return n
    l = [n for p in ("CM", "SM", "SMAS", "SMEAS", "SMSB", "Águas") for n in (f"{p} de {concelho}", f"{p} do {concelho}", f"{p} da {concelho}") if n in encargos]
    return l[0] if len(l) == 1 else None


def fecha(x: dict) -> bool:
    """Se o balanço da entidade está completo: o que entra é o que sai, com 5 % de folga."""
    e = x.get("entrada") or 0
    return e > 0 and abs(sum(x.get(k) or 0 for k in BALANCO.values() if k != "entrada") - e) <= e * 0.05


def conferir(d: dict) -> None:
    if len(d["concelhos"]) < 270:
        raise ValueError(f"só {len(d['concelhos'])} concelhos com entidade gestora")
    a = str(d["anoEncargo"])
    for r in RAMOS:
        n = sum(1 for c in d["concelhos"].values() if (c["encargo"].get(r) or {}).get(a))
        if n < 240:
            raise ValueError(f"encargo de {r} em {a}: só {n} concelhos")
    t = d["balanco"]
    soma = sum(v for k, v in t.items() if k != "entrada")
    if abs(soma - t["entrada"]) > t["entrada"] * 0.01:
        raise ValueError(f"o balanço da água não fecha: entram {t['entrada']:.0f}, saem {soma:.0f}")
    if len(d["segura"]) < 8:
        raise ValueError("faltam anos de água segura")


def recolher(forcar: bool = False, ine: INE | None = None, api: Indicadores | None = None, ficheiros: dict[int, bytes] | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
        return False
    http = Cliente(tempo_limite=180)
    if ficheiros is None:
        l = ligacoes(http.obter(PAGINA).texto)
        if not l:
            raise ValueError("Água: a página da ERSAR não tem nenhum ficheiro de dados de base")
        ultimo, ficheiros = max(l), {}
        for a, u in sorted(l.items()):
            if forcar or a == ultimo and a != antes.get("anoEncargo") or str(a) not in antes.get("anos", {}):
                try:
                    ficheiros[a] = http.obter(u).conteudo
                except PedidoInvalido:
                    continue                             # o de 2013 está na página mas não existe
    anos = {a: v for a, v in antes.get("anos", {}).items()}
    extra, ano_e = antes.get("extra", {}), antes.get("anoEncargo", 0)
    for a, b in sorted(ficheiros.items()):
        f = ler_ficheiro(b, a >= max(ano_e, max(ficheiros)))
        anos[str(a)] = f["encargo"]
        if "extra" in f:
            extra, ano_e = f["extra"], a
    i = ler_indicadores(api or Indicadores(http))
    nomes = {c["dico"]: c["name"] for c in (api or Indicadores(http)).pedir("initapp")["cities"]}
    concelhos = {}
    for c, r in i["concelhos"].items():
        e: dict = {"entidades": r, "encargo": {}}
        for ramo, l in r.items():
            serie, quem = {}, {}
            for a, v in anos.items():
                n = nome_no_ficheiro(l[0][0], nomes[c], v[ramo])
                if n:
                    serie[a], quem[a] = v[ramo][n], n
            e["encargo"][ramo] = dict(sorted(serie.items()))
            x = extra.get(ramo, {}).get(quem.get(str(ano_e), ""), {})
            if x.get("social"):
                e.setdefault("social", {})[ramo] = x["social"]
            if x.get("modelo"):
                e.setdefault("modelo", {})[ramo] = x["modelo"]
            if ramo == "AA" and fecha(x):
                e["balanco"] = {k: x.get(k) or 0 for k in BALANCO.values()}
                e["rede"] = {k: x.get(k) for k in OUTROS.values()}
        concelhos[c] = e
    total = {k: round(sum(x.get(k) or 0 for x in extra["AA"].values() if fecha(x))) for k in BALANCO.values()}
    d = {
        "fonte": "Entidade Reguladora dos Serviços de Águas e Resíduos (ERSAR)", "url": "https://www.ersar.pt/pt_setor_grandes-numeros_dados-de-base.html",
        "nota": f"© ERSAR {agora.year}. Todos os direitos reservados.", "fonteSegura": "INE, com dados da ERSAR", "urlSegura": f"https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod={INE_SEGURA}&contexto=bd&selTab=tab2",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "anoEncargo": ano_e, "anoIndicadores": i["ano"], "comTaxasDesde": COM_TAXAS, "entidades": len(extra["AA"]), "balanco": total,
        "indicadores": i["indicadores"], "valores": i["valores"], "concelhos": concelhos, "segura": segura(ine or INE(http), {} if forcar else antes.get("segura", {}), forcar), "anos": anos, "extra": extra,
    }
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
