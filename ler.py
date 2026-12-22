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
C = '0014041 0013560 0005365 0005366 0005367 0005368 0005369 0013073 0013074 0013118 0013119 0013120 0013121 0013190 0010723 0010724 0010725 0012252 0001682 0001683 0000852 0000859 0007337 0007338 0007346 0000858 0007757 0010714 0008154 0008156 0000847 0000860 0007339'.split()
def anos(c, l):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT')
    for a in l: ler(f'ine-{c}-{a}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=S7A{a}&lang=PT')
with cf.ThreadPoolExecutor(5) as ex:
    f = [ex.submit(anos, '0012261', [2025, 2024, 2023, 2022, 2021, 2020]), ex.submit(anos, '0012260', [2025]), ex.submit(anos, '0008662', [2024, 2023]), ex.submit(anos, '0008073', [2019, 2016, 2013, 2011])]
    f += [ex.submit(ine, c) for c in C]
    for x in f: x.result()
