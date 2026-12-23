# Uma só sonda; se o INE responder, lê devagar (um pedido a cada 20 segundos). À primeira falha, para.
import os, sys, time, urllib.request
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
I = 'https://www.ine.pt/ine/json_indicador/'
def ler(nome, url):
    try:
        b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        open('saida/' + nome, 'wb').write(b); print(nome, len(b), flush=True)
    except Exception as e:
        print(nome, 'falhou', e, flush=True); sys.exit()
    time.sleep(20)
C = ['0000843', '0000844', '0000853', '0007348', '0007349', '0007461', '0008890', '0009062', '0010206']
for c in C: ler(f'meta-{c}.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT')
for c in C: ler(f'ine-{c}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT')
