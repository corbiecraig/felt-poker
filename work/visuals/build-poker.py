from pathlib import Path
import base64
ROOT = Path(__file__).resolve().parent
atlas = ROOT.parent.parent / 'outputs/assets/opponent-portraits-small.jpg'
html = (ROOT / 'felt-play.template.html').read_text()
for marker, source in [('ENGINE', 'poker-engine.js'), ('INTELLIGENCE', 'poker-intelligence.js'), ('COACH', 'poker-coach.js'), ('DAILY', 'poker-daily.js'), ('UI', 'poker-ui.js')]:
    html = html.replace(f'/* {marker}_SLOT */', (ROOT / source).read_text())
html = html.replace('/* DAILY_UI_SLOT */', (ROOT / 'poker-daily-ui.js').read_text())
html = html.replace('PORTRAIT_SLOT', 'data:image/jpeg;base64,' + base64.b64encode(atlas.read_bytes()).decode())
assert len(html.encode()) < 1000000
(ROOT / 'felt-play.html').write_text(html)
print(f'Bundled {len(html.encode()):,} bytes')
