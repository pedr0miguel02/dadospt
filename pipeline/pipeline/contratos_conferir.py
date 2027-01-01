"""A conferência dos contratos públicos: em cada atualização, os números que o site mostra contam-se outra vez, por outro caminho.

As páginas dos contratos usam ficheiros diferentes (os totais do ano, a lista de cada câmara, os recentes, a análise) e todos têm de dizer o
mesmo. Aqui parte-se da lista dos contratos, um a um, e contam-se de novo os totais, as entidades, as empresas, as câmaras, os dias e os
mandatos. De propósito, não se usam as contas dos outros módulos: um erro delas repetia-se aqui e não se dava por ele.

Se alguma coisa não bater certo, a atualização dos contratos não entra (ver __main__.py e .github/workflows/recolha.yml): o site fica com a
versão anterior, que estava certa, com a data dela à vista, e a recolha seguinte tenta de novo.

Há dois momentos:
- `ficheiro`, quando se lê um ficheiro do IMPIC: conta os contratos e soma os preços no texto do ficheiro, sem o interpretar como as contas
  fazem, e confirma que nada se perdeu pelo caminho;
- `conferir`, no fim de cada recolha: confirma os ficheiros do site uns com os outros e com a lista.

O que não se consegue confirmar é o que a fonte diz: se uma entidade escreveu mal um valor no Portal BASE, o site mostra esse valor.
"""

from __future__ import annotations

import json
import re
import zipfile
from bisect import bisect_left
from collections import Counter, defaultdict
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

ELEICOES = Path(__file__).resolve().parents[2] / "data" / "eleicoes" / "autarquicas.json"
TEXTO = r'"((?:[^"\\]|\\.)*)"'
_REGISTO = re.compile(r'\{"idcontrato"\s*:')
_CAMPOS = {k: re.compile(rf'"{k}"\s*:\s*{TEXTO}') for k in ("dataPublicacao", "tipoprocedimento")}
_PRECO = re.compile(r'"precoContratual"\s*:\s*"?(-?[\d.eE+]+)')
_ENTIDADE = re.compile(rf'"adjudicante"\s*:\s*\[?\s*\{{\s*"nifEntContrato"\s*:\s*(?:{TEXTO}|null)\s*,\s*"descEntContrato"\s*:\s*(?:{TEXTO}|null)')


class NaoBateCerto(ValueError):
    pass


# ---- O ficheiro do IMPIC ----

class Bruto:
    def __init__(self) -> None:
        self.n, self.valor, self.todos = 0, 0.0, 0
        self.ajuste = [0, 0.0]
        self.entidades: dict[str, list] = defaultdict(lambda: [0, 0.0])
        self.nomes: dict[str, Counter] = defaultdict(Counter)


def ler_bruto(caminho: Path, antes_de: str = "", bloco: int = 8 * 1024 * 1024) -> Bruto:
    """Conta os contratos de um ficheiro anual no texto dele. `antes_de`: como em contratos.somar_ano."""
    b = Bruto()

    def um(t: str) -> None:
        b.todos += 1
        pub = (m[1] if (m := _CAMPOS["dataPublicacao"].search(t)) else "")[:10]
        e = _ENTIDADE.search(t)
        nif, nome = (re.sub(r"\D", "", e[1] or ""), json.loads(f'"{e[2] or ""}"').strip()) if e else ("", "")
        if nif and nome:
            b.nomes[nif][" ".join(nome.split())] += 1
        if antes_de and pub >= antes_de:
            return
        v = float(m[1]) if (m := _PRECO.search(t)) else 0.0
        v = v if 0 <= v < 1e12 else 0.0
        b.n, b.valor = b.n + 1, b.valor + v
        if (m := _CAMPOS["tipoprocedimento"].search(t)) and "ajuste direto" in json.loads(f'"{m[1]}"').lower():
            b.ajuste = [b.ajuste[0] + 1, b.ajuste[1] + v]
        x = b.entidades[nif or nome]
        x[0], x[1] = x[0] + 1, x[1] + v

    with zipfile.ZipFile(caminho) as z, z.open(next(x for x in z.namelist() if x.lower().endswith(".json"))) as f:
        resto = b""
        while True:
            lido = f.read(bloco)
            dados = resto + lido
            # Só se decifra até ao último contrato inteiro: o bloco pode acabar a meio de uma letra
            corte = dados.rfind(b'{"idcontrato"') if lido else len(dados)
            if lido and corte <= 0:
                resto = dados
                continue
            t = dados[:corte].decode("utf-8-sig" if dados[:3] == b"\xef\xbb\xbf" else "utf-8")
            resto = dados[corte:]
            inicios = [m.start() for m in _REGISTO.finditer(t)]
            for i, j in zip(inicios, [*inicios[1:], len(t)]):
                um(t[i:j])
            if not lido:
                return b


def ficheiro(b: Bruto, contas, ano: int) -> None:
    """Confirma as contas de um ano (contratos_totais.Totais) com o que se contou no texto do ficheiro."""
    erros = []
    t = contas.total
    for nome, a, c in (("contratos", b.n, t["n"]), ("valor", b.valor, t["valor"]), ("ajustes diretos", b.ajuste[0], t["ajuste_n"]), ("valor dos ajustes diretos", b.ajuste[1], t["ajuste_valor"])):
        if abs(a - c) > max(0.01, 1e-10 * abs(a)):
            erros.append(f"{nome}: {a} no ficheiro, {c} nas contas")
    nossas = {re.sub(r"\D", "", k) or k: c for k, c in contas.entidades.items()}
    for k, (n, v) in b.entidades.items():
        c = nossas.get(k) if k.isdigit() else None
        if k.isdigit() and (not c or c["n"] != n or abs(c["valor"] - v) > max(0.01, 1e-10 * v)):
            erros.append(f"entidade {k}: {n} contratos no ficheiro, {c['n'] if c else 0} nas contas")
    if erros:
        raise NaoBateCerto(f"contratos de {ano}: " + "; ".join(erros[:5]))


# ---- Os ficheiros do site ----

def _pascoa(a: int) -> date:
    """O domingo de Páscoa, pelo algoritmo anónimo gregoriano."""
    g, (c, r) = a % 19, divmod(a, 100)
    h = (19 * g + c - c // 4 - (c - (c + 8) // 25 + 1) // 3 + 15) % 30
    m = (32 + 2 * (c % 4) + 2 * (r // 4) - h - r % 4) % 7
    k = (g + 11 * h + 22 * m) // 451
    mes, dia = divmod(h + m - 7 * k + 114, 31)
    return date(a, mes, dia + 1)


@lru_cache(maxsize=None)
def _feriados(a: int) -> frozenset[date]:
    p = _pascoa(a)
    return frozenset({p, p - timedelta(2), p + timedelta(60)} | {date(a, *x) for x in ((1, 1), (4, 25), (5, 1), (6, 10), (8, 15), (10, 5), (11, 1), (12, 1), (12, 8), (12, 25))})


@lru_cache(maxsize=None)
def _vinte_dias_uteis(dia: str) -> str:
    d, n = date.fromisoformat(dia), 0
    while n < 20:
        d += timedelta(1)
        n += d.weekday() < 5 and d not in _feriados(d.year)
    return d.isoformat()


def _mais(dia: str, dias: int) -> str:
    return (date.fromisoformat(dia) + timedelta(dias)).isoformat()


class Conferencia:
    def __init__(self, pasta: Path) -> None:
        self.pasta, self.erros, self.feitas = pasta, [], Counter()
        # Contrato a contrato: número → (publicação, assinatura, valor, NIF da entidade, ano do ficheiro)
        self.lista: dict[str, tuple] = {}

    def ler(self, nome: str) -> dict:
        f = self.pasta / nome
        return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}

    def igual(self, grupo: str, onde: str, site, conta, folga: float = 0) -> None:
        """Regista se os dois números (ou as duas listas de números) são iguais, com a folga dos arredondamentos."""
        self.feitas[grupo] += 1
        a, b = (list(x) if isinstance(x, (list, tuple)) else [x] for x in (site, conta))
        certo = len(a) == len(b) and all(abs(x - y) <= folga if isinstance(x, (int, float)) and isinstance(y, (int, float)) else x == y for x, y in zip(a, b))
        if not certo:
            self.erros.append(f"{grupo}: {onde}: o site diz {str(site)[:80]}, a lista dá {str(conta)[:80]}")

    # -- A lista --

    def juntar_lista(self) -> None:
        """Os contratos guardados um a um: base-*.json, do ficheiro, e dia-*.json, do portal."""
        novos = self.ler("novos.json")
        totais_ate = (self.ler("contratos.json").get("ate") or "")[:10]
        lupa = self.ler("lupa.json")
        analise_ate = (lupa.get("publicados_ate") or "")[:10]
        ultimo = max((a["ano"] for a in lupa.get("anos") or []), default=0)
        self.janela = (ultimo - 2, ultimo)
        zero = lambda: [0, 0.0, 0, 0.0]  # noqa: E731
        self.t: dict[int, list] = defaultdict(zero)
        self.por: dict[str, dict[int, dict[str, list]]] = {k: defaultdict(lambda: defaultdict(zero)) for k in ("procedimentos", "tipos", "cpv", "entidades", "empresas")}
        self.dias: dict[str, list] = defaultdict(lambda: [0, 0])
        self.maior: dict[int, list] = defaultdict(list)
        self.analise: dict[int, list] = defaultdict(lambda: [0, defaultdict(lambda: [0, 0.0])])
        self.ent: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
        self.ano_ent: dict[tuple[str, int], list] = defaultdict(zero)
        self.par: dict[tuple[str, str], list] = defaultdict(lambda: [0, 0.0])
        self.conc: dict[str, dict[str, int]] = defaultdict(dict)
        self.proc: dict[tuple[str, str], list] = {}
        self.anos = set()
        self.do_portal: Counter = Counter()  # os contratos de cada ano que só se leram no portal

        def total(ano: int, i: str, pub: str, cel: str, v: float, proc: str, tipos: list[str], ent: str, venc: list[str | None], cpv: str) -> None:
            if i in self.lista:
                self.erros.append(f"lista: o contrato {i} está guardado duas vezes")
                return
            self.lista[i] = (pub, cel, v, ent, ano)
            self.dias[pub][0] += 1
            self.dias[pub][1] += round(v)
            aj = "ajuste direto" in proc.lower()

            def soma(x: list, valor: float) -> None:
                x[0], x[1] = x[0] + 1, x[1] + valor
                if aj:
                    x[2], x[3] = x[2] + 1, x[3] + valor

            soma(self.t[ano], v)
            soma(self.por["procedimentos"][ano][proc or "Sem indicação"], v)
            for x in tipos or ["Sem indicação"]:
                soma(self.por["tipos"][ano][x], v / max(1, len(tipos)))
            if cpv[:2].isdigit():
                soma(self.por["cpv"][ano][cpv[:2]], v)
            soma(self.por["entidades"][ano][ent], v)
            for x in venc:
                if x:
                    soma(self.por["empresas"][ano][x], v / len(venc))
            self.maior[ano].append((v, i))

        for f in sorted(self.pasta.glob("base-20*.json")):
            d = json.loads(f.read_text(encoding="utf-8"))
            self.anos.add(d["ano"])
            nomes, textos = d["nomes"], d["textos"]
            for r in d["contratos"]:
                quem = nomes[r[10]] if r[10] >= 0 else ["", ""]
                total(d["ano"], r[0], r[1], r[2], r[3], textos[r[4]], [x for x in textos[r[5]].split("|") if x], quem[0] or quem[1], [(nomes[i][0] or nomes[i][1]) if i >= 0 else None for i in r[11]], r[12])
                self._analisar(d["ano"], r, nomes, textos, r[1])
        depois = novos.get("depois_de") or ""
        for f in sorted(self.pasta.glob("dia-20*.json")):
            d = json.loads(f.read_text(encoding="utf-8"))
            if not depois < d["dia"] <= max(totais_ate, analise_ate):
                continue
            for r in d["totais"]:
                if r[0] not in self.lista and d["dia"] <= totais_ate:
                    self.do_portal[int((r[2] or r[1])[:4])] += 1
                    total(int((r[2] or r[1])[:4]), r[0], r[1], r[2], r[3], r[4], [x.strip() for x in r[5]], r[6] or r[7], [(x[0] if re.fullmatch(r"\d{9}", x[0] or "") else x[1]) if isinstance(x, list) else None for x in r[8]], r[9])
            if d["dia"] <= analise_ate:
                for r in d["fichas"]:
                    self._analisar(int((r[2] or d["dia"])[:4]), r, d["nomes"], d["textos"], d["dia"])

    def _analisar(self, ano: int, r: list, nomes: list, textos: list, pub: str) -> None:
        """As contas de cada entidade nos três anos da análise."""
        cel, v, proc, fund = r[2], r[3], textos[r[4]].lower(), textos[r[7]]
        g = "a" if "ajuste direto" in proc else "c" if "consulta pr" in proc else "p" if "concurso" in proc else "q" if "acordo-quadro" in proc else "o"
        a = self.analise[ano]
        a[0] += 1
        a[1][g][0] += 1
        a[1][g][1] += v
        ent = nomes[r[10]][0] if r[10] >= 0 else ""
        dia = cel or pub
        if not ent or not all(self.janela[0] <= x <= self.janela[1] for x in (ano, int(dia[:4]))):
            return
        x = self.ent[ent]
        x["t"][0], x["t"][1] = x["t"][0] + 1, x["t"][1] + v
        y = self.ano_ent[(ent, int(dia[:4]))]
        y[0], y[1] = y[0] + 1, y[1] + v
        if g in "ac":
            x["sem"][1] += v
        if g == "a":
            y[2], y[3] = y[2] + 1, y[3] + v
        if len(r[11]) == 1 and r[11][0] >= 0 and nomes[r[11][0]][0]:
            z = self.par[(ent, nomes[r[11][0]][0])]
            z[0], z[1] = z[0] + 1, z[1] + v
        quantos, publico = max(0, r[16][0]), "concurso público" in proc
        if publico and quantos and r[6]:
            self.conc[ent][r[6]] = max(quantos, self.conc[ent].get(r[6], 0))
        if r[13] > 0 and v > 0 and 0.02 <= r[13] / v <= 3:
            x["f"][0] += r[13] / v > 1.0005
            x["f"][1] += 1
        if cel and pub >= cel:
            x["pz"][0] += pub > _vinte_dias_uteis(cel)
            x["pz"][1] += 1
        if g == "a" and re.match(r"Artigo 24\.º(-[A-Za-z])?,? ?(n\.º \d+, ?)?alínea c\)", fund):
            x["ur"][1] += v

    # -- As comparações --

    def totais(self) -> None:
        d, f = self.ler("contratos.json"), self.ler("totais-ficheiro.json")
        cam = self.ler("camaras.json").get("camaras") or {}
        for a in d["anos"]:
            ano, eur = a["ano"], lambda x: 0.02 + 1e-10 * abs(x)
            self.igual("totais", f"{ano}, soma dos procedimentos", [sum(x["n"] for x in a["procedimentos"])], [a["n"]])
            self.igual("totais", f"{ano}, valor dos procedimentos", sum(x["valor"] for x in a["procedimentos"]), a["valor"], 0.01 * len(a["procedimentos"]) + eur(a["valor"]))
            self.igual("totais", f"{ano}, valor dos tipos", sum(x["valor"] for x in a["tipos"]), a["valor"], 0.01 * len(a["tipos"]) + eur(a["valor"]))
            self.igual("totais", f"{ano}, ajustes diretos", [sum(x["n"] for x in a["procedimentos"] if "ajuste direto" in x["nome"].lower())], [a["ajuste_n"]])
            if ano < min(self.anos) or ano not in self.t:
                g = ((f.get("anos") or {}).get(str(ano)) or {})
                if g:
                    tarde = {r[0]: r for r in g.get("tardios") or []}
                    self.igual("totais", f"{ano}, contratos", a["n"], g["total"][0] + len(tarde))
                    self.igual("totais", f"{ano}, valor", a["valor"], g["total"][1] + sum(r[3] for r in tarde.values()), eur(a["valor"]))
                continue
            t = self.t[ano]
            self.igual("totais", f"{ano}, contratos e ajustes diretos", [a["n"], a["ajuste_n"]], [t[0], t[2]])
            self.igual("totais", f"{ano}, valor", [a["valor"], a["ajuste_valor"]], [t[1], t[3]], 1)
            for campo in ("procedimentos", "tipos"):
                for x in a[campo]:
                    c = self.por[campo][ano].get(x["nome"]) or [0, 0]
                    self.igual("totais", f"{ano}, {x['nome']}", [x["n"], x["valor"]], c[:2], 1)
            for k, x in a["cpv"].items():
                self.igual("totais", f"{ano}, CPV {k}", x, self.por["cpv"][ano].get(k, [0, 0])[:2], 1)
            for campo in ("entidades", "empresas") if a.get("topo_ate") is None else ():
                suas = self.por[campo][ano]
                for x in a[campo]:
                    c = suas.get(x["nif"] or x["nome"])
                    if x["nif"] and c:  # um fornecedor de outro país pode estar escrito de duas maneiras
                        self.igual(campo, f"{ano}, {x['nome']}", [x["n"], x["valor"]], c[:2], 1)
                ultimo = min(x["valor"] for x in a[campo])
                no_site = {x["nif"] for x in a[campo]}
                fora = [k for k, c in suas.items() if k.isdigit() and len(k) == 9 and k not in no_site and c[1] > ultimo + 1]
                self.igual(campo, f"{ano}, de fora da lista das maiores", fora[:3], [])
            grandes = [v for v, _ in sorted(self.maior[ano], reverse=True)[: len(a["maiores"])]]
            self.igual("totais", f"{ano}, maiores contratos", [x["valor"] for x in a["maiores"]], grandes, 0.01)
            # As câmaras reconhecem-se aqui pelo NIF, e não pelo nome
            suas = {k: c for k, c in self.por["entidades"][ano].items() if k in cam}
            self.igual("câmaras", f"{ano}, todas", [sum(x["n"] for x in a["municipios"]), len(a["municipios"])], [sum(c[0] for c in suas.values()), len(suas)])
            self.igual("câmaras", f"{ano}, valor", sum(x["valor"] for x in a["municipios"]), sum(c[1] for c in suas.values()), 5)
        datas = {"contratos.json": d.get("ate"), "novos.json": self.ler("novos.json").get("ate"), "recentes.json": self.ler("recentes.json").get("ate")}
        if datas["novos.json"]:
            self.igual("datas", "último dia dos totais", d.get("ate"), max(datas["novos.json"], f.get("ate") or ""))

    def camaras(self) -> None:
        """A lista de cada câmara com os totais do ano e com a lista geral; os mandatos com a lista da câmara."""
        indice, novas = self.ler("camaras.json"), self.ler("camaras-novos.json")
        anos = {a["ano"]: a for a in self.ler("contratos.json")["anos"]}
        soma: dict[int, list] = defaultdict(lambda: [0, 0])
        # Um contrato sem data de assinatura conta no ano do ficheiro em que veio, que pode não ser o da publicação
        sem_data = [0, 0]
        delas: dict[str, dict[str, list]] = {}
        for nif in indice.get("camaras") or {}:
            x: dict[str, list] = {}
            for d in (self.ler(f"camara-{nif}-antes.json"), self.ler(f"camara-{nif}.json"), (novas.get("camaras") or {}).get(nif) or {}):
                for c in d.get("contratos") or []:
                    x[c[0]] = [*c[:3], d["nomes"][c[3]] if c[3] >= 0 else None, *c[4:]]
            delas[nif] = x
            for c in x.values():
                s = soma[int((c[2] or c[1])[:4])]
                s[0], s[1] = s[0] + 1, s[1] + c[4]
                if not c[2]:
                    sem_data = [sem_data[0] + 1, sem_data[1] + c[4]]
        por_nif: dict[str, set[str]] = defaultdict(set)
        ate = novas.get("ate") or ""
        for i, (pub, _, v, ent, ano) in self.lista.items():
            if ent in delas and ano >= min(self.anos) and pub <= ate:
                por_nif[ent].add(i)
                if i in delas[ent] and delas[ent][i][4] != round(v):
                    self.igual("câmaras", f"contrato {i}", delas[ent][i][4], round(v), 1)
        for nif, x in delas.items():
            seus = {i for i, c in x.items() if (int(c[2][:4]) >= min(self.anos) if c[2] else i in por_nif[nif])}
            self.igual("câmaras", f"{indice['camaras'][nif]}, contratos", len(seus), len(por_nif[nif]))
            if seus != por_nif[nif]:
                self.igual("câmaras", f"{indice['camaras'][nif]}, contratos que não são os mesmos", sorted(seus ^ por_nif[nif])[:3], [])
        for ano, a in anos.items():
            if str(ano) in (indice.get("anos") or {}):
                self.igual("câmaras", f"{ano}, soma das listas", [sum(x["n"] for x in a["municipios"])], [soma[ano][0]], sem_data[0])
                self.igual("câmaras", f"{ano}, valor das listas", sum(x["valor"] for x in a["municipios"]), soma[ano][1], 1 + 0.6 * soma[ano][0] + sem_data[1])
        self._mandatos(delas, indice["camaras"])

    def _mandatos(self, delas: dict[str, dict[str, list]], nomes: dict[str, str]) -> None:
        from .contratos_mandatos import codigos  # só para saber o código do concelho de cada NIF

        m, e, k = self.ler("mudancas.json"), self.ler("eleicoes-camaras.json"), self.ler("mercado-camaras.json")
        if not m.get("mandatos"):
            return
        posses = [(_mais(x["data"], 30), x["data"][:4]) for x in sorted(json.loads(ELEICOES.read_text(encoding="utf-8"))["eleicoes"], key=lambda x: x["data"]) if x["data"] >= "2009"]
        mercado = 0
        for nif, cod in codigos(nomes).items():
            conta: dict[str, list] = defaultdict(lambda: [0, 0, 0, 0, 0])
            for c in delas[nif].values():
                dia = c[2] or c[1]
                seu = [a for p, a in posses if p <= dia]
                if not seu:
                    continue
                x = conta[seu[-1]]
                x[0], x[1] = x[0] + 1, x[1] + c[4]
                x[2] += c[4] if c[5] in ("a", "c") else 0
                if c[2] and c[1] >= c[2]:
                    x[3], x[4] = x[3] + (c[1] > _vinte_dias_uteis(c[2])), x[4] + 1
                mercado += c[3] is not None
            for ano, x in (m["mandatos"].get(cod) or {}).items():
                self.igual("mandatos", f"{nomes[nif]}, {ano}", [x["n"], x["valor"], x["sem"], *x["tarde"]], conta[ano], 1)
            dias = sorted(c[2] or c[1] for c in delas[nif].values())
            for a, periodos in zip(e.get("anos") or [], ((e.get("camaras") or {}).get(cod) or {}).get("t") or []):
                inicio = _mais(e["eleicoes"].get(str(a), f"{a}-10-01"), -180)
                certos = [bisect_left(dias, _mais(inicio, 30 * (j + 1))) - bisect_left(dias, _mais(inicio, 30 * j)) for j in range(len(periodos))]
                self.igual("mandatos", f"{nomes[nif]}, à volta de {a}", [x for x in periodos if x is not None], [y for x, y in zip(periodos, certos) if x is not None])
        self.igual("mandatos", "contratos com empresas", sum(v for z in (k.get("mercado") or {}).values() for v in z.values()), mercado)

    def recentes(self) -> None:
        r = self.ler("recentes.json")
        por_dia: dict[str, list] = defaultdict(lambda: [0, 0])
        vistos = Counter(c[0] for c in r.get("contratos") or [])
        self.igual("recentes", "contratos repetidos", [i for i, n in vistos.items() if n > 1][:3], [])
        for c in r.get("contratos") or []:
            x = por_dia[c[1]]
            x[0], x[1] = x[0] + 1, x[1] + c[5]
            if c[0] in self.lista:
                pub, cel, v, ent, _ = self.lista[c[0]]
                certo = c[1] == pub and (c[2] or "") == (cel or "") and abs(c[5] - v) <= 0.51 and (not r["nomes"][c[3]][0] or r["nomes"][c[3]][0] == ent)
                if not certo:
                    self.igual("recentes", f"contrato {c[0]}", [c[1], c[2], c[5], r["nomes"][c[3]][0]], [pub, cel, v, ent])
        antigos = Counter(c[1] for c in r.get("contratos") or [] if int((c[2] or c[1])[:4]) < min(self.anos or {0}))
        for dia, n, v in r.get("dias") or []:
            self.igual("recentes", f"{dia}, lista", [n, v], por_dia[dia])
            if dia <= (self.ler_ate() or dia) and not (r.get("faltam") or {}).get(dia):
                # Os contratos assinados antes dos três anos estão nos recentes mas não na lista geral
                self.igual("recentes", f"{dia}, contratos publicados", n - antigos[dia], self.dias[dia][0] - sum(1 for _ in self._antigos_do_dia(dia)))

    def ler_ate(self) -> str:
        if not hasattr(self, "_ate"):
            self._ate = (self.ler("contratos.json").get("ate") or "")[:10]
        return self._ate

    def _antigos_do_dia(self, dia: str):
        if not hasattr(self, "_velhos"):
            self._velhos: dict[str, list[str]] = defaultdict(list)
            for i, (pub, _, _, _, ano) in self.lista.items():
                if ano < min(self.anos or {0}):
                    self._velhos[pub].append(i)
        return self._velhos.get(dia, [])

    def natal(self) -> None:
        d = self.ler("natal.json")
        self.igual("natal", "contratos repetidos", [i for i, n in Counter(c[0] for c in d.get("contratos") or []).items() if n > 1][:3], [])
        for c in d.get("contratos") or []:
            self.feitas["natal"] += 1
            if c[0] in self.lista:
                pub, cel, v, ent, _ = self.lista[c[0]]
                if c[1] != pub or abs(c[7] - v) > 0.51 or (d["nomes"][c[5]][0] and ent.isdigit() and not d["nomes"][c[5]][0].endswith(ent)):
                    self.igual("natal", f"contrato {c[0]}", [c[1], c[7], d["nomes"][c[5]][0]], [pub, v, ent])

    def analise_(self) -> None:
        d, e, s = self.ler("lupa.json"), self.ler("lupa-entidades.json").get("entidades") or {}, self.ler("fundo.json").get("e") or {}
        totais = {a["ano"]: a for a in self.ler("contratos.json")["anos"]}
        for a in d.get("anos") or []:
            ano = a["ano"]
            if self.janela[0] <= ano <= self.janela[1]:
                n, g = self.analise[ano]
                self.igual("análise", f"{ano}, contratos", a["n"], n)
                for k, x in a["grupos"].items():
                    self.igual("análise", f"{ano}, grupo {k}", x, g[k], 1)
            elif ano in totais:
                # Os contratos de anos antigos que se publicaram tarde só entram na análise quando esse ano se voltar a ler
                tarde = len((((self.ler("totais-ficheiro.json").get("anos") or {}).get(str(ano))) or {}).get("tardios") or []) + self.do_portal[ano]
                self.igual("análise", f"{ano}, contratos", a["n"], totais[ano]["n"], tarde)
            self.igual("análise", f"{ano}, soma dos grupos", sum(x[0] for x in a["grupos"].values()), a["n"])
        for nif, x in e.items():
            if not nif.isdigit():
                continue
            c = self.ent[nif]
            self.igual("fichas", f"{x['n']}, contratos", x["t"], c["t"], 1.5)
            self.igual("fichas", f"{x['n']}, sem concurso", sum(v[1] for k, v in x["g"].items() if k in "ac"), c["sem"][1], 2)
            self.igual("fichas", f"{x['n']}, só um concorrente", x["c"], [sum(q == 1 for q in self.conc[nif].values()), len(self.conc[nif])])
            self.igual("fichas", f"{x['n']}, preço final", x["f"], c["f"])
            for ano, *y in x["a"]:
                self.igual("fichas", f"{x['n']}, {ano}", y, self.ano_ent[(nif, ano)], 1.5)
            if nif in s:
                self.igual("fichas", f"{x['n']}, publicados tarde", s[nif]["pz"], c["pz"])
                self.igual("fichas", f"{x['n']}, urgência", s[nif]["ur"][0], c["ur"][1], 1.5)
        rede = self.ler("rede.json").get("todos") or {}
        if rede:
            for i, j, n, v in rede["l"]:
                if not (rede["m"][j][0] or "").isdigit():
                    continue  # um fornecedor de outro país pode estar escrito de duas maneiras
                self.igual("rede", f"{rede['e'][i][1]} e {rede['m'][j][1]}", [n, v], self.par[(rede["e"][i][0], rede["m"][j][0])], 1.5)

    def concursos(self) -> None:
        d = self.ler("concursos.json")
        self.igual("concursos", "repetidos", [i for i, n in Counter((c["n"], json.dumps(c["e"])) for c in d.get("abertos") or []).items() if n > 1][:3], [])
        for a in d.get("anos") or []:
            self.igual("concursos", f"{a['ano']}, soma dos tipos", sum(a["tipos"].values()), a["n"])
        self.igual("concursos", "publicados depois do último dia", [c["n"] for c in d.get("abertos") or [] if c["p"] > d["ate"]][:3], [])

    def alteracoes(self) -> None:
        d = self.ler("alteracoes.json")
        if not d:
            return
        z, ate = d["doze"], d["ate"]
        self.igual("alterações", "doze meses, sobem, descem, ficam e em dúvida", z["sobe"] + z["desce"] + z["igual"] + z["duvida"], z["n"])
        meses: dict[str, list] = defaultdict(lambda: [0, 0.0, 0.0])
        doze, soma, sobem, contratos = 0, [0.0, 0.0], 0, set()
        lista = Counter()
        for t, q in d["trimestres"]:
            linhas = self.ler(f"alteracoes-{t}.json").get("linhas") or []
            self.igual("alterações", f"{t}", q, len(linhas))
            for x in linhas:
                lista[x[1]] += 1
                # As contas da página vão até ao último dia do ficheiro do IMPIC; a lista pode ir mais longe
                if x[1] > ate:
                    continue
                m, dif = meses[x[1][:7]], 0.0 if x[17] else x[8] - x[7]
                m[0], m[1], m[2] = m[0] + 1, m[1] + max(dif, 0), m[2] + min(dif, 0)
                if x[1] >= d["desde"]:
                    doze += 1
                    contratos.add(x[0])
                    sobem += dif > 0
                    soma = [soma[0] + max(dif, 0), soma[1] + min(dif, 0)]
        self.igual("alterações", "doze meses", [z["n"], z["contratos"], z["sobe"]], [doze, len(contratos), sobem])
        self.igual("alterações", "doze meses, valor", [z["mais"], z["menos"]], soma, 1)
        for mes, *y in d["meses"]:
            self.igual("alterações", mes, y, meses[mes], 1)
        registos = self.ler("alteracoes-registos.json")
        if registos:
            por_ano, por_dia, quais = Counter(), Counter(), defaultdict(set)
            for i, pub, *_ in registos["registos"]:
                if pub <= registos["ficheiro_ate"]:
                    por_ano[pub[:4]] += 1
                    quais[pub[:4]].add(i)
                por_dia[pub] += 1
            for x in d["anos"]:
                self.igual("alterações", f"registos de {x['ano']}", [x["n"], x["contratos"]], [por_ano[str(x["ano"])], len(quais[str(x["ano"])])])
            faltam = [dia for dia, q in por_dia.items() if "2024" <= dia <= registos["completo_ate"] and lista[dia] != q]
            if not d.get("sem_contrato"):
                self.igual("alterações", "dias com registos por mostrar", faltam[:3], [])

    def nomes(self) -> None:
        """A mesma entidade com o mesmo nome em todas as páginas."""
        site: dict[str, dict[str, str]] = defaultdict(dict)
        for a in self.ler("contratos.json")["anos"][-3:]:
            for x in a["entidades"]:
                if x["nif"]:
                    site[x["nif"]][f"totais de {a['ano']}"] = x["nome"]
        for nif, x in (self.ler("lupa-entidades.json").get("entidades") or {}).items():
            if nif in site:
                site[nif]["ficha"] = x["n"]
        from .contratos_nomes import _partilhadas, parecidos

        for nif, x in site.items():
            todos = [*x.values()]
            maus = [y for y in todos if not parecidos(y, todos[-1]) and not _partilhadas(y, todos[-1])]
            self.igual("nomes", f"{nif}: {x}", maus, [])


def conferir(pasta: Path) -> Conferencia:
    c = Conferencia(pasta)
    c.juntar_lista()
    for parte in (c.totais, c.camaras, c.recentes, c.natal, c.analise_, c.concursos, c.alteracoes, c.nomes):
        try:
            parte()
        except (KeyError, IndexError, TypeError, ValueError, AttributeError) as e:  # um ficheiro com outra forma também não pode entrar
            c.erros.append(f"{parte.__name__}: {type(e).__name__}: {e}")
    return c


def reparar(pasta: Path) -> None:
    """Faz de novo todas as contas a partir dos contratos guardados um a um."""
    from . import contratos_camaras, contratos_lupa, contratos_mandatos, contratos_totais

    contratos_totais.completar(pasta)
    contratos_camaras.completar(pasta)
    contratos_lupa.analisar(pasta, forcar=True)
    contratos_mandatos.gravar(pasta)


def conferir_e_reparar(pasta: Path) -> bool:
    """Confere; se algum número não bater certo, refaz as contas e confere outra vez. Devolve se a atualização pode entrar."""
    for tentativa in (1, 2):
        try:
            c = conferir(pasta)
            erros = c.erros
        except (KeyError, IndexError, TypeError, ValueError, AttributeError, OSError) as e:
            erros = [f"{type(e).__name__}: {e}"]
        if not erros:
            print(f"Contratos conferidos: {len(c.lista)} contratos e {sum(c.feitas.values())} números do site, todos certos.")
            return True
        print(f"Contratos: {len(erros)} números não batem certo{' depois de refazer as contas' if tentativa == 2 else ''}.")
        for e in erros[:20]:
            print(f"  {e[:300]}")
        if tentativa == 1:
            reparar(pasta)
    return False
