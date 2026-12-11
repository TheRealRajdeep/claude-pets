import sys
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]
W,H=1280,640
BG=(13,13,15)
img=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(img)

dog_walk=['..........o..o.','..........oooo.','o.........okoo.','.o.ooooooooowwk','..oooooooooowp.','..wwwwwwwwww...','..oo.oo..oo.oo.','..ww.ww..ww.ww.']
dog_wag=dog_walk[:1]+['o'+dog_walk[1][1:],'.o'+dog_walk[2][2:],'..'+dog_walk[3][2:]]+dog_walk[4:]
dog_sit=['..........o..o.','..........oooo.','..........okoo.','.........ooowwk','.......ooooowp.','......oooooww..','.....oooooo.ww.','.o...oooowww.ww.'[:0]+'.ooooooowww.ww.']
cat_walk=['o.........o..o.','o.........oooo.','.o........okoo.','..odoodoodooop.','..odoodoodoo...','...doodoodo....','...o.o...o.o...','...o.o...o.o...']
cat_walkB=cat_walk[:6]+['....o.o...o.o..','....o.o...o.o..']
cat_sit=['..........o..o.','..........oooo.','..........okoo.','..........ooop.','.........oooo..','........odooo..','....o..oodooo..','....oooooodooo.']
P=lambda o,d,w,k,p:{'o':o,'d':d,'w':w,'k':k,'p':p}
pink=(255,127,160)
corgi=P((232,145,58),(184,106,36),(255,244,230),(26,26,26),pink)
choc=P((107,74,58),(74,50,38),(216,184,148),(17,17,17),pink)
white=P((242,242,242),(207,207,207),(255,255,255),(34,34,34),pink)
tabby=P((240,160,80),(192,106,42),(0,0,0),(26,26,26),pink)
black=P((43,43,48),(30,30,34),(0,0,0),(170,220,90),pink)
grey=P((154,160,166),(112,118,124),(0,0,0),(26,26,26),pink)

S=11
def sprite(rows,pal,x0,y_bottom,flip=False):
    top=y_bottom-len(rows)*S
    for y,r in enumerate(rows):
        if flip: r=r[::-1]
        for x,c in enumerate(r):
            if c in pal and c!='.':
                d.rectangle([x0+x*S,top+y*S,x0+x*S+S-1,top+y*S+S-1],fill=pal[c])

def font(name,size): return ImageFont.truetype('C:/Windows/Fonts/'+name,size)
title=font('consolab.ttf',112); sub=font('consola.ttf',34); small=font('consola.ttf',26)

# title
t='claude-pets'
tw=d.textlength(t,font=title)
d.text(((W-tw)/2,70),t,font=title,fill=(245,245,245))
s='pixel dogs and cats for your Claude Code prompt'
sw=d.textlength(s,font=sub)
d.text(((W-sw)/2,205),s,font=sub,fill=(150,150,155))

# pets row above a prompt box
ground=448
pets=[(dog_walk,corgi,False),(cat_sit,tabby,False),(dog_sit,choc,True),(cat_walkB,black,True),(dog_wag,white,False),(cat_walk,grey,True)]
gap=(W-120-len(pets)*15*S)/(len(pets)-1)
x=60
for rows,pal,flip in pets:
    sprite(rows,pal,int(x),ground,flip); x+=15*S+gap

# prompt box like the terminal
line=(110,110,115)
d.line([60,ground+28,W-60,ground+28],fill=line,width=2)
d.line([60,ground+92,W-60,ground+92],fill=line,width=2)
d.text((72,ground+40),'❯',font=font('CascadiaMono.ttf',34),fill=(210,210,210))
d.text((112,ground+42),'/pets both',font=sub,fill=(120,120,125))
cmd='/plugin install dog-mode --marketplace TheRealRajdeep/claude-pets'
cw=d.textlength(cmd,font=small)
d.text(((W-cw)/2,ground+118),cmd,font=small,fill=(95,95,100))
img.save(out)
