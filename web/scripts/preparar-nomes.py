"""Prepara data/temas/nomes.json a partir dos documentos do Instituto dos Registos e do Notariado (IRN), numa pasta dada:

  f_completa.csv, m_completa.csv   todos os nomes registados em 2017, com a contagem (dados.justica.gov.pt, versão de 2022)
  f_top.csv, m_top.csv             os 20 nomes mais registados de cada ano desde 2017 (dados.justica.gov.pt)
  lista2021.txt                    «Lista de Nomes Próprios» do IRN, 16 de junho de 2021 (pdftotext -layout)
  lista2016.txt                    lista de vocábulos admitidos e não admitidos, 31 de dezembro de 2016 (pdftotext -layout)

O IRN só publicou a lista completa, com a contagem de cada nome, para 2017; desde então publica os 20 primeiros. Os documentos que saíram do sítio do IRN
estão guardados no Arquivo.pt.
"""
import csv
import json
import re
import sys
from pathlib import Path

ORIGEM, SAIDA = Path(sys.argv[1]), Path(__file__).resolve().parents[2] / "data" / "temas" / "nomes.json"


def limpo(n: str) -> str:
    n = " ".join(n.replace("’", "'").split())
    return n[:1].upper() + n[1:] if n[1:2].islower() or len(n) < 3 else "-".join(p.capitalize() for p in n.split("-"))


def completa(s: str) -> list[list]:
    soma: dict[str, int] = {}
    for r in csv.DictReader((ORIGEM / f"{s}_completa.csv").open(encoding="utf-8-sig")):
        n = limpo(r["NOME"])
        soma[n] = soma.get(n, 0) + int(r["TOTAL"])
    return sorted(([n, v] for n, v in soma.items()), key=lambda x: (-x[1], x[0]))


def topo(s: str) -> dict[str, list[list]]:
    out: dict[str, list[list]] = {}
    for r in csv.DictReader((ORIGEM / f"{s}_top.csv").open(encoding="utf-8-sig")):
        out.setdefault(r["Ano"], []).append([limpo(r["NOME"]), int(r["TOTAL"])])
    return {a: sorted(l, key=lambda x: -x[1]) for a, l in sorted(out.items())}


def lista(ate2021: str) -> tuple[list[str], list[str]]:
    f, m = set(), set()
    for a, b in re.findall(r"(Femininos|Masculinos)\s+(\S(?:[^\n]*?\S)?)(?=\s{2,}|\n|$)", ate2021):
        if a == "Femininos":
            f.add(limpo(b))
        else:
            m.add(limpo(b))
    return sorted(f), sorted(m)


def recusados(t: str) -> list[str]:
    out = set()
    for l in t.splitlines():
        x = re.match(r"^\s*(\S(?:.*?\S)?)\s{2,}(?:([MF])\s+)?(Sim|Não)\b", l)
        if x and x[3] == "Não":
            out.add(limpo(x[1]))
    return sorted(out)


# Os dez primeiros de 2024, 2025 e 2026: o IRN divulga-os à comunicação social no fim de cada ano, antes de o ano acabar, e
# ainda não os pôs no portal de dados. Ficam à parte, com o último mês que contam, porque não se comparam com anos completos.
RECENTE = {
    "2024": {"ate": "outubro", "mil": 62,
        "f": "Maria 4295 Alice 992 Benedita 973 Matilde 942 Leonor 913 Carolina 709 Aurora 697 Camila 598 Margarida 586 Beatriz 551",
        "m": "Francisco 1270 Lourenço 1040 Tomás 1036 Vicente 1036 João 1027 Duarte 1012 Afonso 978 Gabriel 851 Miguel 839 Santiago 782"},
    "2025": {"ate": "novembro", "mil": 87,
        "f": "Maria 4791 Alice 1195 Leonor 1146 Matilde 1047 Benedita 963 Aurora 874 Olívia 722 Carolina 714 Camila 703 Francisca 692",
        "m": "Francisco 1495 Tomás 1318 Duarte 1256 Afonso 1226 Vicente 1201 João 1095 Lourenço 1087 Martim 980 Miguel 928 Gabriel 896"},
    "2026": {"ate": "novembro", "mil": 81,
        "f": "Maria 4544 Leonor 1170 Alice 1065 Matilde 1012 Aurora 953 Benedita 895 Olívia 868 Carolina 660 Margarida 658 Sofia 651",
        "m": "Francisco 1427 Afonso 1274 Tomás 1253 Vicente 1158 Duarte 1131 Lourenço 1058 João 933 Martim 922 Mateus 842 Gabriel 830"},
}
recente = {a: {"ate": x["ate"], "mil": x["mil"], **{s: [[n, int(v)] for n, v in zip(x[s].split()[::2], x[s].split()[1::2])] for s in "fm"}} for a, x in RECENTE.items()}
assert all(len(x[s]) == 10 and [v for _, v in x[s]] == sorted((v for _, v in x[s]), reverse=True) for x in recente.values() for s in "fm")

f, m = completa("f"), completa("m")
lf, lm = lista((ORIGEM / "lista2021.txt").read_text())
r = recusados((ORIGEM / "lista2016.txt").read_text())
tf, tm = topo("f"), topo("m")
assert 2300 < len(f) < 2500 and 2000 < len(m) < 2200 and f[0][0] == "Maria", (len(f), len(m), f[0])
assert 3800 < len(lf) < 4100 and 3300 < len(lm) < 3600, (len(lf), len(lm))
assert 2300 < len(r) < 2700, len(r)
assert all(len(l) == 20 for t in (tf, tm) for l in t.values())
SAIDA.write_text(json.dumps({"ano": 2017, "f": f, "m": m, "topo": {"f": tf, "m": tm}, "recente": recente, "lista": {"data": "2021-06-16", "f": lf, "m": lm}, "recusados": {"data": "2016-12-31", "n": r}}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
hoje = set(lf) | set(lm)
print(len(f), sum(v for _, v in f), len(m), sum(v for _, v in m), list(tf), len(lf), len(lm), len(r), "recusados que já constam em 2021:", sum(1 for n in r if n in hoje), round(SAIDA.stat().st_size / 1024), "kB")
print([n for n in r if n in hoje][:60]); print(r[::45])
