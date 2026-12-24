import subprocess,os,json,time,urllib.parse,hashlib
os.makedirs('saida/g',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def p(u,o):
    r=subprocess.run(["curl","-sSL","-m","90","-A",UA,"-o",o,"-w","%{http_code} %{size_download}",u],capture_output=True,text=True).stdout; print(o,r,flush=True); return r[:3]=='200'
b='https://upload.wikimedia.org/wikipedia/commons/'
for k,f in json.load(open('esc.json')).items():
    n=f.replace(' ','_'); h=hashlib.md5(n.encode()).hexdigest(); q=urllib.parse.quote(n); e='.png' if n.lower().endswith('.png') else '.jpg'; o=f'saida/g/{k}{e}'
    for w in (1280,960,0):
        time.sleep(2.6)
        if p(f"{b}thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}" if w else f"{b}{h[0]}/{h[:2]}/{q}",o): break

os.makedirs('saida/e',exist_ok=True)
for u in ('https://www.ecb.europa.eu/euro/coins/comm/html/comm_2022/Portugal.jpg',): p(u,'saida/e/comm_2022_Portugal.jpg')
