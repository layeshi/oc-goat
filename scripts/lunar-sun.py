"""Rebuild the standalone Chang'e 3 sun table with spiceypy. Pass the NAIF kernel directory."""
import sys, json, datetime as dt, pathlib
import spiceypy as sp
import numpy as np

root = pathlib.Path(sys.argv[1])
for name in ['naif0012.tls','de440s.bsp','moon_pa_de440_200625.bpc','moon_de440_250416.tf']:
    sp.furnsh(str(root/name))
lon, lat = np.deg2rad([340.4883,44.1214])
up = np.array([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)])
east = np.array([-np.sin(lon),np.cos(lon),0])
basis = np.stack([east,np.cross(up,east),up])
def direction(day):
    utc = dt.datetime(2013,1,1)+dt.timedelta(days=day)
    pos,_ = sp.spkpos('SUN',sp.str2et(utc.isoformat()),'MOON_ME','LT+S','MOON')
    return basis @ sp.vhat(pos-1737.4*up)
count=(dt.date(2036,1,1)-dt.date(2013,1,1)).days
table = np.rint([direction(i)*32767 for i in range(-1,count+3)]).astype(int)
errors=[]
for day in range(count):
    a,b,c,d=table[day:day+4].astype(float)
    for t in (.25,.5,.75):
        v=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        errors.append(np.rad2deg(sp.vsep(v,direction(day+t))))
print(len(errors),'off-grid directions, max error (deg)',max(errors))
assert max(errors)<.1
file=pathlib.Path(__file__).resolve().parents[1]/'3d.html'
before,_,after=file.read_text().split('/* YUTU-SUN */')
file.write_text(before+'/* YUTU-SUN */'+json.dumps(table.flatten().tolist(),separators=(',',':'))+'/* YUTU-SUN */'+after)
