"""Os alertas alimentares: o que se guarda de cada notificação e a tradução das categorias da fonte."""

import json
import re
from pathlib import Path

from pipeline import alertas_alimentares as r

RAIZ = Path(__file__).resolve().parents[2]
D = json.loads((RAIZ / "data" / "temas" / "alertas-alimentares.json").read_text(encoding="utf-8"))


def test_so_se_guarda_o_que_a_pagina_mostra():
    n = r.linha({
        "notifId": 1, "reference": "2026.0001", "ecValidationDate": "05-12-2026 10:00:00", "subject": " Salmonella  in\nsesame ", "productCategory": {"id": 18427}, "productType": {"id": 283},
        "notificationClassification": {"id": 306}, "riskDecision": {"id": 18761}, "originCountries": [{"isoCode": "IN"}], "notifyingCountry": {"isoCode": "PT", "organizationName": "x"}, "contact": "y@z",
    })
    assert n == {"id": 1, "ref": "2026.0001", "d": "2026-12-05", "s": "Salmonella in sesame", "cat": 18427, "tipo": 283, "cl": "alerta", "r": "grave", "de": ["IN"], "por": "PT"}


def test_sem_repetidas_e_por_ordem():
    n = D["notificacoes"]
    assert len({x["id"] for x in n}) == len(n) and [x["d"] for x in n] == sorted((x["d"] for x in n), reverse=True)
    assert all(1 <= x["pt"] <= 7 for x in n) and "@" not in json.dumps(n)


def test_todas_as_categorias_e_perigos_tem_nome_em_portugues():
    ts = (RAIZ / "web" / "lib" / "alertasTipos.ts").read_text(encoding="utf-8")
    conhecidos = {int(x) for x in re.findall(r"\b\d{5}\b", ts)}
    cats, perigos = {x["cat"] for x in D["notificacoes"]}, {p for x in D["notificacoes"] for p in x.get("p", [])}
    assert perigos <= conhecidos, perigos - conhecidos
    assert cats - conhecidos <= {18428, 18446, 19025, 20007, 27284, None}, "categoria nova: juntar a um grupo ou deixar em «Outros produtos»"
