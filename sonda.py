import subprocess,os,re,html,urllib.parse
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"; B="https://www.srij.turismodeportugal.pt"
def g(u,f):
    r=subprocess.run(["curl","-sSL","-m","60","-A",UA,"-o",f"saida/{f}","-w","%{http_code} %{size_download} %{url_effective}",u],capture_output=True,text=True); print(u,r.stdout,r.stderr[:200],flush=True); return r.stdout.startswith("200")
g(B+"/","home.html"); g(B+"/pt/search/node?tag=164","busca.html"); g(B+"/sites/default/files/2026-08/Estat%C3%ADsticas_online_2t_2026.pdf","2t2026.pdf"); g(B+"/robots.txt","robots.txt")
for f in("home.html","busca.html"):
    try: s=open("saida/"+f,errors="ignore").read()
    except Exception: continue
    for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',s,re.S):
        t=re.sub(r"\s+"," ",re.sub("<[^>]+>","",m.group(2))).strip()
        if t and re.search("estat|atividade|jogo online|publica|relat",(t+m.group(1)).lower()): print("  ",html.unescape(t)[:80],"|",m.group(1)[:200])
