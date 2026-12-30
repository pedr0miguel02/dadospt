"""Fotografias dos navios: só com licença livre, com o autor e com o número IMO certo."""
from pipeline import fotos_navios as F


def test_o_numero_imo_tem_de_bater_certo():
    assert F.imo_valido("9839399") and F.imo_valido("9947732")
    assert not F.imo_valido("2223294") and not F.imo_valido("983939") and not F.imo_valido("98393990")


def test_le_o_wikidata():
    b = lambda i, f: {"imo": {"value": i}, "foto": {"value": f"http://commons.wikimedia.org/wiki/Special:FilePath/{f}"}}
    assert F.do_wikidata({"results": {"bindings": [b("9839399", "Ms%20queen_anne.JPG"), b("2223294", "Outro.jpg"), b("9947732", "Planta.pdf")]}}) == {"9839399": "Ms queen anne.JPG"}


def test_so_ficam_as_licencas_livres_com_autor():
    def p(nome, licenca, autor, largura=4000, onde="http://creativecommons.org/licenses/by-sa/4.0"):
        return {"title": f"File:{nome}", "imageinfo": [{"width": largura, "extmetadata": {"Artist": {"value": autor}, "LicenseShortName": {"value": licenca}, "LicenseUrl": {"value": onde}}}]}
    r = F.do_commons({"query": {"pages": [
        p("A.jpg", "CC BY-SA 4.0", '<a href="//commons.wikimedia.org/wiki/User:X">Ana &amp; Rui</a>'), p("B.jpg", "Fair use", "Ana"), p("C.jpg", "CC BY 3.0", ""), p("D.jpg", "CC0", "Rui", 640, "javascript:alert(1)"),
        p("E.jpg", "CC BY-NC 4.0", "Ana"), p("F.jpg", "CC BY 2.0", "Ana", 200), {"title": "File:G.jpg", "missing": True}]}})
    assert r == {"A.jpg": [960, "Ana & Rui", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0"], "D.jpg": [500, "Rui", "CC0", None]}
