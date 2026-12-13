"""Build local illustrated demo guides. Run separately from Vite."""
import json, random, math
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
data = root / 'src/data'
out = root / 'public/guides'
out.mkdir(exist_ok=True)
guides = json.loads((data / 'guides.json').read_text(encoding='utf8'))

def paint(key, i):
    scene = list(guides).index(key)*3+i
    rng = random.Random(scene)
    sky = ['#b7e7e5','#ffe0b3','#f7edc7'][i]
    img = Image.new('RGB',(960,540),sky)
    d = ImageDraw.Draw(img)
    p, e = d.polygon, d.ellipse
    leaf, ink, sand, red = '#579e7f','#245957','#ffe1ab','#cf573d'
    x = [680,400,240][i]
    e((x-80,60,x+80,220),'#ffa35e')
    for _ in range(9):
        a,b = rng.randrange(880),rng.randrange(25,160)
        e((a,b,a+115,b+9),'#fff6dd')
    d.rectangle((0,260,960,540),'#48b5b2')
    for _ in range(170):
        a,b = rng.randrange(960),rng.randrange(260,540)
        d.line((a,b,a+rng.randrange(12,75),b),rng.choice(['#95ded2','#328f98','#fff4ce']),2)
    if scene in (0,2,3,4,5,9,10):
        p([(0,185),(100,200),(280,110),(450,110),(580,205),(770,250),(850,300),(0,300)],leaf)
        p([(0,205),(270,155),(410,240),(720,298),(0,303)],ink)
    if scene == 1:
        p([(0,410),(0,150),(170,170),(270,127),(650,170),(785,320),(960,365),(960,415),(660,394),(600,270),(485,224),(340,237),(210,392)],ink)
        p([(0,150),(170,170),(270,127),(650,170),(525,192),(170,205)],leaf)
    if scene in (2,10):
        for a in range(-5,6):
            p([(480+a*100,300),(575+a*100,300),(740+a*270,540),(480+a*270,540)],'#f7eccb' if scene==2 else '#f5c4a2')
            p([(488+a*100,310),(560+a*100,310),(694+a*270,540),(510+a*270,540)],leaf if scene==2 else '#cfe1e1')
        for y in (335,395,490): d.line((0,y,960,y),sand,7)
    if scene in (4,8):
        p([(0,350),(960,320),(960,540),(0,540)],leaf)
        for a in (60,145,780,900):
            d.line((a,100,a+38,490),ink,16)
            for y in range(30,270,48): p([(a,y),(a-85,y+90),(a+100,y+96)],ink)
    if scene==4:
        for y,w in [(340,200),(243,136),(151,72)]:
            d.rectangle((480-w,y,480+w,y+99),sand)
            for a in range(480-w,481+w,w//2): d.rectangle((a,y,a+12,y+99),red)
            p([(400-w,y-20),(480-w,y-10),(480,y-80),(480+w,y-10),(560+w,y-20),(495+w,y+18),(465-w,y+18)],red)
    if scene in (0,3,5,6,7,9):
        p([(0,368 if scene!=5 else 500),(420,465),(960,395),(960,540),(0,540)],sand)
        for a,b in [(530,368),(710,317)] if scene!=5 else [(205,385)]:
            p([(a,b),(a+146,b),(a+119,b+28),(a+23,b+28)],ink)
            p([(a+67,b-9),(a+67,b-108),(a+12,b-9)],red)
            p([(a+73,b-9),(a+73,b-86),(a+134,b-9)],'#fff8ec')
    if scene==11:
        d.rectangle((0,301,960,540),sand)
        for a,b in [(230,204),(690,180),(460,102)]:
            e((a-125,b+25,a+125,471),red)
            d.rectangle((a-95,b,a+95,b+88),red)
            e((a-106,b-10,a+106,b+26),'#823f30')
            for y in (b+85,b+97,b+118): d.arc((a-118,y-17,a+118,y+26),0,180,sand,4)
    img.save(out/f'{key}-{i}.webp',quality=92)

for key in guides:
    for index in range(3): paint(key,index)

from gtts import gTTS
from mutagen.mp3 import MP3
from io import BytesIO
times = {}
for key, lines in guides.items():
    audio = bytearray()
    times[key] = []
    for _, text in lines:
        times[key].append(round(MP3(BytesIO(audio)).info.length,3) if audio else 0)
        clip = BytesIO()
        gTTS(text,lang='vi',timeout=10).write_to_fp(clip)
        audio.extend(clip.getvalue())
    (out/f'{key}.mp3').write_bytes(audio)
    print(key,times[key],MP3(BytesIO(audio)).info.length)
(data/'cue-times.json').write_text(json.dumps(times,indent=2),encoding='utf8')