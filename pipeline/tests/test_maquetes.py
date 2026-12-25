"""As maquetes dos edifícios da União Europeia: os ficheiros batem certo com a descrição que o site lê (web/lib/maquetes.json)."""
import json
import re
import struct
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
PASTA = WEB / "public" / "maquetes"
MAQUETES = json.loads((WEB / "lib" / "maquetes.json").read_text(encoding="utf-8"))
# As sedes da NATO, em Bruxelas, e da ONU, em Nova Iorque: têm página própria, fora da dos edifícios da União
SEDES = {"nato", "novaiorque"}
EDIFICIOS = (WEB / "lib" / "edificios.ts").read_text(encoding="utf-8")


def test_cada_edificio_tem_maquete_e_recorte():
    ids = re.findall(r'\{ id: "(\w+)", nome', EDIFICIOS)
    assert len(ids) == 7 and set(ids) == set(MAQUETES) - SEDES
    for i, (larg, alt) in zip(ids, re.findall(r"recorte: \[(\d+), (\d+)\]", EDIFICIOS)):
        d = (PASTA / f"{i}-recorte.webp").read_bytes()
        assert d[12:16] == b"VP8X"
        assert (int(larg), int(alt)) == tuple(int.from_bytes(d[k:k + 3], "little") + 1 for k in (24, 27)), i


def test_os_ficheiros_batem_certo_com_a_descricao():
    for i, m in MAQUETES.items():
        corpo = (PASTA / f"{i}.bin").read_bytes()
        assert len(corpo) == 14 * sum(g["n"] for g in m["grupos"]), i
        for g in m["grupos"]:
            nome = f"{i}-telhado" if g["imagem"] == "telhado" else i if g["imagem"] == "foto" else g["imagem"]
            assert (PASTA / f"{nome}.webp").exists(), nome
        z = [struct.unpack_from("<h", corpo, k + 4)[0] * m["escala"] for k in range(0, len(corpo), 14)]
        # Assente no chão e com a altura que a descrição diz
        assert abs(min(z)) < 0.05 and abs(max(z) - m["medidas"][2]) < 0.1, i


def test_a_altura_medida_e_a_do_modelo():
    for i, m in re.findall(r'\{ id: "(\w+)", nome.*?altura: \{ m: (\d+), modelo: true', EDIFICIOS.replace("\n    ", " ")):
        assert abs(MAQUETES[i]["medidas"][2] - int(m)) <= 0.5, i
