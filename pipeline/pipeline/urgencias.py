"""As urgências dos hospitais do SNS: cada dia (episódios, espera até ao médico, verdes e azuis, internados) e cada ano (cores, tipos).

Portal da Transparência do SNS:
- «Atividade nos Cuidados de Saúde Hospitalares: Monitorização Sazonal»: um valor por dia e por região desde novembro de 2016;
- «Atendimentos em Urgência Hospitalar por Triagem de Manchester» e «Atendimentos por Tipo de Urgência»: valores mensais **acumulados
  desde janeiro**. O valor de dezembro é o do ano; para o ano em curso guarda-se o último mês e o mesmo mês do ano anterior.

Saídas: data/temas/urgencias.json e data/temas/urgencias-diario.json.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import sns
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "urgencias.json"
DIARIO = RAIZ / "data" / "temas" / "urgencias-diario.json"
B_DIA, B_COR, B_TIPO = "monitorizacao-sazonal-csh", "atendimentos-em-urgencia-triagem-manchester", "atendimentos-por-tipo-de-urgencia-hospitalar-link"
INICIO = date(2016, 11, 1)
REGIOES = {"Portugal Continental": "pt", "ARS Norte": "norte", "ARS Centro": "centro", "ARS Lisboa e Vale do Tejo": "lisboa", "ARS Alentejo": "alentejo", "ARS Algarve": "algarve"}
INDICADORES = {"Número estimado de episódios de urgência": "episodios", "Tempo médio de espera entre a triagem": "espera", "Taxa diária de atendimentos urgentes com prioridade verde ou azul": "leves", "Taxa diária de atendimentos urgentes com internamento": "internados"}
CORES = [f"no_de_atendimentos_em_urgencia_su_triagem_manchester_{c}" for c in ("vermelha", "laranja", "amarela", "verde", "azul", "branca")] + ["no_de_atendimentos_em_sem_triagem_manchester"]
TIPOS = ["urgencias_geral", "urgencias_pediatricas", "urgencia_obstetricia", "urgencia_psiquiatrica"]
REVER = 45  # dias que se voltam a ler em cada recolha: o portal corrige os mais recentes


def juntar_dias(antes: dict, linhas: list[dict]) -> dict:
    """Acrescenta os dias novos às listas guardadas (uma posição por dia desde INICIO) e corrige os que mudaram."""
    v = antes.get("valores") or {}
    ultimo = max((date.fromisoformat(str(r["periodo"])[:10]) for r in linhas), default=INICIO)
    n = max((ultimo - INICIO).days + 1, len(next(iter(next(iter(v.values())).values()))) if v else 0)
    for r in REGIOES.values():
        for i in INDICADORES.values():
            l = v.setdefault(r, {}).setdefault(i, [])
            l.extend([None] * (n - len(l)))
    for x in linhas:
        r = REGIOES.get(x["ars"])
        i = next((s for p, s in INDICADORES.items() if x["indicador"].startswith(p)), None)
        k = (date.fromisoformat(str(x["periodo"])[:10]) - INICIO).days
        if r and i and k >= 0:
            v[r][i][k] = None if x["valor"] is None else (round(x["valor"]) if i in ("episodios", "espera") else round(x["valor"], 1))
    return {"inicio": INICIO.isoformat(), "fim": (INICIO + timedelta(days=n - 1)).isoformat(), "valores": v}


def acumulados(linhas: list[dict], campos: list[str]) -> dict[str, list[int]]:
    """Mês → soma de cada campo em todos os hospitais."""
    s: dict[str, list[int]] = {}
    for r in linhas:
        l = s.setdefault(str(r["tempo"])[:7], [0] * len(campos))
        for i, c in enumerate(campos):
            l[i] += int(r[c] or 0)
    return s


def por_ano(s: dict[str, list[int]]) -> dict:
    ultimo = max(s)
    homologo = f"{int(ultimo[:4]) - 1}{ultimo[4:]}"
    return {"anos": {m[:4]: v for m, v in sorted(s.items()) if m.endswith("-12")}, "curso": None if ultimo.endswith("-12") else {"mes": ultimo, "agora": s[ultimo], "antes": s[homologo]}}


def montar(cores: list[dict], tipos: list[dict]) -> dict:
    c = acumulados(cores, CORES)
    fim = max(m for m in c if m.endswith("-12"))
    hosp = []
    for r in cores:
        if str(r["tempo"])[:7] != fim:
            continue
        g = r.get("localizacao_geografica") or {}
        hosp.append({"nome": r["instituicao"], "regiao": r["regiao"], "lat": g.get("lat"), "lon": g.get("lon"), "cores": [int(r[x] or 0) for x in CORES]})
    return {"cores": por_ano(c), "tipos": por_ano(acumulados(tipos, TIPOS)), "anoHospitais": fim[:4], "hospitais": sorted(hosp, key=lambda h: h["nome"])}


def conferir(d: dict, dias: dict) -> None:
    anos = d["cores"]["anos"]
    if len(anos) < 12 or len(d["hospitais"]) < 36:
        raise ValueError(f"{len(anos)} anos e {len(d['hospitais'])} hospitais")
    for a, v in anos.items():
        if not 4_000_000 < sum(v) < 8_000_000:
            raise ValueError(f"{a}: {sum(v)} atendimentos (os valores deixaram de ser acumulados?)")
    if sum(sum(h["cores"]) for h in d["hospitais"]) != sum(anos[d["anoHospitais"]]):
        raise ValueError("os hospitais não somam o total")
    pt = dias["valores"]["pt"]["episodios"]
    if len(pt) < 3600 or sum(1 for x in pt if x is None) > 60 or not 5000 < (next(x for x in reversed(pt) if x is not None)) < 30000:
        raise ValueError("série diária estranha")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=240)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    dias_antes = json.loads(DIARIO.read_text(encoding="utf-8")) if DIARIO.exists() and not forcar else {}
    marcas = {b: sns.alterada(http, b) for b in (B_DIA, B_COR, B_TIPO)}
    if antes.get("alteradas") == marcas and dias_antes and not forcar:
        print("Urgências: sem dados novos.")
        return False
    onde = f"periodo>=date'{(date.fromisoformat(dias_antes['fim']) - timedelta(days=REVER)).isoformat()}'" if dias_antes else None
    dias = juntar_dias(dias_antes, sns.exportar(http, B_DIA, onde))
    dados = montar(sns.exportar(http, B_COR), sns.exportar(http, B_TIPO))
    conferir(dados, dias)
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    comum = {"fonte": "Portal da Transparência do SNS", "atualizado": agora}
    SAIDA.write_text(json.dumps({"alteradas": marcas, "urls": {b: sns.PAGINA.format(b) for b in marcas}, **comum, **dados}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    DIARIO.write_text(json.dumps({**comum, **dias}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Urgências: dias até {dias['fim']}, anos até {dados['anoHospitais']}, {len(dados['hospitais'])} hospitais.")
    return True
