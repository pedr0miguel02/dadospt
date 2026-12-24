from pipeline import vulcoes


def test_erupcoes_confirmadas_em_portugues():
    def f(**k):
        return {"properties": {"Activity_Type": "Confirmed Eruption", "Volcano_Name": "Fayal", "StartDateYear": 1957, "EndDateYear": 1958, "ExplosivityIndexMax": 2, "ActivityArea": "West flank (Capelinhos) and summit", **k}}
    d = {"features": [f(), f(Activity_Type="Uncertain Eruption"), f(StartDateYear=None), f(Volcano_Name="Monaco Bank", StartDateYear=1911, EndDateYear=None, ExplosivityIndexMax=1, ActivityArea=None)]}
    assert vulcoes.erupcoes(d) == [["Banco Mónaco", 1911, None, 1, 1, None], ["Faial", 1957, 1958, 2, 0, "Capelinhos"]]
