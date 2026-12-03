from pathlib import Path
import re

ROOT = Path(__file__).parent
src = ROOT / 'src'
parts = []
for name in ['content.js', 'engine.js', 'game.js']:
    text = (src / name).read_text()
    text = re.sub(r'^import .*?;\s*$', '', text, flags=re.M)
    parts.append(re.sub(r'^export ', '', text, flags=re.M))
script = '\n'.join(parts)
page = (src / 'shell.html').read_text().replace('/* STYLE */', (src / 'style.css').read_text()).replace('/* SCRIPT */', script)
assert '/* STYLE */' not in page and '/* SCRIPT */' not in page
assert '</script>' not in script.lower()
(ROOT / 'dist').mkdir(exist_ok=True)
(ROOT / 'dist/index.html').write_text(page)
launcher = '''"""Train No. 13 — complete single-file Streamlit game.
Upload this Python file and requirements.txt. No separate game folder is needed.
"""
import streamlit as st
import streamlit.components.v1 as components

GAME_HTML = __GAME__

st.set_page_config(page_title="Train No. 13", page_icon="🚆", layout="wide", initial_sidebar_state="collapsed")
st.html("""<style>
.stApp,[data-testid="stAppViewContainer"]{background:#0b1620;}
.block-container{padding:.2rem .25rem .5rem;max-width:100%;}
[data-testid="stHeader"]{background:transparent;height:0;}
iframe{border:0;border-radius:6px;}
</style>""")
components.html(GAME_HTML, height=950, scrolling=False)
'''.replace('__GAME__', repr(page))
compile(launcher, 'app.py', 'exec')
(ROOT / 'app.py').write_text(launcher)
print('Built standalone HTML and complete single-file app.py:', len(page.encode()), 'HTML bytes')
