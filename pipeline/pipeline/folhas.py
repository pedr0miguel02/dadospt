"""Leitura em corrente de ficheiros XLSX grandes (dezenas de milhares de linhas), sem os pôr todos na memória."""

from __future__ import annotations

import io
import re
import zipfile
from collections.abc import Iterator
from xml.etree.ElementTree import fromstring, iterparse

X = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def _coluna(ref: str) -> int:
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):  # type: ignore[union-attr]
        n = n * 26 + ord(ch) - 64
    return n - 1


class Livro:
    def __init__(self, conteudo: bytes):
        self.z = zipfile.ZipFile(io.BytesIO(conteudo))
        self.textos: list[str] = []
        if "xl/sharedStrings.xml" in self.z.namelist():
            with self.z.open("xl/sharedStrings.xml") as f:
                for _, el in iterparse(f):
                    if el.tag == X + "si":
                        self.textos.append("".join(t.text or "" for t in el.iter(X + "t")))
                        el.clear()
        rels = {r.get("Id"): r.get("Target") or "" for r in fromstring(self.z.read("xl/_rels/workbook.xml.rels"))}
        self.folhas = {}
        for s in fromstring(self.z.read("xl/workbook.xml")).iter(X + "sheet"):
            alvo = rels[s.get(R + "id") or ""].lstrip("/")
            self.folhas[(s.get("name") or "").strip()] = alvo if alvo.startswith("xl/") else f"xl/{alvo}"

    def linhas(self, folha: str) -> Iterator[list]:
        """Cada linha com texto, número ou None; as fórmulas dão o valor guardado (None se não houver)."""
        with self.z.open(self.folhas[folha]) as f:
            for _, el in iterparse(f):
                if el.tag != X + "row":
                    continue
                r: list = []
                for i, c in enumerate(el.iter(X + "c")):
                    k = _coluna(c.get("r")) if c.get("r") else i
                    v, t = c.find(X + "v"), c.get("t")
                    x: object = None
                    if t == "s" and v is not None:
                        x = self.textos[int(v.text or 0)]
                    elif t == "inlineStr":
                        x = "".join(q.text or "" for q in c.iter(X + "t"))
                    elif v is not None and v.text is not None:
                        try:
                            x = float(v.text) if t != "str" else v.text
                        except ValueError:
                            x = v.text
                    while len(r) <= k:
                        r.append(None)
                    r[k] = x
                yield r
                el.clear()
