"""Os filtros de cada indicador do INE com página própria (sexo, grupo etário, tipo, região…), tal como o INE os publica, com o
último valor de cada categoria. Grava data/filtros/ine.json; a página do indicador mostra os filtros e lê as séries no INE
(web/components/filtros/EvolucaoFiltros.tsx)."""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from pathlib import Path

import yaml

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = RAIZ / "catalogo" / "series.yaml"
SAIDA = RAIZ / "data" / "filtros" / "ine.json"
DESTINOS = {"metadados": "https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp", "valores": "https://www.ine.pt/ine/json_indicador/pindica.jsp"}
MAX_VALORES = 60


def _leitor(cliente: Cliente) -> Callable[[str, dict], dict]:
    def ler(tipo: str, params: dict) -> dict:
        return json.loads(cliente.obter(DESTINOS[tipo], params=params, tamanho_maximo=40_000_000).texto)[0]
    return ler


def limpar(nome: str) -> str:
    """«Grupo etário (Por ciclos de vida)» → «Grupo etário»; «Atividade económica (CAE Rev. 3)» → «Atividade económica»."""
    return re.sub(r"\s*\(.*$", "", nome).strip()


def _dimensoes(meta: dict) -> dict[int, dict]:
    dims = {int(x["dim_num"]): {"nome": x["abrv"], "cats": []} for x in meta["Dimensoes"]["Descricao_Dim"]}
    for bloco in meta["Dimensoes"]["Categoria_Dim"]:
        for chave, lista in bloco.items():
            m = re.fullmatch(r"Dim_Num\d+_(.+)", chave)
            for c in lista:
                bruto = str(c.get("categ_cod") or "").strip()
                cod = m[1] if m and m[1] != bruto and m[1] == re.sub(r"[.\s]", "", bruto) else bruto
                n = int(c["dim_num"])
                if n in dims and cod and all(x[0] != cod for x in dims[n]["cats"]):
                    dims[n]["cats"].append([cod, str(c["categ_dsg"]).strip(), int(c.get("categ_nivel") or 1), float(c.get("categ_ord") or 0)])
    for d in dims.values():
        d["cats"].sort(key=lambda c: c[3])
    return dims


def _base(num: int, cats: list[list], pedida: str | None) -> str:
    cods = [c[0] for c in cats]
    if pedida and pedida.split(",")[0] in cods:
        return pedida.split(",")[0]
    if num == 2 and "PT" in cods:
        return "PT"
    if "T" in cods:
        return "T"
    nivel = min(c[2] for c in cats)
    return next(c[0] for c in cats if c[2] == nivel)


def filtros_de(ler: Callable[[str, dict], dict], varcd: str, pedidas: dict[str, str]) -> dict | None:
    dims = _dimensoes(ler("metadados", {"varcd": varcd, "lang": "PT"}))
    periodos = dims.pop(1)["cats"]
    base = {n: _base(n, d["cats"], pedidas.get(f"Dim{n}")) for n, d in dims.items() if d["cats"]}
    saida: dict = {"varcd": varcd, "base": {str(n): c for n, c in base.items()}, "filtros": []}
    for n, d in dims.items():
        if len(d["cats"]) < 2:
            continue
        # Outro município ou outra região: a lista é grande e a página lê-a no INE quando for precisa
        if n == 2 and any(c[0] == "PT" for c in d["cats"]):
            saida["territorio"] = len(d["cats"])
            continue
        nivel = min(c[2] for c in d["cats"])
        cats = [[c[0], c[1], c[2] - nivel] for c in d["cats"]]
        f: dict = {"num": n, "nome": limpar(d["nome"]), "categorias": cats}
        for p in [c[0] for c in sorted(periodos, key=lambda c: c[3], reverse=True)][:3]:
            pedido = {"op": "2", "varcd": varcd, "lang": "PT", "Dim1": p, **{f"Dim{k}": v for k, v in base.items() if k != n}}
            if len(cats) <= MAX_VALORES:
                pedido[f"Dim{n}"] = ",".join(c[0] for c in cats)
            linhas = [x for lista in (ler("valores", pedido).get("Dados") or {}).values() for x in lista]
            v = {}
            for x in linhas:
                try:
                    v[re.sub(r"[.\s]", "", str(x.get(f"dim_{n}", "")))] = float(str(x.get("valor")).replace(",", "."))
                except ValueError:
                    continue
            valores = [v.get(re.sub(r"[.\s]", "", c[0])) for c in cats]
            if sum(x is not None for x in valores) > 1:
                f["periodo"], f["valores"] = p, valores
                break
        saida["filtros"].append(f)
    return saida if saida["filtros"] or "territorio" in saida else None


def atualizar(ler: Callable[[str, dict], dict] | None = None) -> bool:
    ler = ler or _leitor(Cliente(tempo_limite=60))
    series = {s["id"]: s for s in yaml.safe_load(CATALOGO.read_text(encoding="utf-8"))["series"]}
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    saida, falhas = {}, []
    for s in series.values():
        if not s.get("slug") or s.get("por_confirmar"):
            continue
        base = s
        if s["fonte"]["adaptador"] == "derivada":
            base = next((series[i] for i in reversed(s["fonte"]["parametros"].get("series", [])) if i in series and series[i]["fonte"]["adaptador"] == "ine"), None)
        if not base or base["fonte"]["adaptador"] != "ine":
            continue
        p = base["fonte"]["parametros"]
        try:
            f = filtros_de(ler, p["varcd"], p.get("dimensoes") or {})
        except Exception as e:  # noqa: BLE001 - fica o que havia
            falhas.append(f"{s['slug']}: {type(e).__name__} {e}"[:160])
            f = antes.get(s["slug"])
        if f:
            saida[s["slug"]] = f
        if len(falhas) > 25:  # o INE não está a responder: não se insiste
            saida = {**antes, **saida}
            break
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dict(sorted(saida.items())), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Filtros do INE: {len(saida)} indicadores, {sum(len(v['filtros']) for v in saida.values())} filtros; {len(falhas)} falhas.")
    for f in falhas[:30]:
        print("  ", f)
    return saida != antes
