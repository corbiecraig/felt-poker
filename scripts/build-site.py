"""Build the standalone public demo from the unchanged game modules."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, str(root / 'work/visuals/build-poker.py')], check=True)
fragment = (root / 'work/visuals/felt-play.html').read_text()
wrapper = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Play six-seat practice poker, review hands and try daily challenges. Experimental coaching; play money only.">
<title>Felt — Poker practice</title>
<style>html{color-scheme:light dark}body{margin:0;padding:16px;background:#18231f;font-family:system-ui,sans-serif}*{box-sizing:border-box}[hidden]{display:none!important}button,input,select{font:inherit}button{cursor:pointer}</style>
</head><body>
<script>
(()=>{const key='felt-public-v1';let state=null;try{state=JSON.parse(localStorage.getItem(key));}catch(e){}
window.openai={widgetState:state,setWidgetState:async value=>{window.openai.widgetState=value;try{localStorage.setItem(key,JSON.stringify(value));}catch(e){document.getElementById('storage-note').hidden=false;}}};})();
</script>
<p id="storage-note" hidden style="color:#fff">Browser storage is unavailable. Progress will not survive a reload.</p>
'''
(root / 'docs').mkdir(exist_ok=True)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(wrapper + fragment + '\n</body></html>\n')
(root / 'docs/index.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=https://felt-web-production.up.railway.app/"><title>Felt</title><p><a href="https://felt-web-production.up.railway.app/">Continue to Felt</a></p></html>''')
(root / 'docs/.nojekyll').touch()
print('Built protected dist/index.html and public redirect docs/index.html')
