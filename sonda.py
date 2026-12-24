import subprocess,os,re,time
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def p(u,o):
    r=subprocess.run(["curl","-sSL","-m","90","-A",UA,"-o",'saida/'+o,"-w","%{http_code} %{size_download} %{url_effective}",u],capture_output=True,text=True); print(o,r.stdout,r.stderr[:120],flush=True); time.sleep(1)
E='https://www.ecb.europa.eu/euro/banknotes/'
for i,u in enumerate(['future_banknotes/selected-design/html/index.en.html','future_banknotes/selected-design/html/index.pt.html','images/html/index.en.html','images/html/index.pt.html','denominations/html/index.en.html','denominations/html/index.pt.html','es2/html/index.en.html','security/html/index.en.html','future_banknotes/design-proposals/html/index.en.html','current/html/index.en.html']): p(E+u,f'ecb{i}.html')
p('https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261214~b573aaf2f2.pt.html','pr.html')
B='https://www.bportugal.pt/'
for i,u in enumerate(['page/notas-em-escudos','page/escudo','notas-e-moedas/escudo','page/notas-e-moedas-de-escudo','page/termos-de-utilizacao','page/aviso-legal','sitemap.xml','page/notas-de-escudo-retiradas-de-circulacao','page/evolucao-do-papel-moeda-em-portugal','robots.txt','page/evolucao-das-notas-em-portugal']): p(B+u,f'bp{i}.html')
for i,u in enumerate(['https://www.museudodinheiro.pt/','https://www.museudodinheiro.pt/robots.txt']): p(u,f'md{i}.html')
