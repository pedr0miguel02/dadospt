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
with cf.ThreadPoolExecutor(4) as ex:
    f = [ex.submit(anos, '0008074', [2012, 2014, 2015]), ex.submit(anos, '0008074', [2017, 2018, 2020]), ex.submit(anos, '0008663', [2012, 2013, 2014, 2016, 2017, 2018])]
    for x in f: x.result()
