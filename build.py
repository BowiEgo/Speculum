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
js="window.SAMPLE_MD="+_json.dumps(_sample, ensure_ascii=False)+";\n"+js
css=(here/"src"/"tokens.css").read_text()+"\n"+(here/"src"/"app.css").read_text()
tpl=(here/"index.template.html").read_text()
html=tpl.replace("/*{{CSS}}*/",css).replace("/*{{JS}}*/",js)
out=here/"index.html"; out.write_text(html,encoding="utf-8")
print("built", out, f"{len(html)/1024:.0f} KB")
