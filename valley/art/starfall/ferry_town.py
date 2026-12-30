"""Original two-plane panorama for the folding boat. No asset inputs.

Run 'python art/starfall/ferry_town.py [--seed 723]' in valley/. Requires
NumPy, Pillow and OpenCV. Only the work proofs include a water reflection.
"""

import argparse
import math
import random
from functools import lru_cache
from io import BytesIO
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


OUT = Path(__file__).resolve().parents[2] / 'node_modules/.starfall/wish-town'
W, H, AA = 2560, 960, 3
X = np.arange(W, dtype='f')[None, :]
Y = np.arange(H, dtype='f')[:, None]
TAU = math.tau
R = random.Random()
U, pick = R.uniform, R.choice


@lru_cache(None)
def rgb(code):
    return tuple(bytes.fromhex(code))


def color(c):
    return rgb(c) if isinstance(c, str) else c


def saturate(a):
    return np.clip(a, 0, 1)


def paint(array, c, a):
    array += (np.asarray(color(c), 'f') - array) * a[..., None]


def ramp(v, stops):
    p, c = zip(*stops)
    return np.stack([np.interp(v, p, t).astype('f')
                     for t in zip(*map(rgb, c))], -1)


def grain(w, h, sx, sy, octaves=1, decay=.53):
    result = np.zeros((h, w), 'f')
    for i in range(octaves):
        scale = 2**i
        tile = rng.standard_normal((max(1, round(h*scale/sy)),
                                    max(1, round(w*scale/sx))), dtype='f')
        result += cv2.resize(tile, (w, h), interpolation=cv2.INTER_CUBIC)*decay**i
    return result


def blur(field, sigma):
    h, w = field.shape[:2]
    n = max(1, round(sigma / 4))
    if n == 1:
        return cv2.GaussianBlur(field, (0, 0), sigma)
    small = cv2.resize(field, (w//n, h//n), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0, 0), sigma/n), (w, h))


def aurora(sky, base, intensity, height, ink):
    # The same narrow folds in the curtain open into much wider rays above.
    folds = grain(W*2, 1, 86, 1, 7)[0]
    d = base - Y
    pos = (X + (X - 1360)*.00074*d + .18*d + 6*np.sin(X*.02+d*.012))
    strength = np.interp(pos + 1300, np.arange(len(folds)), folds).astype('f')
    strength = np.clip(.78 + strength*.19, .16, 1.45)*intensity
    ribbon = d + np.sin(X*.053)*1.7 + np.sin(X*.009)*7 + 1.5*strength
    veil = np.exp(-np.abs(ribbon)/height)*saturate(ribbon/24+1)
    edge = np.exp(-np.abs(ribbon)/12)*.33
    sky += ((veil*.8+edge)*strength)[..., None]*np.array(rgb(ink), 'f')
    sky += np.exp(-((d-160)/150)**2)[..., None]*strength[..., None]*[24, 7, 31]


def night():
    sky = ramp(Y, [(0, '0b1037'), (235, '192763'), (506, '264f90'),
                   (665, '498dc1'), (847, '95d4cc'), (960, 'fed9a1')])
    sky = np.repeat(sky, W, axis=1)
    # A cool opening down the line of travel and two warmer banks of mist.
    sky += np.exp(-((X-1230)/624)**2-((Y-655)/325)**2)[..., None]*[2, 52, 33]
    for x, y in [(518, 788), (1890, 824)]:
        paint(sky, 'ff99a6', .56*np.exp(-((X-x)/440)**2-((Y-y)/160)**2))
    nebula = grain(W, H, 235, 98, 8, .60)
    drift = grain(W, H, 163, 86, 5)
    band = np.exp(-((Y+.36*X-680+drift*25)/127)**2)
    sky += (np.maximum(0, 1+nebula*.62)*band)[..., None]*[20, 17, 32]
    sky += (nebula+drift*.4)[..., None]*[2., 2.8, 4.3]
    wave = 334 - .22*(X-400) + 96*np.sin(.00375*(X-276))
    aurora(sky, wave, .38, 175, '3275a4')
    wave = 245+135*np.sin((X-278)*.0043)+27*np.sin((X-400)*.0098)
    wave -= 134*np.exp(-((X-2280)/359)**2)
    mint = .49+.42*np.cos((X-530)*.00418)
    aurora(sky, wave, mint, 137, '26e082')
    aurora(sky, 347-117*np.cos(X*.0036)+42*np.cos(X*.008),
           .23+.22*np.sin(X*.0062), 95, '47ac92')
    sky[...,2] -= np.exp(-np.abs(wave-Y)/90)*24*mint
    stars = np.zeros_like(sky)
    for i in range(4350):
        x, y = R.randrange(W), R.randrange(755)
        if i > 2110 and band[y, x]+.15 < R.random():
            continue
        r = .33 + .98 * R.random()**3
        ink = np.array(rgb(pick(['c7eeff', 'ffe7bd', '90e1ff', 'ffeebc', 'c7f1ff'])))
        val = (.3 + R.random()*.8)*(1-(y/795)**2)
        if i < 42:
            r = U(1.4, 2.5)
            val = 1.28
            h = round(U(5, 12))
            for dx, dy in [(h*3//4, 0), (0, h)]:
                cv2.line(stars, (x-dx, y-dy), (x+dx, y+dy), tuple(ink*.58), 1)
        cv2.circle(stars, (x*16, y*16), round(r*16), tuple(ink*val), -1, shift=4)
    sky += blur(stars, .52) + blur(stars, 3)*1.25 + blur(stars, 9)*2.45
    return sky


def bank(sky, masses, palette, alpha, wind, scale):
    # Paint a single backlit cloud bank. Displace a union of puffs, then shade
    # its inner edges, irregular sunward rim and the taller lobes separately.
    x0 = max(0, math.floor(min(x-r*1.6 for x,y,r,h in masses)))
    x1 = min(W, math.ceil(max(x+r*1.6 for x,y,r,h in masses)))
    y0 = max(0, math.floor(min(y-h*1.7 for x,y,r,h in masses)))
    y1 = min(H, math.ceil(max(y+h*1.7 for x,y,r,h in masses)))
    w, h = x1-x0, y1-y0
    local = sky[y0:y1, x0:x1]
    noise = grain(w, h, 54*scale, 29*scale, 6, .58)
    ripple = grain(w, h, 87*scale, 13*scale, 5)
    dx = X[:,x0:x1] + noise*scale*9
    dy = Y[y0:y1] + (noise*4.9+ripple*2.2)*scale
    density = np.full((h, w), -1e3, 'f')
    for cx, cy, rx, ry in masses:
        for j in range(8 if ry>32 else 2):
            if j == 0:
                x,y,r,s = cx,cy,rx,ry
            else:
                t = U(-1, 1)
                x, y = cx+t*rx*.86, cy-U(.15,.86)*ry*math.sqrt(1-t*t)
                r, s = U(.16, .39)*rx, U(.16, .54)*ry
            col = (dx-x)+(dy-y)*wind
            d = (1 - np.sqrt((col/r)**2+((dy-y)/s)**2))*s
            np.maximum(density, d, out=density)
    plane = saturate(.45+density/(3.6*scale))
    sun = saturate(.43+cv2.Sobel(blur(density, 2.8), cv2.CV_32F, 0, 1)*.10)
    shade = .12+.15*noise+.09*ripple + .35*sun
    shade += np.exp(-np.maximum(0,density)/(13*scale))*sun*.84
    shade += ((dy-y0)/h-.5)*.43
    c = ramp(shade, [(0,palette[0]),(.47,palette[1]),(.83,palette[2]),(1.23,palette[3])])
    opacity = (plane*.85+blur(plane, 4)*.15)*alpha
    paint(local, c, opacity)


def atmosphere(sky):
    lilac = ['304785', '595e9e', '9386c1', 'ffb5b3']
    ink = ['192560', '283d7e', '4573b5', '87e8e7']
    jade = ['3967a2', '538eb7', '6fb9cc', 'beffe1']
    bank(sky, [(122, 444, 550, 26), (568, 423, 332, 19), (883, 432, 105, 6),
               (995, 406, 159, 8)], jade, .29, .8, .39)
    bank(sky, [(2343, 358, 303, 42), (2040, 393, 312, 24),
               (1811, 418, 195, 13), (1622, 425, 124, 5)], lilac, .46, -.4, .43)
    bank(sky, [(830, 675, 359, 51), (650, 625, 275, 72), (896, 646, 143, 39),
               (1045, 658, 135, 19), (1295, 674, 180, 11)], jade, .69, -.36, .67)
    bank(sky, [(1794, 643, 295, 54), (1635, 662, 165, 20), (1544, 652, 157, 11),
               (2120, 547, 255, 132), (1939, 594, 161, 49)], lilac, .8, .50, .77)
    bank(sky, [(40, 530, 275, 215), (299, 542, 260, 106), (514, 597, 200, 63),
               (686, 610, 192, 23), (790, 622, 139, 15)], lilac, .87, -.41, .94)
    bank(sky, [(-10, 342, 197, 175), (173, 439, 192, 107), (279, 485, 218, 60),
               (444, 518, 222, 29), (593, 540, 141, 10)], ink, .90, -.56, 1.1)
    bank(sky, [(2510, 520, 319, 220), (2308, 537, 204, 101), (2199, 567, 153, 53),
               (1907, 606, 301, 20), (1703, 619, 112, 12)], ink, .94, .48, 1.1)
    bank(sky, [(117, 732, 458, 168), (501, 714, 271, 86), (704, 732, 250, 40),
               (901, 747, 183, 12)], ink, .76, -.27, .88)
    for i in range(3):
        x = [815, 1480, 1660][i]
        y = [508, 610, 559][i]
        bank(sky, [(x, y, 147, 6), (x+120, y-8, 93, 4)], jade, .42, 0, .25)


def mountains(sky):
    # The flanks of each pass rise through a layer of luminous mist.
    layers = [
        ([535,609,681,598,624,738,762,785,724,791,840,833,816,743,702,661,
          726,714,609,672,629], '4972a5', 'a8e3d3', 29),
        ([516,600,731,705,657,746,806,781,846,868,890,863,816,856,800,738,
          693,760,688,593,494], '344e88', '89bbc6', 24),
        ([595,652,734,691,736,787,832,894,878,919,963,929,889,847,779,831,
          788,816,726,618,598], '283b72', '657eab', 17),
        ([634,737,716,785,836,859,907,890,940,980,984,984,959,895,900,869,
          834,776,778,692,641], '161f49', '495b8a', 11)]
    for j, (profile, top, bottom, amp) in enumerate(layers):
        line = np.interp(X, np.linspace(0,W,len(profile)), profile).astype('f')
        line += grain(W,1,59,1,7,.60)*amp*.56
        line += grain(W,1,6,1,3)*1.7
        if j > 0:
            trees = np.zeros(W,'f')
            for _ in range(W//2):
                x = R.randrange(5,W-5)
                d = U(1, 5+j*3)
                for k in range(-3,4):
                    trees[x+k] = max(trees[x+k],d-abs(k)*4)
            line -= trees
        dist = Y-line
        haze = saturate((Y-555-j*65)/290)
        mountain = np.empty_like(sky)
        mountain[:] = rgb(top)
        paint(mountain, bottom, haze**1.55)
        side = (1280-X)/1280
        lit = saturate(.13+cv2.Sobel(blur(line, 3),cv2.CV_32F,1,0)*side*.105)
        offset = X+np.minimum(120,np.maximum(0,dist))*(side*.68+grain(W,H,105,84,4)*.19)
        lit = np.interp(offset, X[0], lit[0]).astype('f')*np.exp(-np.abs(dist)/44)
        paint(mountain,'83c7d5',lit*(.17-j*.024))
        paint(sky,mountain,saturate(dist+1)*(.81+j*.06))
        for x in (694, 1840):
            fog = np.exp(-((X-x)/464)**2-((Y-770-j*47)/52)**2)
            paint(sky,'eed2e0',fog*.24)
    paint(sky,'fff1d1', .44*np.exp(-((X-1280)/365)**2-((Y-970)/102)**2))


def sky_plane():
    sky = night()
    atmosphere(sky)
    mountains(sky)
    sky += rng.standard_normal((H, W, 1), dtype='f')*1.25
    return Image.fromarray(np.clip(sky, 0, 255).astype('uint8'))


class Ink:
    """A supersampled vector layer in the shared 2560 x 960 stage coordinates."""

    def __init__(self):
        self.im = Image.new('RGBA', (W*AA, H*AA))
        self.d = ImageDraw.Draw(self.im)
        self.dy = 0

    def point(self,x,y):
        return round(x*AA),round((y+self.dy)*AA)

    def line(self, path, ink, width=1):
        self.d.line([self.point(x,y) for x,y in path], color(ink),
                    max(1, round(width*AA)), joint='curve')

    def fill(self, path, ink):
        self.d.polygon([self.point(x,y) for x,y in path], color(ink))

    def oval(self, x, y, w, h, ink, stroke=None):
        box = (*self.point(x-w,y-h),*self.point(x+w,y+h))
        if stroke is None:
            self.d.ellipse(box, color(ink))
        else:
            self.d.ellipse(box, outline=color(ink), width=max(1, round(stroke*AA)))

    def box(self, left, top, right, bottom, ink):
        self.d.rectangle((*self.point(min(left,right),min(top,bottom)),
                          *self.point(max(left,right),max(top,bottom))),color(ink))

    def wash(self, path, *inks, horizontal=False):
        points = [self.point(x,y) for x,y in path]
        xx, yy = zip(*points)
        x, y = min(xx), min(yy)
        size = (max(xx)-x+1, max(yy)-y+1)
        mask = Image.new('L',size)
        ImageDraw.Draw(mask).polygon([(i-x,j-y) for i,j in points],255)
        strip = Image.new('RGB',(len(inks),1) if horizontal else (1,len(inks)))
        strip.putdata([color(c) for c in inks])
        self.im.paste(strip.resize(size, Image.Resampling.BILINEAR), (x,y), mask)

    def image(self):
        return self.im.resize((W,H), Image.Resampling.LANCZOS)


def curve(a, b, c, steps=18):
    return [tuple((1-t)**2*i+2*(1-t)*t*j+t*t*k for i,j,k in zip(a,b,c))
            for t in (s/steps for s in range(steps+1))]


def diamond(x, y, w, h, ink):
    pen.fill([(x-w,y), (x,y-h), (x+w,y), (x,y+h)],ink)


def glint(x, y, size, ink='fffbd5'):
    diamond(x,y,size*.19,size,ink)
    diamond(x,y,size*.72,size*.15,ink)


def brass(x, y, r):
    pen.oval(x,y,r,r,'6c4148')
    pen.oval(x,y-r*.24,r*.96,r*.72,'ed9c4b')
    pen.oval(x-r*.25,y-r*.48,r*.48,r*.33,'fff4ae')


def lamp(x, y, r, squash=1.21, gold=False):
    # Pleated silk, a turned cap and a split cord. The lit core drives bloom.
    h = r*squash
    pen.line([(x,y+h*.86),(x,y+h*1.54)],'c56a4b', r*.16)
    for n in (-1, 0, 1):
        pen.line([(x,y+h*1.37),(x+(n+.22)*r*.17,y+h*1.96)],'f99459',r*.079)
    pen.box(x-.46*r,y-h*1.1,x+.46*r,y+h*1.1,'653042')
    pen.box(x-.42*r,y+h,x+.42*r,y+h*1.12,'fbb355')
    inks = (['c97125','fea639','ffdb66','fff6a7','ffffdc'] if gold
            else ['a43440','f8563f','ff8e4a','ffce6c','fff6bb'])
    for i,c in enumerate(inks):
        pen.oval(x,y-.02*h*i,r*(1-.16*i),h*(1-.09*i),c)
    if r >= 6:
        for s in (-1,1):
            pen.line(curve((x+s*.24*r,y-h),(x+s*1.16*r,y),(x+s*.24*r,y+h)),
                     'fdab4c',r*.067)
        pen.line([(x-.35*r,y-h),(x+.34*r,y-h)],'ffce73',r*.14)
        pen.oval(x-r*.31,y-h*.38,r*.16,h*.22,'fffde0')


def festoon(a,b,dip,n,r):
    x0,y0 = a
    x1,y1 = b
    def cord(t):
        return x0+t*(x1-x0), y0+t*(y1-y0)+4*t*(1-t)*dip
    path = [cord(i/64) for i in range(65)]
    pen.line(path,'192138',max(1,r*.21))
    pen.line([(x,y-1) for x,y in path],'d48555',max(.5,r*.075))
    for i in range(1,n+1):
        t = i/(n+1)
        x,y = cord(t)
        size = r*U(.74,1.18)
        drop = size*U(1.53,2.14)
        pen.line([(x,y),(x,y+drop)],'653347',max(.7,r*.103))
        lamp(x,y+drop,size,U(.93,1.28),i%3==2)
    for j in range(2*n+2):
        x,y = cord((j+.5)/(2*n+2))
        pen.oval(x,y,r*.135,r*.135,'ffeb95')


def rail(x, y, w, h, ink='282140'):
    n = max(3,round(w/h*.82))
    for i in range(n+1):
        a = x-w/2+w*i/n
        pen.line([(a,y),(a,y-h)],ink,h*.21)
        pen.line([(a-h*.065,y-h*.7),(a-h*.065,y-h)],'c2774a',h*.055)
        if i%3 == 0:
            brass(a,y-h,h*.158)
    for v in (.35,.90):
        pen.line([(x-w/2,y-v*h),(x+w/2,y-v*h)],ink,h*.156)
    pen.line([(x-w/2,y-h),(x+w/2,y-h)],'fecc73',h*.074)


def roof(x, y, w, rise, style=0, finials=False):
    """The y argument is the lower eave at its centre. Tiles follow the hip."""
    side = 1 if x<1280 else -1
    half, lip = w*.5, w*.052
    slope = (.20 if finials else .51 if style%2 else .60)
    tip = w*(.118 if finials else .086)
    shift = (0 if finials else w*.068*side)
    def r(t,v):
        # v=0 is the straight ridge, v=1 the upturned eave.
        px = x+shift*(1-v)+t*half*(slope+v*(1-slope))
        py = y-rise*(1-v)**1.43 - tip*abs(t)**4*(.24+.76*v)
        return px,py
    def across(v,offset=0,a=-1,b=1):
        return [(px,py+offset) for px,py in
                (r(a+(b-a)*i/42,v) for i in range(43))]
    def down(t):
        return [r(t,i/16) for i in range(17)]
    pen.wash(across(1)+across(1,lip,-.78,.78)[::-1],'502c46','201931','0f172f')
    for t in range(-12,13):
        ax,ay = r(t/12,1)
        pen.line([(ax,ay),(x+(ax-x)*.94,ay+lip*.63)],'ac5d42',w*.009)
    # The near roof catches blue skylight. One wing faces the valley.
    palettes = [('24385e','32649a','193156'),('222649','354775','1b2449'),
                ('18335a','26678a','1b3658'),('32335f','4b527e','1a2950')]
    p = palettes[style%4]
    pen.wash(across(0)+down(1)+across(1)[::-1]+down(-1)[::-1],*p)
    for s in (-1,1):
        pen.wash(down(s)+down(.70*s)[::-1], p[0], '366f91' if side==s else '20264c', p[2])
    n = max(5,round(w/14))
    for i in range(-n,n+1):
        t = i/n
        arc = down(t)
        pen.line(arc,'152745',w*.009)
        off = w*.0035*side
        pen.line([(a+off,b) for a,b in arc],pick(['4678a1','45719b','4a8cac']),w*.0039)
        if i%3==0:
            pen.line(arc[4:R.randint(6,13)],'79bbcb',w*.0029)
        a,b=arc[-1]
        pen.oval(a,b,w*.010,w*.008,'131d37')
        pen.oval(a,b-w*.002,w*.005,w*.004,'dc9155')
    for v in (.33,.53,.78):
        pen.line(across(v),'263a60',w*.004)
    for arc in [across(0),down(1),down(-1),across(1)]:
        pen.line(arc,'111b39',w*.022)
        pen.line([(a,b-w*.004) for a,b in arc],'bc7347',w*.013)
        pen.line([(a,b-w*.010) for a,b in arc],'ffda83',w*.0056)
    pen.line(across(1,-w*.017,-.70,.64),'68c5d5',w*.004)
    for s in (-1,1):
        a,b = r(s,1)
        arc = curve((a-s*.08*w,b+.06*w),(a,b+.005*w),(a+s*w*.024,b-w*.04))
        pen.line(arc,'192341',w*.024)
        pen.line(arc,'df9c52',w*.012)
        brass(*arc[-1], w*.011)
        a,b = r(s,0)
        brass(a,b,w*.014)
        if finials:
            pen.line([(a,b),(a+s*w*.017,b-w*.052)],'f6b958',w*.008)
            diamond(a+s*w*.017,b-w*.052,w*.011,w*.028,'fff19e')
            a,b = r(s*.87,1)
            pen.line([(a,b+lip*.5),(a,b+w*.134)],'592e43',w*.008)
            lamp(a,b+w*.139,w*.035,1.47)


def window(x,y,w,h,level=1,arch=False):
    # y is the bottom sill.
    pen.box(x-w*.62,y-h*1.06,x+w*.62,y+h*.06,'19172e')
    if level:
        inks = [('d66740','ffad50','fff8ac'),('ce5e45','ff9950','ffca6d'),
                 ('aa5043','f77e48','ffbd59'),('2f6e9a','65b9c2','affee9')][level-1]
        pen.wash([(x-w*.5,y),(x-w*.5,y-h),(x+w*.5,y-h),(x+w*.5,y)],*inks)
    else:
        pen.box(x-w*.5,y-h,x+w*.5,y,'344774')
    if arch:
        pen.oval(x,y-h,w*.61,w*.61,'1c1831')
        pen.oval(x,y-h,w*.49,w*.49,inks[0] if level else '344774')
    ink = '653343' if level else '17213a'
    pen.line([(x,y-h),(x,y)],ink,w*.078)
    for v in (.23,.73):
        pen.line([(x-w*.5,y-h*v),(x+w*.5,y-h*v)],ink,w*.06)
    pen.line([(x-w*.56,y),(x+w*.56,y)],'e89a5c' if level else '4c5d7a',w*.088)


def home(x,y,w,stories=1,style=0,hero=False):
    s = w*U(.32,.40)
    hw = .36*w
    for i in range(stories):
        b = y-i*s
        t = b-s
        wall = pick(['674258','8e5351','645070','385379','51425f'])
        pen.wash([(x-hw,b),(x-hw,t),(x+hw,t),(x+hw,b)],
                 '141730',wall,'31263e')
        face = 1 if x>1280 else -1
        pen.box(x-hw*face,b-s,x-hw*.6*face,b,'292441')
        for a in (-1,-.56,.52,1):
            px = x+hw*a
            pen.line([(px,t),(px,b)],'221b30',.028*w)
            pen.line([(px-.011*w,t),(px-.011*w,b)],'ae6044',.006*w)
        for j in (-2,-1,0,1,2):
            level = pick([1,1,1,2,3,0,0] if hero else [1,2,2,3,0,0,0,4])
            window(x+j*hw*.385,b-s*.14,w*.081,s*.54,level,style==2)
        pen.box(x-hw*1.12,b-w*.042,x+hw*1.12,b,'28203b')
        pen.line([(x-hw*1.13,b-w*.042),(x+hw*1.13,b-w*.042)],'cd8151',.009*w)
        if i>0 or hero:
            rail(x,b-w*.02,2.13*hw,w*.086)
        if hero:
            for dx in (-.37,.37):
                a = x+dx*w
                pen.line([(a,t),(a,t+w*.135)],'5d3338',w*.01)
                lamp(a,t+w*.144,w*.038,1.32)
        if i<stories-1:
            roof(x,b-s+w*.04,w*.93,w*.095,style)
    y -= s*stories
    rise = w*U(.20,.28)
    if hero and style%2:
        px = x+(.23 if x<1280 else -.23)*w
        pen.box(px-w*.048,y-rise*1.3,px+w*.044,y,'1d2342')
        pen.box(px-w*.061,y-rise*1.3,px+w*.055,y-rise*1.2,'48658a')
    roof(x,y+w*.02,w,rise,style)
    if hero and w>108:
        # Raised gable and round attic light.
        for side in (-1,1):
            a = x+side*w*.154
            b = y-.13*w
            pen.fill([(x,b-w*.047),(x,y),(a,y)],'482b42')
            path = curve((x,b-w*.061),(x+side*w*.057,b+w*.048),(a,y-w*.02))
            pen.line(path,'181932',w*.049)
            pen.line(path,'5185a3',w*.022)
            pen.line(path,'ffbc68',w*.011)
        pen.oval(x,y-.07*w,w*.047,w*.047,'211933')
        pen.oval(x,y-.07*w,w*.035,w*.035,'ffc36b')
        pen.line([(x,y-.105*w),(x,y-.035*w)],'853c3e',w*.006)
        pen.line([(x-w*.035,y-.07*w),(x+w*.035,y-.07*w)],'853c3e',w*.006)


def spire(x, y, length, star=False):
    z = length/100
    p = x, y-length
    pen.wash([(x-11*z,y+5*z),p,(x+11*z,y+5*z)],'1b2039','9d6745','fff2a6','5d3847',
             horizontal=True)
    for i,r in [(0,16),(9,10),(22,7),(29,5),(38,3)]:
        brass(x,y-i*z,r*z)
    for s in (-1,1):
        path = curve((x,y-z*12),(x+s*28*z,y-z*10),(x+s*22*z,y-z*38))
        pen.line(path,'f2bf60',z*2.4)
        brass(*path[-1],3*z)
    if star:
        a,b = x,y-66*z
        pen.oval(a,b,20*z,20*z,'273158',4*z)
        pen.oval(a,b,19*z,19*z,'ffd777',2*z)
        diamond(a,b,13*z,22*z,'f4b451')
        diamond(a,b,8*z,19*z,'ffffc0')
        diamond(a,b,27*z,4*z,'ffdf70')
        glint(a,b,12*z)
    brass(*p,3*z)
    glint(*p,9*z)


def deck(x,y,w,brace=.16):
    for side in (-1,1):
        for n in (.22,.33,.43):
            a,b = x+w*side*n,y+w*.03
            pen.line([(a,b),(a-side*brace*w,b+brace*w)],'201d3a',w*.046)
            pen.line([(a,b),(a-side*brace*w,b+brace*w)],'92483d',w*.019)
    pen.wash([(x-w*.5,y),(x+w*.5,y),(x+w*.43,y+w*.07),(x-w*.43,y+w*.07)],
             '231b35','6d3840','211a34')
    for n in range(-8,9):
        diamond(x+w*.053*n,y+w*.033,w*.012,w*.023,'c37143')
    pen.line([(x-w*.51,y),(x+w*.51,y)],'111832',w*.032)
    pen.line([(x-w*.51,y),(x+w*.51,y)],'fabd62',w*.011)
    rail(x,y,w*.94,w*.092)


def post(x,y,w,h):
    pen.wash([(x-w*.5,y),(x-w*.5,y-h),(x+w*.5,y-h),(x+w*.5,y)],
             '251b35','884337','491f32','1d1832',horizontal=True)
    for t in (0,.12,.88,.96):
        pen.box(x-w*.72,y-h*t-w*.46,x+w*.72,y-h*t,'29213e')
        pen.line([(x-w*.68,y-h*t),(x+w*.68,y-h*t)],'f3ab53',w*.16)


def beacon(x):
    # Battered masonry flares into a lantern room with a suspended star prism.
    pen.wash([(x-96,797),(x-44,471),(x+44,471),(x+96,797)],
             '171c42','364a74','595384','a78589','423858',horizontal=True)
    for i in range(12):
        y = 545+i*20
        h = 44+(y-471)*.159
        pen.line([(x-h,y),(x+h,y)],'343151',1.4)
        for a in (-.58,-.12,.37,.79):
            p = x+h*(a+(.12 if i%2 else -.06))
            pen.line([(p,y),(p,y+20)],'574566',1.1)
    for side in (-1,1):
        for d in (1,.79):
            pen.line([(x+side*48*d,511),(x+side*96*d,798)],'1d213f',9)
            pen.line([(x+side*48*d+3,511),(x+side*96*d+3,798)],'bf7754',2)
    for y in (595,723):
        for j in (-1,0,1):
            window(x+j*(28 if y==595 else 36),y,12 if y==595 else 15,
                   26 if y==595 else 43, (j+1)%3+1,True)
    deck(x,642,170)
    roof(x,631,204,34,0,True)
    deck(x,520,216,.126)
    # The room remains transparent beside the beacon to reveal the sky.
    for side in (-1,1):
        a = x+side*63
        post(a,500,12,114)
        post(x+side*48,500,5,110)
        pen.line(curve((x,394),(a,397),(a,443)),'472438',13)
        pen.line(curve((x,398),(a,400),(a,446)),'ffbb5c',3)
        pen.line([(a,440),(a+side*15,411)],'552b3d',6)
    pen.oval(x,493,57,11,'9c4d3f')
    pen.oval(x,490,55,10,'ffcb68')
    pen.oval(x,489,41,6,'653044')
    for radius in (41,36):
        pen.oval(x,447,radius,radius,'ffc558',2)
    for i in range(12):
        a = i*TAU/12
        brass(x+41*math.cos(a),447+41*math.sin(a),2.5)
    for w,h,c in [(24,50,'fc993d'),(19,44,'ffd267'),(12,41,'fffbb2')]:
        diamond(x,446,w,h,c)
    diamond(x,446,50,6,'fffccd')
    glint(x,446,30,'ffffff')
    pen.oval(x,445,7,7,'ffffff')
    rail(x,504,151,16)
    deck(x,502,185,.07)
    roof(x,393,222,72,2,True)
    for s in (-1,1):
        path = curve((x,305),(x+s*23,365),(x+s*106,362))
        pen.line(path,'223455',10)
        pen.line(path,'6cccce',4)
        pen.line(path,'ffdc83',1.8)
    spire(x,314,106,True)


def clock_face(x,y,r):
    for size,ink in [(1.27,'161a37'),(1.22,'b56541'),(1.18,'ffcf6c'),
                     (1.14,'281f39'),(1.05,'fbb957'),(1,'ffda82'),
                     (.84,'d28241'),(.82,'ffe79c')]:
        pen.oval(x,y,r*size,r*size,ink)
    for j in range(60):
        a = TAU*j/60
        dx,dy = math.sin(a)*r,-math.cos(a)*r
        if j%5:
            pen.line([(x+dx*.93,y+dy*.93),(x+dx*.97,y+dy*.97)],'a95032',1.5)
        else:
            pen.fill([(x+dx*.97,y+dy*.97),(x+dx*.86+dy*.041,y+dy*.86-dx*.041),
                      (x+dx*.69,y+dy*.69),(x+dx*.86-dy*.041,y+dy*.86+dx*.041)],
                     '402038')
            brass(x+dx*1.092,y+dy*1.092,r*.036)
    for t in (.62,.54,.20):
        pen.oval(x,y,r*t,r*t,'d88a48',1)
    for j in range(8):
        a=TAU*j/8
        diamond(x+r*.48*math.sin(a),y+r*.48*math.cos(a),2.1,4,'d79144')
    for a,l in [(.61,.81),(-1.09,.65)]:
        dx,dy = math.sin(a)*r,-math.cos(a)*r
        pen.fill([(x-dx*.18,y-dy*.18),(x+dx*l*.7+dy*.069,y+dy*l*.7-dx*.069),
                  (x+dx*l,y+dy*l),(x+dx*l*.7-dy*.069,y+dy*l*.7+dx*.069)],'231932')
    pen.oval(x,y,r*.092,r*.092,'44223d')
    brass(x,y,r*.059)


def clocktower(x):
    pen.wash([(x-86,845),(x-85,425),(x+86,425),(x+86,845)],
             '1d2243','4d3451','8c5055','29233f')
    for s in (-1,1):
        post(x+s*79,806,16,384)
        post(x+s*66,806,6,384)
        for j in (0,1,2):
            a = x+s*(62-j*15)
            window(a,717,9,59-5*j,2 if j else 1,True)
    for i in (-1,0,1):
        window(x+i*19,716,14,61,1,True)
    deck(x,733,199)
    deck(x,615,222)
    roof(x,625,248,38,1,True)
    for i in range(-3,4):
        window(x+i*19,575,10,113,3)
    for side in (-1,1):
        for dy in (0,111):
            diamond(x+side*62,463+dy,6,10,'febc62')
        a = x+side*97
        pen.line([(a,392),(a,512)],'5f3742',3)
        for y in (456,486,515):
            lamp(a,y,8.6,1.33,y==486)
    pen.box(x-63,381,x+63,426,'292344')
    for i in range(-3,4):
        window(x+i*16,421,11,34,(i%2)+1,True)
    deck(x,431,187,.08)
    clock_face(x,519,60)
    roof(x,384,259,100,0,True)
    # Scroll braces and the brass crown extend over the luminous dial.
    for side in (-1,1):
        path = curve((x,280),(x+side*41,367),(x+side*126,351))
        pen.line(path,'162141',11)
        pen.line(path,'d69448',5.5)
        pen.line(path,'ffef94',2.3)
        pen.line(curve((x,285),(x+side*12,347),(x+side*56,370)),'62c3cc',3)
    diamond(x,348,16,30,'ffcc60')
    diamond(x,348,11,24,'203456')
    glint(x,348,14)
    spire(x,282,85,False)


def pavilion(x,y,w,h):
    pen.wash([(x-w*.33,y),(x-w*.29,y-h),(x+w*.29,y-h),(x+w*.33,y)],
             '171939','60364a','26203b')
    for i in (-2,-1,0,1,2):
        window(x+i*w*.098,y-h*.67,w*.062,h*.25,pick([1,1,2,3]),True)
    for s in (-1,1):
        post(x+s*w*.27,y-h*.63,w*.061,h*.37)
    deck(x,y-h*.62,w*.8)
    roof(x,y-h*.55,w*.98,w*.16,2)
    roof(x,y-h,w,w*.38,0,True)
    spire(x,y-h-w*.38,w*.41)


def bridge():
    # Build the spandrels directly, leaving sky visible in the five openings.
    def top(x):
        return 889+48*min(1,abs((x-1280)/352))**1.65
    def arc(x,r,h):
        return [(x-r*math.cos(TAU*i/96), 965-h*math.sin(TAU*i/96)) for i in range(49)]
    arches = [(1009,50,25),(1120,53,39),(1280,94,55),(1440,53,39),(1551,50,25)]
    span = [(x,top(x)) for x in range(910,1651,2)]
    lower = [(910,967)]
    for x,r,h in arches:
        lower += arc(x,r,h)
    pen.wash(span+[(1650,967)]+lower[::-1],'424774','2c3661','293555')
    for x,r,h in arches:
        pen.line(arc(x,r,h),'262647',9)
        pen.line(arc(x,r+4,h+4),'8cb0ca',2.2)
        pen.line(arc(x,r+6,h+6),'ffd586',1.1)
        for j in range(1,16):
            a = TAU*j/32
            px,py = x-(r+4)*math.cos(a),965-(h+4)*math.sin(a)
            pen.line([(px,py),(px-4*math.cos(a),py-4*math.sin(a))],'3e466e',1.8)
    for x in (1062,1180,1380,1498):
        y = top(x)
        pen.box(x-5,y,x+5,963,'222744')
        pen.box(x-6,y,x-3,963,'6584a3')
        pen.line([(x,y-1),(x,y-32)],'35223f',3)
        pen.line([(x-12,y-31),(x+12,y-31)],'313051',3)
        for s in (-1,1):
            lamp(x+8*s,y-23,4.9,1.28)
    for a,b in span[::4]:
        pen.line([(a,b),(a,b-9)],'201d40',1.5)
    for d,w,c in [(0,7,'30294b'),(1,1.5,'ffba65'),(-8,2,'24223d'),(-9,1,'ffe5ad')]:
        pen.line([(x,y+d) for x,y in span],c,w)
    for x in range(928,1640,32):
        y = top(x)
        pen.line([(x,y),(x,y-15)],'352740',3)
        brass(x,y-14,2.4)
        pen.oval(x,y-16,2.5,2.7,'fffdb8')


def cedar(x,y,h,depth=0):
    colors = [('273c6a','365981','5e8eab'),('132646','1b4260','3a7780'),
              ('0f1934','142d43','285565')][depth]
    pen.line([(x,y),(x,y-h)],colors[0],h*.045)
    for j in range(10):
        v = .86-j*.082
        a,b = x,y-h+h*v
        w = h*(.035+.17*v)*U(.68,1.16)
        for s in (1,-1):
            p = [(a,b-h*.21),(a+s*w*.58,b-h*.088),(a+s*w,b+U(-.05,.01)*h),
                 (a+s*w*.74,b),(a+s*w*.46,b+.024*h),(a,b+.062*h)]
            pen.fill(p,colors[0 if s<0 else 1])
            if R.random()>.3:
                pen.line(p[:3],colors[2],h*.011)


LEAF = [
    ('101e38','12384e','1c5260','297582','66a39d'),
    ('211d3e','412544','77394f','c25568','ffab88'),
    ('181f3c','232e59','3e497e','666db0','bf9cdc'),
    ('191f39','36324b','80374c','dc644c','ffb052')]


def leaf(x,y,length,t,ink,ratio=.29):
    u,v = length*math.cos(t),length*math.sin(t)
    pen.fill([(x,y),(x+u*.38-v*ratio,y+v*.38+u*ratio),(x+u,y+v),
              (x+u*.60+v*ratio,y+v*.60-u*ratio)],ink)


def tuft(x,y,r,pal):
    """Small facets of leaf colour gathered around a dark irregular silhouette."""
    c = LEAF[pal]
    pen.oval(x,y,r*.84,r*.49,c[0])
    for j in range(13):
        t = TAU*j/13
        u,v = math.cos(t),math.sin(t)
        w = U(.14,.35)*r
        a,b = x+u*r*.77,y+v*r*.45
        pen.oval(a,b,w,.59*w,c[1 if v<0 else 0])
    for j in range(32):
        t = U(0,TAU)
        u,v = math.cos(t),math.sin(t)
        d = U(.11,1)
        a,b = x+u*r*d,y+v*r*.61*d
        w = U(.061,.20)*r
        i = max(0,min(3,int(1.15-v*1.37+U(-.67,.91))))
        pen.oval(a,b,w,w*U(.39,.64),c[i])
        if i>=2:
            for k in range(3):
                m,n = a+U(-w,w),b+U(-w,0)
                pen.fill([(m-w*.45,n+w*.2),(m+w*.42,n-w*.42),(m+w*.63,n),(m,n+w*.26)],c[i+1])
    state = R.getstate()
    for j in range(int(26+r*1.12)):
        t = U(0,TAU)
        u,v = math.cos(t),math.sin(t)
        d = U(.47,1.14)
        a,b = x+u*r*d,y+v*r*.62*d
        w = U(.065,.23)*r
        i = max(0,min(3,int(1.35-v*1.13+U(-.66,.86))))
        for k in range(3):
            angle = t+U(-.8,.8)
            leaf(a+U(-.5,.5)*w,b+U(-.5,.5)*w,w*U(.5,1.31),angle,
                 c[i if k or i<2 else i+1])
    R.setstate(state)


def tree(x,y,h,pal=0,lean=0):
    def limb(a,b,t,length,w,order):
        cx,cy = a+length*math.cos(t),b-length*math.sin(t)
        mx,my = (a+cx)*.5+U(-w,w),(b+cy)*.5+U(-w,w)
        pen.fill([(a-w,b),(mx-w*.8,my),(cx-w*.4,cy),(cx+w*.4,cy),(mx+w*.8,my),(a+w,b)],
                 '161833')
        pen.line([(a+w,b),(mx+w*.8,my),(cx+w*.4,cy)],'74424b',w*.24)
        if order:
            for s in (-1,1):
                limb(cx,cy,t+s*U(.34,.78),length*U(.56,.84),w*.56,order-1)
        else:
            tufts.append((cx,cy,h*U(.115,.185)))
    tufts = []
    limb(x,y,math.pi*.5-lean,h*.41,h*.048,3 if h>68 else 2)
    for a,b,r in sorted(tufts,key=lambda p:p[1],reverse=True):
        tuft(a,b,r,pal)


def shore(height, layer):
    cols = [('455284','334473','283767'), ('303154','282746','1b213f'),
            ('25233e','141d39','0e1830')][layer]
    for side in (0,1):
        def xx(a):
            return W-a if side else a
        path = [(xx(a),b) for a,b in height]
        pen.wash(path+[(path[-1][0],964),(path[0][0],964)],*cols)
        pen.line(path,'596990' if layer==0 else '4d4360',3)


def distant():
    bridge()
    shore([(-10,686),(340,714),(563,758),(726,818),(858,858),
           (937,891),(997,908),(1014,965)],0)
    for s in (-1,1):
        for j in range(130):
            a = U(0,994)
            y = 710+207*(a/998)**1.79
            x = 1280+s*(1280-a)
            cedar(x,y+5,U(29,134)*(1-.57*(a/1000)**2))
        for j in range(45):
            a = U(0,987)
            y = 724+198*(a/998)**1.79
            x = 1280+s*(1280-a)
            w = U(48,103)*(1-.48*(a/1000)**2)
            home(x,y,w,pick([1,2,2,3]),R.randrange(4))
        for j in range(120):
            a = U(0,971)
            y = 736+199*(a/998)**1.79+U(-23,43)
            x = 1280+s*(1280-a)
            r = U(.5,2)
            pen.oval(x,y,r,r,pick(['fdb471','fff18e','fc9954']))


def district():
    # The bell precinct sits higher than the fishing quarter to its left.
    shore([(-10,747),(306,761),(526,792),(698,825),(854,864),
           (915,916),(945,921),(970,964)],1)
    for x,y,h in [(106,740,186),(167,770,152),(332,776,208),(386,817,167),
                  (616,793,136),(144,756,223),(696,811,157),(785,840,122),
                  (1841,807,153),(1785,845,127),(1913,763,176),(2215,762,176),
                  (2259,770,219),(2412,782,280),(2491,761,166)]:
        cedar(x,y,h,1)
    pavilion(249,764,148,250)
    pavilion(1764,845,111,183)
    pavilion(2297,754,140,236)
    for a,b,w,n in [(43,773,158,2),(185,774,131,1),(356,795,175,2),
                    (641,835,120,2),(741,862,171,2),(834,882,96,2),
                    (918,927,94,1),(1618,930,89,1),(1705,892,150,1),
                    (1864,832,175,2),(2177,807,153,2),(2375,803,130,2),
                    (2510,809,219,2)]:
        home(a,b,w,n,R.randrange(4),True)
    for x,y,h,p in [(303,792,145,0),(611,835,190,2),(713,886,99,0),
                    (1781,858,126,2),(1932,806,151,0),(2336,832,126,1),
                    (226,801,120,1)]:
        tree(x,y,h,p,U(-.4,.4))
    pen.dy = 67
    clocktower(2052)
    pen.dy = 0
    beacon(512)
    festoon((303,513),(447,505),65,7,5)
    festoon((589,520),(782,729),37,9,5)
    festoon((1815,654),(1966,676),44,8,5.2)
    festoon((2139,674),(2256,575),52,6,5)


def quay():
    shore([(-8,834),(219,851),(372,863),(564,867),(752,907),
           (864,932),(960,940),(970,965)],2)
    for x,y,w,n,k in [(-20,876,224,2,1),(166,889,215,2,2),(329,875,154,1,0),
                      (435,888,136,2,3),(574,904,164,1,2),(708,918,138,1,1),
                      (832,941,123,1,2),(1643,946,94,1,3),(1745,934,132,1,2),
                      (1868,921,154,1,3),(2011,889,172,1,2),(2164,877,159,2,0),
                      (2321,863,176,1,3),(2506,882,264,2,2)]:
        home(x,y,w,n,k,True)
    for x,y,h,p,l in [(235,899,144,1,.14),(373,907,82,0,-.25),
                      (505,906,116,0,-.21),(643,930,119,1,.25),
                      (799,945,96,2,.37),(923,946,66,0,-.4),
                      (1681,956,85,1,.06),(1800,936,102,0,-.28),
                      (1939,924,145,1,-.2),(2103,901,109,2,-.20),
                      (2278,890,152,0,.28),(2392,894,151,1,-.29)]:
        tree(x,y,h,p,l)
    # Thick stone embankment, broken capstones and wooden rail, stepping down.
    for s in (-1,1):
        for j,(a,b,y) in enumerate([(-8,306,887),(306,545,899),(545,752,923),
                                    (752,897,943),(897,984,951)]):
            x0 = 1280+s*(1280-a)
            x1 = 1280+s*(1280-b)
            w = b-a
            pen.box(x0,y,x1,968,'111c38')
            for i in range(6):
                x = x0
                while abs(x-x0)<w-.01:
                    t = min(w-abs(x-x0),U(12,36))
                    pen.box(x,y+i*13,x-s*(t-.9),y+i*13+11,
                            pick(['24294a','17213f','2a2b4e','333152','192442']))
                    x -= s*t
            rail((x0+x1)/2,y,w,16-j*2)
            pen.box(x0,y,x1,y+3,'bc7351')
            for i in range(round(w/28)):
                x = x0-s*U(0,w)
                pen.line([(x,y+1),(x-s*U(3,12),y+1)],'ffdb78',1.6)
            if j<4:
                post(x1,y+5,7-j,54-j*8)
                lamp(x1,y-51+j*8,8-j)
            for i in range(2):
                tuft(x0-s*U(1,w),y+U(-7,3),U(13,31)-j*2,pick([0,0,2]))
    festoon((304,845),(545,857),22,9,6.8)
    festoon((2254,843),(2015,857),19,9,6.8)
    festoon((545,851),(752,885),26,8,5.1)
    festoon((2015,851),(1808,885),24,8,5.1)


def masonry():
    for side in [-1,1]:
        # Bronze rings, climbing plants and little mooring posts on the wall.
        for i,(a,b) in enumerate([(126,881),(287,886),(407,897),(535,896),(692,921)]):
            x = W-a if side>0 else a
            h = 41-4*i
            post(x,b+2,12-i,h)
            brass(x,b-h,7-i*.6)
            pen.oval(x,b+21,7,9,'14152b',4.6)
            pen.oval(x,b+21,6,8,'a9704e',1.7)
            if i:
                line = curve(prev,((x+prev[0])/2,b+45-4*i),(x,b-.52*h))
                pen.line(line,'16172d',3.5)
                pen.line(line,'95604e',1)
            prev = (x,b-.52*h)
            for j in range(4):
                u = x+U(-48,11)
                t = U(5,31)
                for k in range(round(t/3.1)):
                    v = b+k*3.1
                    u += U(-2,2)
                    leaf(u,v,U(4,9),U(.45,2.64),pick(['17273d','22445a','29576a','4b807d']))


def bough(side):
    # Edge-only framing with plum buds on the east, young willow on the west.
    x = (lambda a: a) if side<0 else (lambda a: W-a)
    y = 300 if side<0 else 344
    foliage = (['161e3b','203251','315171','367e89','7bc8b3'] if side<0 else
               ['251d43','492744','7f3b61','d46979','ffbd99'])
    for tip,dy,s in [(224,-28,1),(115,-79,.7),(245,62,.68),(95,139,.87)]:
        path = curve((x(-40),y+101),(x(tip*.5),y+dy-54),(x(tip),y+dy))
        for j,(p,q) in enumerate(zip(path,path[1:])):
            w = 1-j/(len(path)-1)
            pen.line([p,q],'121935',1+25*w*s)
            pen.line([(p[0],p[1]-9*w*s),(q[0],q[1]-9*w*s)],'594155',3*w*s)
        for j in range(4,19,2):
            cx,cy = path[j]
            a = cx-side*U(14,65)
            b = cy+U(-54,42)
            pen.line(curve((cx,cy),((cx+a)/2,b),(a,b)),'222040',2.5)
            for k in range(95):
                t = U(0,TAU)
                d = U(.05,1.17)
                u,v = math.cos(t)*d,math.sin(t)*d
                px,py = a+u*49,b+v*29
                n = max(0,min(4,int(1.55-v*1.57+U(-1.4,1.02))))
                if side<0:
                    leaf(px,py,U(7,23),t-.46,foliage[n],.18)
                else:
                    r = U(1.8,5.3)
                    pen.oval(px,py,r*1.23,r,foliage[n])
                    if n>1 and R.random()<.42:
                        for z in range(5):
                            leaf(px,py,r*1.32,z*TAU/5,foliage[n+1 if n<4 else 4],.41)
                        pen.oval(px,py,1,1,'ffd986')
    px,py = x(138),y+23
    pen.line([(px,py-27),(px,py+104)],'352037',2.4)
    for j in range(5):
        brass(px,py+12+j*8,2.5)
    lamp(px,py+82,20,1.34,False)


def wings():
    # Overhanging branches and the near loop of festival lamps.
    for s in (-1,1):
        x = (lambda a: a) if s<0 else (lambda a: W-a)
        v = 62 if s<0 else -17
        tree(x(-53),906,313+v,0,-s*.20)
        tree(x(65),893,177,2,-s*.31)
        for a,b,r in [(13,855,85),(96,881,63),(155,929,53),(12,955,73),
                      (211,949,49),(315,963,37),(416,961,23)]:
            tuft(x(a),b,r,pick([0,0,0,2]))
        festoon((x(-18),467-v),(x(281),746),80,7,12.9)
    masonry()
    bough(-1)
    bough(1)


def town_plane():
    global pen
    all_town = Image.new('RGBA',(W,H))
    for draw, haze, tint in [(distant,.26,'5792b8'),(district,.095,'5879b2'),
                             (quay,.03,'985479'),(wings,0,'000000')]:
        pen = Ink()
        draw()
        layer = pen.image()
        if haze:
            veil = Image.new('RGB',(W,H),rgb(tint))
            toned = Image.blend(layer.convert('RGB'),veil,haze)
            toned.putalpha(layer.getchannel('A'))
            layer = toned
        all_town.alpha_composite(layer)
        del pen
    pixels = np.array(all_town,'f')/255
    a = pixels[...,3]
    base = pixels[...,:3]
    hot = saturate((base[...,0]-.62)*2.4)*a
    # Keep the dial's dark divisions distinct from the luminous face.
    clock = saturate((83-np.hypot(X-2052,Y-586))/12)
    hot *= 1-.84*clock
    radiance = sum(blur(hot,s)*p for s,p in [(2,.15),(7,.39),(17,.51),(42,.56)])
    # Long, soft anamorphic glint at the floating prism.
    glimmer = np.exp(-((X-512)/156)**2-((Y-446)/2.4)**2)
    glimmer += .82*np.exp(-((X-512)/83)**2-((Y-446)/37)**2)
    radiance += glimmer
    base += radiance[...,None]*[.76,.39,.10]
    # Scatter the reflected light from the clustered windows into the lower haze.
    base += blur(hot,47)[...,None]*[.23,.061,.10]
    base += grain(W,H,13,9,4,.61)[...,None]*.008
    halo = saturate(radiance*.87)*(1-a)
    base *= a[..., None]
    base += halo[...,None]*[1.,.68,.28]
    a += halo
    base /= np.maximum(.00001, a[...,None])
    return Image.fromarray(np.clip(255*pixels+.5,0,255).astype('uint8'))


def proofs(sky, town):
    scene = Image.alpha_composite(sky.convert('RGBA'),town).convert('RGB')
    scene.resize((1600,600), Image.Resampling.LANCZOS).save(OUT/'proof-panorama.png')
    sky.resize((1600,600),Image.Resampling.LANCZOS).save(OUT/'proof-sky.png')
    # Reserve a 4% bleed on each side for the moving plane. Show both stops
    # and the centred position, always at the same optical scale.
    bleed = math.ceil(W*.04)
    size = (640,round(640*H/(W-2*bleed)))
    views = Image.new('RGB',(size[0],size[1]*3))
    for i,offset in enumerate([-bleed,0,bleed]):
        base = sky.crop((bleed,0,W-bleed,H))
        strip = town.crop((bleed+offset,0,W-bleed+offset,H))
        base.paste(strip,mask=strip.getchannel('A'))
        views.paste(base.resize(size,Image.Resampling.LANCZOS),(0,i*size[1]))
    views.save(OUT/'proof-parallax.png')
    # A viewing aid only. Neither production plane contains water pixels.
    y = np.arange(480, dtype='f')[:,None]
    dx = grain(W,480,62,4,3)
    dy = grain(W,480,100,6,4)
    refl = cv2.remap(np.array(scene),X+dx*(1+.021*y),959-1.22*y+dy*(1+.023*y),
                     cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT).astype('f')
    paint(refl,'122552',.23+.52*y/480)
    frame = Image.new('RGB',(W,1440))
    frame.paste(scene)
    frame.paste(Image.fromarray(refl.astype('uint8')),(0,960))
    for w in (640,1600):
        frame.resize((w,w*9//16),Image.Resampling.LANCZOS).save(OUT/f'proof-lake-{w}.png')


def render(seed):
    global rng
    R.seed(seed)
    rng = np.random.default_rng(seed)
    sky = sky_plane()
    R.seed(seed+1)
    town = town_plane()
    return sky,town


def build(seed):
    OUT.mkdir(exist_ok=True,parents=True)
    sky,town = render(seed)
    decoded = []
    for plane,image in [('sky',sky),('town',town)]:
        path = OUT/f'rain-ferry-{plane}.webp'
        webp = BytesIO()
        image.save(webp,'WEBP',quality=97,method=6)
        path.write_bytes(webp.getvalue())
        decoded.append(Image.open(webp).copy())
        print(path,path.stat().st_size,flush=True)
    alpha = np.asarray(decoded[1].getchannel('A'))
    assert decoded[0].mode=='RGB' and decoded[1].mode=='RGBA'
    assert all(layer.size==(W,H) for layer in decoded)
    assert alpha[:820,1024:1536].max()<10, 'Centre of the flight path is obscured'
    assert min(alpha[-1,:950].min(),alpha[-1,-950:].min())==255, 'Shoreline gap'
    proofs(*decoded)


if __name__ == '__main__':
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('--seed',type=int,default=723)
    build(options.parse_args().seed)
