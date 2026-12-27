# splits a test page into content-named chunks so a second build only adds what changed
import sys,hashlib,json,os,zlib
src,name=sys.argv[1],sys.argv[2];b=open(src,'rb').read();out=[];buf=[];n=0
def put(x):
    h=hashlib.sha1(x).hexdigest()[:16];p='chunks/'+h
    if not os.path.exists(p):open(p,'wb').write(zlib.compress(x,9))
    out.append(h)
def flush():
    global buf,n
    if buf:put(b'"'.join(buf));buf=[];n=0
for q in b.split(b'"'):
    if len(q)>40000:flush();put(q)
    else:
        buf.append(q);n+=len(q)
        if n>400000:flush()
flush();json.dump(out,open(name+'.json','w'))
