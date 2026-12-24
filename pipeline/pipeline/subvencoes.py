"""Subvenções e benefícios públicos: quem dá e quem recebe (Inspeção-Geral de Finanças, Lei n.º 64/2013, em dados.gov.pt).

Um ficheiro ODS por ano, com uma linha por apoio: quem deu, quem recebeu, o valor, a data e a finalidade. Lê-se em corrente (o XML
de um ano tem centenas de megabytes) e guardam-se só totais. As pessoas singulares e os beneficiários estrangeiros nunca se
identificam: só se somam. O NIF diz a natureza de quem recebe (5 pessoas coletivas, 6 administração pública).

Saída: data/temas/subvencoes.json e data/temas/subvencoes-lista.json (para a procura).
"""

from __future__ import annotations

import json
import re
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from xml.etree.ElementTree import iterparse

import httpx

from .rede import USER_AGENT, Cliente

PASTA = Path(__file__).resolve().parents[2] / "data" / "temas"
SAIDA, LISTA = PASTA / "subvencoes.json", PASTA / "subvencoes-lista.json"
API = "https://dados.gov.pt/api/1/datasets/"
T, TX, OF = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}", "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}", "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"
MINIMO_LISTA = 25_000


def natureza(nif: str) -> str:
    """'c' pessoa coletiva, 's' pessoa singular (ou herança), 'e' estrangeiro ou sem NIF português."""
    n = re.sub(r"\D", "", nif)
    if nif.strip().upper().startswith("E") or len(n) != 9:
        return "e"
    if n[0] in "56" or n[:2] in ("71", "72", "77", "79", "90", "91", "99"):
        return "c"
    return "s"


def valor(t: str) -> float | None:
    t = re.sub(r"[^\d,.\-]", "", t or "")
    if not t:
        return None
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    elif re.fullmatch(r"-?\d{1,3}(\.\d{3})+", t):
        t = t.replace(".", "")
    try:
        return float(t)
    except ValueError:
        return None


def limpar(n: str) -> str:
    return re.sub(r"\s+", " ", n or "").strip(" .,-")


def linhas(caminho: str):
    """As linhas do quadro, cada uma como lista de textos (o valor numérico da célula, quando o há)."""
    with zipfile.ZipFile(caminho) as z, z.open("content.xml") as f:
        for _, el in iterparse(f, events=("end",)):
            if el.tag != T + "table-row":
                continue
            r: list[str] = []
            for c in el:
                if c.tag not in (T + "table-cell", T + "covered-table-cell"):
                    continue
                n = int(c.get(T + "number-columns-repeated", "1"))
                v = c.get(OF + "value") or c.get(OF + "date-value") or " ".join("".join(p.itertext()) for p in c.iter(TX + "p"))
                r += [v] * min(n, 14)
                if len(r) > 14:
                    break
            if any(r):
                yield r
            el.clear()


def tipo_de(nome: str) -> str:
    n = nome.upper()
    if re.match(r"(MUNIC[IÍ]PIO|C[AÂ]MARA MUNICIPAL)", n):
        return "camaras"
    if re.match(r"(JUNTA|UNI[AÃ]O DAS? FREGUESIAS?|FREGUESIA)", n):
        return "freguesias"
    if re.search(r"REGI[ÃA]O AUT[ÓO]NOMA|SECRETARIA REGIONAL|MADEIRA|A[ÇC]ORES|\bRAM\b|\bI\.?P\.?-?RAM|GOVERNO REGIONAL|DIRE[ÇC][ÃA]O REGIONAL", n):
        return "regioes"
    return "estado"


def ler_ano(caminho: str) -> dict:
    total, n = 0.0, 0
    nat, nat_n, nat_b = defaultdict(float), defaultdict(int), defaultdict(set)
    dador, dador_n, quem = defaultdict(float), defaultdict(int), {}
    rec, rec_n, nome_rec, pares = defaultdict(float), defaultdict(int), {}, defaultdict(float)
    garantias, garantias_n, soltos = 0.0, 0, []
    dentro = False
    for r in linhas(caminho):
        if not dentro:
            dentro = any("ENTIDADE OBRIGADA" in (x or "").upper() for x in r)
            if dentro:
                maius = [(x or "").upper() for x in r]
                col = {"dn": next(i for i, x in enumerate(maius) if "NIF" in x and "EO" in x), "d": next(i for i, x in enumerate(maius) if "ENTIDADE OBRIGADA" in x),
                       "bn": next(i for i, x in enumerate(maius) if "NIF" in x and "(B)" in x), "b": next(i for i, x in enumerate(maius) if "BENEFICI" in x and "NIF" not in x and "MONTANTE" not in x), "v": next(i for i, x in enumerate(maius) if "MONTANTE" in x),
                       "t": next((i for i, x in enumerate(maius) if "DATA" in x), 5), "f": next((i for i, x in enumerate(maius) if "FINALIDADE" in x), 6)}
            continue
        if len(r) <= col["v"]:
            continue
        v = valor(r[col["v"]])
        dn, bn = re.sub(r"\D", "", r[col["dn"]]), (r[col["bn"]] or "").strip()
        if v is None or len(dn) != 9:
            continue
        if "CONTRAGARANTIA" in r[col["d"]].upper():  # garantias a empréstimos, não dinheiro entregue: contam-se à parte
            garantias += v; garantias_n += 1
            continue
        total += v; n += 1
        k = natureza(bn)
        nat[k] += v; nat_n[k] += 1; nat_b[k].add(bn)
        dador[dn] += v; dador_n[dn] += 1; quem.setdefault(dn, limpar(r[col["d"]]))
        if k == "c":
            b = re.sub(r"\D", "", bn)
            rec[b] += v; rec_n[b] += 1; nome_rec.setdefault(b, limpar(r[col["b"]])); pares[(b, dn)] += v
            if v >= 1_000_000:
                soltos.append((v, b, dn, (r[col["t"]] or "")[:10] if len(r) > col["t"] else "", limpar(r[col["f"]])[:240] if len(r) > col["f"] else ""))
    if n < 1000:
        raise ValueError(f"só {n} linhas")
    maiores = sorted(rec, key=lambda b: -rec[b])
    de: dict[str, list] = defaultdict(list)
    for (b, d), v in pares.items():
        de[b].append((v, d))
    para: dict[str, list] = defaultdict(list)
    for (b, d), v in pares.items():
        para[d].append((v, b))
    tipos = defaultdict(float)
    for d, v in dador.items():
        tipos[tipo_de(quem[d])] += v
    return {
        "resumo": {
            "total": round(total), "n": n, "beneficiarios": {k: len(x) for k, x in nat_b.items()}, "natureza": {k: round(v) for k, v in nat.items()}, "tipos": {k: round(v) for k, v in tipos.items()},
            "dadores": [[quem[d], round(dador[d]), dador_n[d], tipo_de(quem[d]), [[nome_rec[b], round(v)] for v, b in sorted(para[d], reverse=True)[:30 if i < 12 else 8]]] for i, d in enumerate(sorted(dador, key=lambda x: -dador[x])[:45])],
            "garantias": [round(garantias), garantias_n],
            "maiores": [[nome_rec[b], round(v), quem[d], t if re.match(r"\d{4}-", t) else "", f] for v, b, d, t, f in sorted(soltos, reverse=True)[:40]],
            "camaras": [[quem[d], round(dador[d]), dador_n[d], [[nome_rec[b], round(v)] for v, b in sorted(para[d], reverse=True)[:5]]] for d in sorted(dador, key=lambda x: -dador[x]) if tipo_de(quem[d]) == "camaras"][:320],
            "recebe": [[nome_rec[b], round(rec[b]), rec_n[b], [[quem[d], round(v)] for v, d in sorted(de[b], reverse=True)[:3]]] for b in maiores[:120]],
            "concentracao": [round(sum(rec[b] for b in maiores[:q]) / max(sum(rec.values()), 1) * 100, 1) for q in (10, 100, 1000)],
        },
        "lista": [[nome_rec[b], round(rec[b]), rec_n[b], quem[max(de[b])[1]]] for b in maiores if rec[b] >= MINIMO_LISTA],
    }


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=90)
    j = json.loads(http.obter(API, params={"q": "listas de subvenções e benefícios públicos e de doações", "page_size": "30"}).texto)
    fontes = {}
    for x in j["data"]:
        m = re.search(r"Listas de subvenções.*Ano (20\d\d)", x["title"])
        if not m or "Finanças" not in ((x.get("organization") or {}).get("name") or ""):
            continue
        r = next((r for r in x["resources"] if re.search(r"subv", r["title"], re.I) and r["url"].lower().endswith(".ods")), None)
        if r:
            fontes[m[1]] = {"url": r["url"], "pagina": x["page"] if "page" in x else f"https://dados.gov.pt/pt/datasets/{x['slug']}/"}
    if len(fontes) < 4:
        raise ValueError(f"só {len(fontes)} anos na lista de dados.gov.pt")
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {"anos": {}}
    anos, lista, mudou = dict(antes["anos"]), None, False
    for ano in sorted(fontes):
        f = fontes[ano]
        ultimo = ano == max(fontes)
        if not forcar and anos.get(ano, {}).get("url") == f["url"] and not (ultimo and not LISTA.exists()):
            continue
        with NamedTemporaryFile(suffix=".ods") as tmp:
            with httpx.stream("GET", f["url"], timeout=300, headers={"User-Agent": USER_AGENT}) as r:
                r.raise_for_status()
                for b in r.iter_bytes():
                    tmp.write(b)
            tmp.flush()
            d = ler_ano(tmp.name)
        anos[ano] = {"url": f["url"], **d["resumo"]}
        if ultimo:
            lista = d["lista"]
        mudou = True
        print(f"Subvenções de {ano}: {d['resumo']['n']} apoios, {d['resumo']['total'] / 1e6:.0f} M€.", flush=True)
    if not mudou:
        print("Subvenções: sem ficheiros novos.")
        return False
    PASTA.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"anos": dict(sorted(anos.items())), "fonte": "Inspeção-Geral de Finanças", "pagina": "https://dados.gov.pt/pt/organizations/inspecao-geral-de-financas/",
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    if lista is not None:
        LISTA.write_text(json.dumps({"ano": max(fontes), "minimo": MINIMO_LISTA, "linhas": lista}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
