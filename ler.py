import json, os, time, urllib.request, concurrent.futures as cf
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
def ler(nome, url):
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=75).read()
            open('saida/' + nome, 'wb').write(b); print(nome, len(b), flush=True); return
        except Exception as e:
            print(nome, 'falhou', e, flush=True); time.sleep(4 + 6 * k)
ESTADO = {}
I = 'https://www.ine.pt/ine/json_indicador/'
def ine(c):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT'); ler(f'ine-{c}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT')
def anos(c, l):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT')
    for a in l: ler(f'ine-{c}-{a}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=S7A{a}&lang=PT')
with cf.ThreadPoolExecutor(5) as ex:
    f = [ex.submit(anos, '0012260', [2024, 2023, 2022, 2021]), ex.submit(anos, '0014041', [2024, 2023, 2022, 2021, 2020]), ex.submit(anos, '0008662', [2024, 2022, 2021]), ex.submit(anos, '0013560', [2023, 2022]), ex.submit(anos, '0008074', [2019, 2016, 2013, 2011]), ex.submit(anos, '0008663', [2019, 2015, 2011]), ex.submit(anos, '0008073', [2020, 2018, 2017, 2015, 2014, 2012])]
    for x in f: x.result()
