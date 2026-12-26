"""O que se atualiza à mão: datas válidas e ficheiros que existem (o Resumo das falhas lê esta lista todos os dias)."""

import json
import re
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def test_lista():
    itens = json.loads((RAIZ / "catalogo" / "atualizacoes-manuais.json").read_text(encoding="utf-8"))["itens"]
    datas = [date.fromisoformat(x["rever"]) for x in itens]
    assert datas == sorted(datas)
    for x in itens:
        assert all(x.get(c) for c in ("que", "onde", "fonte", "periodicidade")), x
        for f in re.sub(r"\(.*?\)", "", x["onde"]).split(","):
            assert (RAIZ / f.strip()).exists(), f
