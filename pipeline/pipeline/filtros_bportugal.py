"""Os filtros dos indicadores do Banco de Portugal com página própria: as outras séries do mesmo quadro que só diferem numa dimensão
(o prazo, a finalidade, o país, o setor…), com o último valor. Grava data/filtros/bportugal.json."""

from __future__ import annotations

import json
from pathlib import Path

import yaml

from .adapters import bpstat
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = RAIZ / "catalogo" / "series.yaml"
SAIDA = RAIZ / "data" / "filtros" / "bportugal.json"
URL = "https://bpstat.bportugal.pt/data/v1"
# As dimensões que dividem o indicador (as outras dizem o que ele é: unidade, métrica, tipo de informação…)
DIMENSOES = {"8": None, "15": "Valor do empréstimo", "17": "Finalidade", "25": "Instrumento", "43": "Fixação da taxa", "46": "Prazo", "52": "Atividade económica",
             "54": "De quem", "59": "País", "48": None}
MAX_PAGINAS = 90


def _serie(cliente: Cliente, sid: str) -> dict:
    return json.loads(cliente.obter(f"{URL}/series/", params={"lang": "PT", "series_ids": sid}).texto)[0]


def irmas(cliente: Cliente, s: dict) -> tuple[dict, list[dict]]:
    """Todas as séries do quadro, com as categorias e o último valor de cada uma."""
    dominio, quadro = s["domain_ids"][0], s["dataset_id"]
    nomes: dict[str, dict[str, str]] = {}
    lista: list[dict] = []
    for pagina in range(1, MAX_PAGINAS + 1):
        j = json.loads(cliente.obter(f"{URL}/domains/{dominio}/datasets/{quadro}/", params={"lang": "PT", "obs_last_n": "1", "page": str(pagina)}, tamanho_maximo=30_000_000).texto)
        for d, x in j["dimension"].items():
            nomes.setdefault(d, {}).update({str(k): v for k, v in x["category"].get("label", {}).items()})
        for e in j["extension"]["series"]:
            lista.append({"id": e["id"], "cats": {str(c["dimension_id"]): str(c["category_id"]) for c in e["dimension_category"]}, "titulo": e.get("label", "")})
        if not j["extension"].get("next_page"):
            break
    return nomes, lista


def filtros_de(cliente: Cliente, sid: str) -> dict | None:
    s = _serie(cliente, sid)
    base = {str(c["dimension_id"]): str(c["category_id"]) for c in s["dimension_category"]}
    nomes, lista = irmas(cliente, s)
    filtros = []
    for dim, nome in DIMENSOES.items():
        if not nome or dim not in base:
            continue
        resto = {k: v for k, v in base.items() if k != dim}
        cats = [[base[dim], nomes.get(dim, {}).get(base[dim], "Total"), str(s["id"])]]
        for o in lista:
            if o["cats"].get(dim) != base[dim] and {k: v for k, v in o["cats"].items() if k != dim} == resto:
                n = nomes.get(dim, {}).get(o["cats"][dim])
                if n and all(c[0] != o["cats"][dim] for c in cats):
                    cats.append([o["cats"][dim], n, str(o["id"])])
        if len(cats) > 1:
            cats[1:] = sorted(cats[1:], key=lambda c: c[1])
            filtros.append({"id": dim, "nome": nome, "categorias": cats})
    return {"dominio": s["domain_ids"][0], "quadro": s["dataset_id"], "filtros": filtros} if filtros else None


def periodo(dia: str, freq: str) -> str | None:
    """«2026-06-30» → «2026-06», «2026-Q2», «2026» ou o próprio dia, conforme a frequência da página."""
    a, m = dia[:4], int(dia[5:7])
    if freq == "mensal":
        return dia[:7]
    if freq == "trimestral":
        return f"{a}-Q{m // 3}" if m % 3 == 0 else None
    if freq == "anual":
        return a if m == 12 else None
    return dia[:10]


def series_de(cliente: Cliente, f: dict, freq: str) -> dict[str, list]:
    """Todos os valores de cada categoria, para o gráfico da página: {série: [[período, valor], …]}."""
    out = {}
    for sid in {c[2] for x in f["filtros"] for c in x["categorias"]}:
        t = bpstat.obter(cliente, {"serie": sid, "dominio": f["dominio"], "dataset": f["quadro"]}, None)  # type: ignore[arg-type]
        pares = {}
        for linha in t.linhas:
            p = periodo(linha.periodo_bruto, freq)
            if p and linha.valor is not None:
                pares[p] = round(float(linha.valor), 6)
        out[sid] = [[p, v] for p, v in sorted(pares.items())]
    return out


def atualizar(cliente: Cliente | None = None) -> bool:
    cliente = cliente or Cliente(tempo_limite=60)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    saida, falhas = {}, []
    for s in yaml.safe_load(CATALOGO.read_text(encoding="utf-8"))["series"]:
        if not s.get("slug") or s.get("por_confirmar") or s["fonte"]["adaptador"] != "bpstat":
            continue
        sid = str(s["fonte"]["parametros"]["serie"]).split(",")[0]
        try:
            f = filtros_de(cliente, sid)
            if f:
                valores = series_de(cliente, f, s["frequencia"])
                SAIDA.parent.mkdir(parents=True, exist_ok=True)
                (SAIDA.parent / f"bp-{s['slug']}.json").write_text(json.dumps({"frequencia": s["frequencia"], "series": valores}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        except Exception as e:  # noqa: BLE001 - fica o que havia
            falhas.append(f"{s['slug']}: {e}"[:160])
            f = antes.get(s["slug"])
        if f:
            saida[s["slug"]] = f
            print(s["slug"], [(x["nome"], [c[1] for c in x["categorias"]][:8]) for x in f["filtros"]], flush=True)
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dict(sorted(saida.items())), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Filtros do Banco de Portugal: {len(saida)} indicadores; {len(falhas)} falhas.", falhas[:8])
    return saida != antes
