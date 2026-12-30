#!/usr/bin/env python3
import pathlib, re
here=pathlib.Path(__file__).parent
import json as _json
order=["util.js","md.js","store.js","reader.js","scholia.js","shelf.js","main.js"]
js="\n\n".join((here/"src"/f).read_text() for f in order)
_sample_path=pathlib.Path("/Users/boboboost/Documents/kapital/out/kapital-1867-sample.sbm.md")
if not _sample_path.exists():
    _sample_path=here/"docs"/"example-complete.sbm.md"
_sample=_sample_path.read_text(encoding="utf-8")
_m=re.search(r'versionName\s*=\s*"([^"]+)"', (here/"android"/"app"/"build.gradle.kts").read_text(encoding="utf-8"))
_appver=_m.group(1) if _m else "0.0.0"
js="window.APP_VERSION="+_json.dumps(_appver)+";window.SAMPLE_MD="+_json.dumps(_sample, ensure_ascii=False)+";\n"+js
css=(here/"src"/"tokens.css").read_text()+"\n"+(here/"src"/"app.css").read_text()
tpl=(here/"index.template.html").read_text()
html=tpl.replace("/*{{CSS}}*/",css).replace("/*{{JS}}*/",js)
_icon=here/"assets"/"icon.svg"
if _icon.exists():
    import base64
    _svg64=base64.b64encode(_icon.read_bytes()).decode()
    html=html.replace("{{ICON_DATA}}","data:image/svg+xml;base64,"+_svg64)
    _png=here/"assets"/"icon-180.png"
    if _png.exists():
        html=html.replace("{{ICON_PNG_DATA}}","data:image/png;base64,"+base64.b64encode(_png.read_bytes()).decode())
    else:
        html=html.replace("{{ICON_PNG_DATA}}","data:image/svg+xml;base64,"+_svg64)
out=here/"index.html"; out.write_text(html,encoding="utf-8")
print("built", out, f"{len(html)/1024:.0f} KB")
