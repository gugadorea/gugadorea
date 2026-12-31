"""Gera o site a partir de content/projects/*.json (editados pelo /admin).
Rodar de novo sobrescreve as páginas. Roda local e na GitHub Action."""
import glob, html, json, os
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/'
V = '39'
EMAIL = 'gugadorea@gmail.com'
WA = ('+55 61 98604-8894', 'https://wa.me/5561986048894')
def contact_links(extra=''):
	return f'<p class="links"{extra}><a class="par lnk" href="mailto:{EMAIL}">({EMAIL})</a><a class="par lnk" href="{WA[1]}" target="_blank" rel="noopener">(WhatsApp {WA[0]})</a></p>'
SOCIALS = [
	('Instagram', 'https://www.instagram.com/gugadorea'),
	('Behance', 'https://www.behance.net/gugadorea'),
	('LinkedIn', 'https://www.linkedin.com/in/gugadorea'),
]

def head(title, desc, canonical, up='', anton=False, og_img=None, ld=''):
	og_img = og_jpg(og_img or DEFAULT_OG)
	og = (f'\n\t<meta property="og:image" content="https://gugadorea.com/{og_img}">'
		f'\n\t<meta property="og:image:width" content="1200">\n\t<meta property="og:image:height" content="630">'
		f'\n\t<meta name="twitter:card" content="summary_large_image">\n\t<meta name="twitter:image" content="https://gugadorea.com/{og_img}">') if og_img else ''
	ld = f'\n\t<script type="application/ld+json">{ld}</script>' if ld else ''
	return f'''<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
	<title>{title}</title>
	<meta name="description" content="{desc}">
	<meta name="theme-color" content="#ffffff">
	<meta property="og:title" content="{title}">
	<meta property="og:description" content="{desc}">
	<meta property="og:type" content="website">
	<meta property="og:site_name" content="Guga Dórea">
	<meta property="og:url" content="https://gugadorea.com/{canonical}">{og}
	<link rel="canonical" href="https://gugadorea.com/{canonical}">{ld}
	<link rel="icon" href="{up}assets/favicon.svg" type="image/svg+xml">
	<link rel="preload" href="{up}assets/fonts/instrument-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
	<link rel="stylesheet" href="{up}assets/css/site.css?v={V}">
	<script>try{{var d=document.documentElement,t=localStorage.getItem('gd-theme');d.dataset.theme=t==='dark'?'dark':'light';var w=sessionStorage.getItem('gd-wipe');if(w){{d.classList.add('arriving');if(/^(#|rgb)/.test(w))d.style.setProperty('--wipe',w)}}}}catch(e){{}}</script>
	<script type="speculationrules">{{"prefetch":[{{"where":{{"href_matches":"/*"}},"eagerness":"moderate"}}]}}</script>
</head>'''

def top(current, up='', strip=False):
	def item(label, href, key):
		cur = ' aria-current="page"' if key == current else ''
		return f'<a class="par lnk" href="{up}{href}"{cur}>({label})</a>'
	s = ''
	if strip:
		txt = 'ANTÔNIO AUGUSTO DÓREA — CREATIVE DIRECTION — ART DIRECTION — GRAPHIC DESIGN —&nbsp;'
		s = f'''
		<div class="strip" aria-hidden="true"><div class="strip__track"><span>{txt}</span><span>{txt}</span></div></div>'''
	return f'''
	<a class="skip" href="#main">Skip to content</a>

	<header class="top">{s}
		<nav class="nav" aria-label="Main">
			{item('Home', 'index.html', 'home')}
			{item('Work', 'work.html', 'work')}
			{item('About', 'about.html', 'about')}
			<div class="nav__last">
				{item('Contact', 'contact.html', 'contact')}
				<button class="switch" type="button" role="switch" aria-checked="false" aria-label="Dark mode" data-theme-toggle><span class="switch__label" aria-hidden="true">Dark</span><span class="switch__track" aria-hidden="true"><span class="switch__knob"></span></span></button>
			</div>
		</nav>
	</header>
	<div class="cols cols--fixed" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
'''

LOCAL_COLS = '<div class="cols cols--local" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'

def socials_list():
	return '\n'.join(f'\t\t\t\t<li><a class="par lnk" href="{u}" target="_blank" rel="noopener">({n})</a></li>' for n, u in SOCIALS)

def foot():
	return f'''
	<footer class="foot g">
		<div class="foot__touch">
			<p class="lab"><a class="tl" href="mailto:{EMAIL}">Get in touch</a></p>
			<p class="lead" data-reveal="up">Got a brand, a label or a film that needs a point of view?</p>
			{contact_links()}
		</div>
		<div>
			<p class="lab">Socials</p>
			<ul class="list">
{socials_list()}
			</ul>
		</div>
		<div>
			<p class="lab">Based in</p>
			<p class="small">Brasília, BR<br>Local time <time data-clock>—</time></p>
		</div>
		<div class="foot__base">
			<p class="small">© 2026 Antônio Augusto Dórea</p>
			<a class="par lnk" href="#" data-top>(Back to top ↑)</a>
		</div>
	</footer>
'''

def scripts(up='', st=False):
	st = f'\n\t<script src="{up}assets/js/vendor/scrolltrigger-3.12.5.min.js" defer></script>' if st else ''
	return f'''
	<script src="{up}assets/js/vendor/gsap-3.12.5.min.js" defer></script>{st}
	<script src="{up}assets/js/vendor/lenis-1.1.13.min.js" defer></script>
	<script src="{up}assets/js/site.js?v={V}" defer></script>
</body>
</html>
'''

def name_block():
	return '<p class="name" data-fit><span class="sr-only">Guga Dórea</span><span class="name__in" aria-hidden="true">GUGA DÓREA</span></p>'

# Projetos: um JSON por projeto em content/projects (o /admin edita esses arquivos)
try:
	from PIL import Image  # na Action: gera versões leves das imagens enviadas
except ImportError:
	Image = None

def esc(t):
	return html.escape(t or '', quote=True)

DEFAULT_OG = 'assets/img/about/guga-3x4.webp'

def og_jpg(src):
	"""imagem de compartilhamento: JPG 1200x630 (LinkedIn e WhatsApp não leem WebP)"""
	if not src or src.startswith('http'):
		return None
	path = ROOT + src.lstrip('/')
	if not os.path.exists(path):
		return None
	stem = os.path.splitext(src.lstrip('/'))[0].replace('assets/img/', '').replace('/', '-')
	rel = f'assets/img/og/{stem}.jpg'
	out = ROOT + rel
	if Image and (not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path)):
		os.makedirs(os.path.dirname(out), exist_ok=True)
		im = Image.open(path).convert('RGB')
		W, H = 1200, 630
		if im.width / im.height < 1.2:   # retrato: inteiro sobre branco, sem cortar o rosto
			r = (H - 80) / im.height
			im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
			bg = Image.new('RGB', (W, H), '#ffffff'); bg.paste(im, ((W - im.width) // 2, 40)); im = bg
		else:
			r = max(W / im.width, H / im.height)
			im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
			x, y = (im.width - W) // 2, (im.height - H) // 2
			im = im.crop((x, y, x + W, y + H))
		im.save(out, 'JPEG', quality=84, optimize=True, progressive=True)
	return rel if os.path.exists(out) else None

PERSON_LD = json.dumps({
	'@context': 'https://schema.org', '@type': 'Person',
	'name': 'Antônio Augusto Dórea', 'alternateName': 'Guga Dórea',
	'jobTitle': 'Creative director, world builder and visual artist',
	'url': 'https://gugadorea.com/', 'image': 'https://gugadorea.com/assets/img/about/guga-3x4.webp',
	'address': {'@type': 'PostalAddress', 'addressLocality': 'Brasília', 'addressCountry': 'BR'},
	'worksFor': [{'@type': 'Organization', 'name': 'Oito Tuft'}, {'@type': 'Organization', 'name': 'Super8ito', 'url': 'https://super8ito.com'}],
	'sameAs': [u for _, u in SOCIALS],
}, ensure_ascii=False)

def load_projects():
	out = []
	for f in glob.glob(ROOT + 'content/projects/*.json'):
		p = json.load(open(f, encoding='utf-8'))
		p['slug'] = os.path.splitext(os.path.basename(f))[0]
		p.setdefault('categories', [])
		p['categories'] = [c for c in p['categories'] if c in CAT] or ['identity']
		p['media'] = [m for m in (p.get('media') or []) if m.get('src') or m.get('text') or m.get('films')]
		if p.get('active', True):
			out.append(p)
	out.sort(key=lambda p: (p.get('order', 999), p['title'].lower()))
	return out

def local(src):
	"""caminho no disco de um arquivo do site ('/assets/...'), ou None se for externo"""
	if not src or src.startswith('http'):
		return None
	return ROOT + src.lstrip('/')

def resized(src, width):
	"""versão .webp com no máximo `width` px para imagens enviadas pelo /admin"""
	path = local(src)
	if not (Image and path and os.path.exists(path)) or not src.startswith('/assets/uploads/') or src.endswith(('.gif', '.svg')):
		return src
	stem = os.path.splitext(os.path.basename(path))[0]
	out = f'{ROOT}assets/img/uploads/{stem}-{width}.webp'
	if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
		os.makedirs(os.path.dirname(out), exist_ok=True)
		im = Image.open(path)
		im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
		if im.width > width:
			im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
		im.save(out, 'WEBP', quality=82, method=6)
	return f'/assets/img/uploads/{stem}-{width}.webp'

def webp_size(path):
	"""largura e altura de um .webp sem depender do Pillow"""
	b = open(path, 'rb').read(30)
	if b[:4] != b'RIFF' or b[8:12] != b'WEBP':
		return None
	kind = b[12:16]
	if kind == b'VP8X':
		return 1 + int.from_bytes(b[24:27], 'little'), 1 + int.from_bytes(b[27:30], 'little')
	if kind == b'VP8L':
		n = int.from_bytes(b[21:25], 'little')
		return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
	if kind == b'VP8 ':
		return int.from_bytes(b[26:28], 'little') & 0x3FFF, int.from_bytes(b[28:30], 'little') & 0x3FFF
	return None

def size(src):
	path = local(src)
	if not (path and os.path.exists(path)):
		return None
	try:
		return Image.open(path).size if Image else webp_size(path) if path.endswith('.webp') else None
	except Exception:
		return None

def url(src, up):
	return src if src.startswith('http') else up + src.lstrip('/')

def page_of(p):
	"""destino do card: página de case (se houver mídia), link externo ou nada"""
	if p['media']:
		return f'work/{p["slug"]}.html'
	return p.get('link') or None

# Categorias: cada uma com uma cor da paleta (só para diferenciar)
CATS = [
	('identity', 'Identity', '--lilas'),
	('packaging', 'Packaging', '--laranja'),
	('art-direction', 'Art direction', '--lima'),
	('illustration', 'Illustration', '--rosa'),
	('motion', 'Motion & Film', '--turquesa'),
]
CAT = {k: (label, color) for k, label, color in CATS}
PROJECTS = load_projects()
TILES = PROJECTS
TAGS = {p['slug']: p['categories'] for p in PROJECTS}

def filters():
	def btn(key, label, color, n, on=False):
		dot = f' dot" style="--c: var({color})' if color else ''
		return f'<button class="lnk{dot}" type="button" data-filter="{key}" aria-pressed="{str(on).lower()}">{label}<sup>{n}</sup></button>'
	items = [btn('all', 'All', None, len(TILES), True)]
	items += [btn(k, label, color, sum(k in v for v in TAGS.values())) for k, label, color in CATS]
	return '<div class="filters" role="group" aria-label="Filter by category">' + ''.join(items) + '</div>'

def tools():
	return ('<div class="tools">' + filters() +
		'<label class="search"><span class="sr-only">Search work</span>'
		'<input type="search" placeholder="Search" data-search enterkeyhint="search" autocomplete="off" spellcheck="false"></label></div>')

# Home mostra só os destacados no /admin; o resto está em work.html
HOME_PICK = [p['slug'] for p in PROJECTS if p.get('featured')]

# Serviços da Home levam ao Work já filtrado (ou ao Work inteiro, se a categoria estiver vazia)
def service(label, cat):
	n = sum(cat in v for v in TAGS.values())
	href = f'work.html?cat={cat}' if n else 'work.html'
	return f'<a class="tl tl--plain" href="{href}">{label}</a>'

# Abertura da Home: serviços em lista grande, grotesca alternando com serifa itálica.
# Cada nome solta um objeto (data-float) que flutua pela página; o clique leva ao Work filtrado.
SVC = [
	('Creative Direction', 'art-direction', 'creative-direction', False),
	('Brand Identity', 'identity', 'identity', True),
	('Packaging', 'packaging', 'packaging', False),
	('Labels', 'packaging', 'labels', True),
	('Art Direction', 'art-direction', 'art-direction', False),
	('Illustration', 'illustration', 'illustration', True),
	('Motion &amp; Film', 'motion', 'motion', False),
]
def svc_list():
	out = []
	for i, (label, cat, obj, it) in enumerate(SVC):
		n = sum(cat in v for v in TAGS.values())
		href = f'work.html?cat={cat}' if n else 'work.html'
		cls = 'svc__i svc__i--it' if it else 'svc__i'
		sep = ',' if i < len(SVC) - 1 else '.'
		out.append(f'<a class="{cls}" href="{href}" data-float="{obj}">{label}</a>{sep}')
	return ' '.join(out)

# Estúdios levam aos sites. URL do Oito ainda pendente: sem ela, fica só o destaque.
OITO_URL = ''
SUPER8ITO_URL = 'https://super8ito.com'
def studio(label, url):
	if url:
		return f'<a class="tl tl--plain" href="{url}" target="_blank" rel="noopener">{label}</a>'
	return f'<span class="tl tl--plain">{label}</span>'

def tile(n, p, up=''):
	slug, tags = p['slug'], p['categories']
	d = f' style="--cat: var({CAT[tags[0]][1]}){"; --d:.08s" if n % 2 == 0 else ""}" data-cats="{" ".join(tags)}"'
	chips = ''.join(f'<span class="dot" style="--c: var({CAT[k][1]})">{CAT[k][0]}</span>' for k in tags)
	hover = p.get('hover')
	second = f'<img class="tile__alt" data-src="{url(resized(hover, 960), up)}" alt="" aria-hidden="true" decoding="async">' if hover else ''
	cover = p.get('cover') or ''
	# capa animada opcional: loop mudo por cima da capa estática (que segue como poster e fallback)
	cvid = f'<video class="tile__vid" src="{url(p["cover_video"], up)}" poster="{url(resized(cover, 960), up)}" muted loop playsinline preload="none" aria-hidden="true" data-autoplay></video>' if p.get('cover_video') else ''
	inner = f'''
				<div class="tile__img"><img src="{url(resized(cover, 960), up)}" width="808" height="632" alt="{esc(p.get('cover_alt'))}"{' fetchpriority="high"' if n == 1 else ' loading="lazy"'} decoding="async">{cvid}{second}</div>
				<p class="tile__cap small"><span>({n:02d}) {esc(p['title'])}</span><span class="tile__tags">{chips}</span></p>
			'''
	href = page_of(p)
	if href:
		ext = href.startswith('http')
		link = href if ext else up + href
		tgt = ' target="_blank" rel="noopener"' if ext else ''
		return f'''			<a class="tile" id="tile-{slug}" href="{link}"{tgt} data-cursor="view" data-reveal="up"{d}>{inner}</a>'''
	return f'''			<div class="tile" id="tile-{slug}" data-reveal="up"{d}>{inner}</div>'''

# Home -------------------------------------------------------------------
home = head('Antônio Augusto Dórea — Creative Director &amp; Visual Artist',
	'Guga Dórea is a creative director and visual artist from Brasília making identities, packaging, labels and films.',
	'', og_img=(PROJECTS[0]['cover'].lstrip('/') if PROJECTS else None), ld=PERSON_LD) + '\n<body class="page-home">' + top('home') + f'''
	<main id="main">
		<section class="cx" aria-labelledby="intro-title">
			{LOCAL_COLS}
			<div class="cx__touch hang">
				<p class="lab" data-intro>Creative director &amp; visual artist</p>
				<h1 id="intro-title" class="svc" data-intro>{svc_list()}</h1>
				<p class="svc__tail small" data-intro>For brands that want to be remembered.</p>
			</div>
			<div class="cx__meta">
				<div data-intro>
					<p class="lab">Studios</p>
					<p class="small">{studio('Oito Tuft', OITO_URL)} — founder<br>{studio('Super8ito', SUPER8ITO_URL)} — audiovisual</p>
				</div>
				<div data-intro>
					<p class="lab">Based in</p>
					<p class="small">Brasília, BR<br>Local time <time data-clock>—</time></p>
				</div>
				<div data-intro>
					<p class="lab">Index</p>
					<ul class="list"><li><a class="par lnk" href="#work">(Selected work <svg class="nudge" aria-hidden="true" viewBox="0 0 12 10"><path d="M0 0h12L6 10z"/></svg>)</a></li></ul>
				</div>
			</div>
			{name_block()}
		</section>

		<section class="work" id="work" aria-labelledby="work-title">
			{LOCAL_COLS}
			<div class="work__head g">
				<h2 id="work-title" class="lab">Selected work</h2>
				<p class="small">({len(HOME_PICK):02d})</p>
			</div>
			<div class="tiles" data-tiles>
''' + '\n'.join(tile(i + 1, t) for i, t in enumerate(TILES) if t.get('featured')) + f'''
			</div>
			<div class="see-all g"><a class="lnk" href="work.html">See all work ({len(TILES):02d}) →</a></div>
		</section>
	</main>
''' + foot() + scripts()
open(ROOT + 'index.html', 'w').write(home)

# Work: todos os projetos, filtro e busca ---------------------------------
work = head('Work — Antônio Augusto Dórea',
	'Selected identities, packaging, art direction and motion by Guga Dórea.',
	'work.html', og_img='assets/img/thumbs/jvs.webp') + '\n<body class="page-work">' + top('work') + f'''
	<main id="main">
		<section class="work" aria-labelledby="work-title">
			<div class="work__head g">
				<h1 id="work-title" class="lab" data-intro>All work <span data-count aria-live="polite">({len(TILES):02d})</span></h1>
				{tools()}
			</div>
			<div class="tiles" data-tiles>
''' + '\n'.join(tile(i + 1, t) for i, t in enumerate(TILES)) + '''
				<p class="empty small" data-empty hidden>No work matches that search.</p>
			</div>
		</section>
	</main>
''' + foot() + scripts()
open(ROOT + 'work.html', 'w').write(work)

# Contact: um canal por linha (v2 do Figma)
def channels():
	rows = [
		('Email', f'mailto:{EMAIL}', EMAIL, False),
		('WhatsApp', WA[1], WA[0], True),
		('Instagram', SOCIALS[0][1], '@gugadorea', True),
		('Behance', SOCIALS[1][1], 'behance.net/gugadorea', True),
		('LinkedIn', SOCIALS[2][1], 'linkedin.com/in/gugadorea', True),
	]
	out = []
	for k, href, v, ext in rows:
		tgt = ' target="_blank" rel="noopener"' if ext else ''
		out.append(f'\t\t\t\t<li data-intro><a class="channel" href="{href}"{tgt}><span class="channel__k">{k}</span><span class="channel__v par">{v}<i aria-hidden="true">→</i></span></a></li>')
	return '\n'.join(out)

# Contact ----------------------------------------------------------------
contact = head('Contact — Antônio Augusto Dórea',
	'Open to identity, packaging, art direction and motion. Write to Guga Dórea in Brasília.',
	'contact.html') + '\n<body class="page-contact">' + top('contact') + f'''
	<main id="main">
		<section class="cx" aria-labelledby="cx-title">
			{LOCAL_COLS}
			<div class="cx__touch hang">
				<p class="lab" data-intro>Get in touch</p>
				<h1 id="cx-title" class="lead" data-intro>Say hello. For identity, packaging, art direction or motion — or just a good conversation.</h1>
			</div>
			<ul class="channels">
{channels()}
			</ul>
			<div class="cx__meta">
				<div data-intro>
					<p class="lab">Based in</p>
					<p class="small">Brasília, BR — working anywhere<br>Local time <time data-clock>—</time></p>
				</div>
				<div data-intro>
					<p class="small">© 2026 Antônio Augusto Dórea<br>Oito Tuft · Super8ito</p>
				</div>
			</div>
			{name_block()}
		</section>
	</main>
''' + scripts()
open(ROOT + 'contact.html', 'w').write(contact)

# About ------------------------------------------------------------------
APPEAR = [
	('ap-motim.webp', 800, 1198, 'Handmade rugs at Motim Fair.', 'Motim Fair — rugs, 2025'),
	('ap-ey.webp', 800, 1132, 'Poster for the EY São Paulo talk.', 'EY São Paulo — talk, 2024'),
	('ap-rasga.webp', 800, 530, 'Rasga e Quebra in São Paulo.', 'Rasga e Quebra — 2024'),
	('ap-oitotuft.webp', 800, 1000, 'Tufted rug by the Oito Tuft collective.', 'Oito Tuft — 2023'),
	('ap-murals.webp', 800, 964, 'Painted mural in Brasília.', 'Murals — Brasília, 2023'),
	('ap-neobrasil.webp', 800, 695, 'Neo Brasil artwork, a winged sphinx.', 'Neo Brasil — 2020'),
	('ap-180.webp', 800, 1000, 'Opening title of the 180 Creative Camp film over the hills of Abrantes.', '180 Creative Camp — interview, 2018&nbsp;↗', 'https://www.youtube.com/watch?v=wwndcj5xn_Y'),
	('ap-looknfeel.webp', 800, 415, 'Look n Feel talk.', 'Look n Feel — talk, 2018'),
]
def appear_item(f, w, h, a, c, link=''):
	inner = f'<img src="assets/img/about/{f}" width="{w}" height="{h}" alt="{a}" loading="lazy"><figcaption class="small">{c}</figcaption>'
	if link:
		inner = f'<a class="appear__link" href="{link}" target="_blank" rel="noopener">{inner}</a>'
	return f'				<figure class="appear__item">{inner}</figure>'
appear = '\n'.join(appear_item(*it) for it in APPEAR)
about = head('About — Antônio Augusto Dórea',
	'Antônio Augusto Dórea, also known as Guga, is a creative director, world builder and visual artist from Brasília. Through Oito Tuft and Super8ito he builds identities, packaging and films.',
	'about.html', anton=True, og_img='assets/img/about/guga-3x4.webp', ld=PERSON_LD) + '\n<body class="page-about">' + top('about', strip=True) + f'''
	<main id="main">
		<section class="about-intro g" aria-labelledby="about-title">
			<div class="hang">
				<h1 id="about-title" class="lab" data-intro>About</h1>
				<p class="lead" data-intro>Antônio Augusto Dórea, also known as Guga, is a creative director, world builder and visual artist from Brasília. Through Oito Tuft and its audiovisual arm Super8ito he builds identities, packaging and films — and keeps a studio practice in tufting, murals and painting.</p>
				<p class="about-cv" data-intro><a class="par lnk" href="assets/cv/guga-dorea-cv.pdf" target="_blank" rel="noopener">(Download CV ↓)</a></p>
			</div>
			<figure class="about-photo" data-intro>
				<img src="assets/img/about/guga-3x4.webp" width="432" height="576" alt="Portrait of Guga Dórea.">
				<figcaption class="small">Guga Dórea</figcaption>
			</figure>
		</section>

		<section class="facts g" aria-label="Facts">
			<div data-reveal="up">
				<p class="lab">Services</p>
				<p class="small">Art direction<br>Brand identity<br>Packaging<br>Graphic design<br>Script &amp; motion direction</p>
			</div>
			<div data-reveal="up" style="--d:.05s">
				<p class="lab">Studios</p>
				<p class="small">Oito Tuft — founder &amp; creative director<br>Super8ito — audiovisual &amp; motion</p>
			</div>
			<div data-reveal="up" style="--d:.1s">
				<p class="lab">Based in</p>
				<p class="small">Brasília, BR<br>Working with clients anywhere</p>
			</div>
			<div data-reveal="up" style="--d:.15s">
				<p class="lab">Selected</p>
				<p class="small">Open Set, Amsterdam — 2018<br>Neo Brasil, invited artist — 2020<br>Talks — EY São Paulo 2024, Look n Feel 2018</p>
			</div>
			<div data-reveal="up" style="--d:.2s">
				<p class="lab">Courses &amp; residencies</p>
				<ul class="small list">
					<li><a class="lnk" href="https://www.alecrimdreams.com.br/" target="_blank" rel="noopener">Alecrim Dreams</a>, residency — Brasília, 2026</li>
					<li><a class="lnk" href="https://www.canal180.pt/page/180-creative-camp/" target="_blank" rel="noopener">180 Creative Camp</a> — Abrantes, PT, 2018</li>
					<li><a class="lnk" href="https://irinashapiro.nl/fluid-rhythms.html" target="_blank" rel="noopener">Open Set — Fluid Rhythms</a> — Amsterdam, 2018</li>
					<li><a class="lnk" href="https://booksfromthefuture.info/" target="_blank" rel="noopener">Books from the Future</a> — London, 2018</li>
				</ul>
			</div>
		</section>

		<section class="appear" aria-labelledby="appear-title">
			<div class="g"><h2 id="appear-title" class="lab">Appearances</h2></div>
			<div class="appear__track" data-rail>
{appear}
			</div>
		</section>
	</main>
''' + foot() + scripts(st=True)
open(ROOT + 'about.html', 'w').write(about)

# Cases: uma página para cada projeto ativo que tem mídia -----------------
UP = '../'
BUNNY_LIB = '811638'   # biblioteca de vídeo da Super8ito
def block(m, i, up):
	kind = m.get('type', 'image')
	wide = bool(m.get('wide'))
	if kind == 'text':
		paras = ''.join(f'<p>{esc(t)}</p>' for t in (m.get('text') or '').split('\n\n') if t.strip())
		return f'			<div class="media__text case-text" data-reveal="up">{paras}</div>'
	if kind == 'film':   # filme completo no player da Super8ito (Bunny Stream): som, até 1080p, peso zero no site
		films = m.get('films') or []
		def player(f):
			r = {'9x16': '9/16', '16x9': '16/9', '3x4': '3/4'}.get(f.get('ratio'), '16/9')
			h = ' film__p--h' if r == '16/9' else ''
			src = f'https://iframe.mediadelivery.net/embed/{BUNNY_LIB}/{f["id"]}?autoplay=false&amp;loop=false&amp;muted=false&amp;preload=false&amp;responsive=true'
			return f'<div class="film__p{h}" style="--r:{r}"><iframe src="{src}" title="{esc(f.get("title") or p_title)}" loading="lazy" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'
		p_title = m.get('alt') or ''
		cap = f'<figcaption class="small">{esc(m["caption"])}</figcaption>' if m.get('caption') else ''
		return f'			<figure class="media--wide film" data-reveal="up"><div class="film__row film__row--{len(films)}">{"".join(player(f) for f in films)}</div>{cap}</figure>'
	cls = ' class="media--wide"' if wide else (' class="media--center"' if m.get('center') else '')
	d = ' style="--d:.06s"' if (not wide and i % 2 == 1) else ''
	src = m['src']
	cap = f'<figcaption class="small">{esc(m["caption"])}</figcaption>' if m.get('caption') else ''
	if kind == 'video':
		poster = f' poster="{url(resized(m["poster"], 1920), up)}"' if m.get('poster') else ''
		label = f' aria-label="{esc(m.get("alt"))}"' if m.get('alt') else ''
		if m.get('sound'):   # vídeo com fala: controles e som, sem autoplay
			return f'			<figure{cls} data-reveal="up"{d}><video src="{url(src, up)}"{poster}{label} controls playsinline preload="metadata"></video>{cap}</figure>'
		return f'			<figure{cls} data-reveal="up"{d}><video src="{url(src, up)}"{poster}{label} muted loop playsinline preload="none" data-autoplay></video>{cap}</figure>'
	sizes = '(max-width: 760px) 92vw, 96vw' if wide else '(max-width: 760px) 92vw, 48vw'
	lazy = '' if i < 2 else ' loading="lazy"'
	path = local(src)
	if path and os.path.exists(path[:-5] + '-960.webp') and src.endswith('.webp'):
		big, small = src, src[:-5] + '-960.webp'   # imagens antigas já têm as duas versões
		dims = size(big) or (1920, 1080)
		ws = (960, round(dims[1] * 960 / dims[0]))
	else:
		big, small = resized(src, 1920), resized(src, 960)
		dims = size(big)
		ws = size(small) if small != big else None
	srcset = f' srcset="{url(small, up)} {ws[0]}w, {url(big, up)} {dims[0]}w" sizes="{sizes}"' if ws and dims and ws[0] < dims[0] else ''
	wh = f' width="{dims[0]}" height="{dims[1]}"' if dims else ''
	return f'			<figure{cls} data-reveal="up"{d}><img src="{url(big, up)}"{srcset}{wh} alt="{esc(m.get("alt"))}"{lazy} decoding="async">{cap}</figure>'

def case_page(n, p):
	slug = p['slug']
	cats = ' &amp; '.join(CAT[c][0] if i == 0 else CAT[c][0].lower() for i, c in enumerate(p['categories'][:2]))
	labs = [f'({n:02d}) Case', cats, esc(p.get('year')), esc(p.get('studio'))]
	sheet = [(k, esc(p.get(f))) for k, f in [('Client', 'client'), ('Year', 'year'), ('Role', 'role'), ('Studio', 'studio')] if p.get(f)]
	rows = ''.join(f'\n\t\t\t\t\t<div><dt class="lab">{k}</dt><dd class="small">{v}</dd></div>' for k, v in sheet)
	if p.get('link'):
		rows += f'\n\t\t\t\t\t<div><dt class="lab">Links</dt><dd><a class="par lnk" href="{esc(p["link"])}" target="_blank" rel="noopener">(See more)</a></dd></div>'
	body = ''.join(f'\n\t\t\t\t\t<p data-reveal="up">{esc(t)}</p>' for t in (p.get('body') or '').split('\n\n') if t.strip())
	media = '\n'.join(block(m, i, UP) for i, m in enumerate(p['media']))
	i = PROJECTS.index(p)
	others = [q for q in PROJECTS[i + 1:] + PROJECTS[:i] if q is not p][:2]
	nxt = others[0] if others else None
	nxt_link = ''
	if nxt:
		h = page_of(nxt)
		href = (UP + h) if h and not h.startswith('http') else f'{UP}work.html#tile-{nxt["slug"]}'
		nxt_link = f'<a class="par lnk" href="{href}">(Next: {esc(nxt["title"])} →)</a>'
	summary = p.get('summary') or ''
	og = (p['media'][0]['src'] if p['media'][0].get('type', 'image') == 'image' else p.get('cover') or '').lstrip('/')
	case = head(f'{esc(p["title"])} — Antônio Augusto Dórea', esc(summary or p['title']),
		f'work/{slug}.html', up=UP, og_img=og if og and not og.startswith('http') else None) + '\n<body class="page-case">' + top('work', up=UP) + f'''
	<main id="main">
		<article>
			<header class="case-head g">
				{"".join(f'<p class="lab" data-intro>{l}</p>' for l in labs if l)}
				<h1 class="case-title" data-reveal="line"><span>{esc(p['title'])}</span></h1>
				{f'<p class="lead" data-reveal="up" style="--d:.15s">{esc(summary)}</p>' if summary else ''}
			</header>

			<div class="media g">
{media}
			</div>
''' + (f'''
			<div class="case-body g">
				<dl class="sheet">{rows}
				</dl>
				<div class="case-text">{body}
				</div>
			</div>
''' if rows or body else '') + f'''		</article>
''' + (f'''
		<section class="more" aria-labelledby="more-title">
			<div class="work__head g">
				<h2 id="more-title" class="lab">More work</h2>
				{nxt_link}
			</div>
			<div class="tiles">
''' + '\n'.join(tile(PROJECTS.index(q) + 1, q, UP) for q in others) + '''
			</div>
		</section>''' if others else '') + '''
	</main>
''' + foot() + scripts(UP)
	open(ROOT + f'work/{slug}.html', 'w').write(case)

os.makedirs(ROOT + 'work', exist_ok=True)
made = set()
for n, p in enumerate(PROJECTS, 1):
	if p['media']:
		case_page(n, p)
		made.add(f'{p["slug"]}.html')
# case de projeto desativado sai do ar
for f in glob.glob(ROOT + 'work/*.html'):
	if os.path.basename(f) not in made:
		os.remove(f)
print('pages ok')

# 404, sitemap e robots --------------------------------------------------
notfound = head('Page not found — Antônio Augusto Dórea', 'This page does not exist. See the work of Guga Dórea.', '404.html') \
	.replace('<head>', '<head>\n\t<base href="/">', 1) + '\n<body class="page-404">' + top('') + '''
	<main id="main">
		<section class="cx nf" aria-labelledby="nf-title">
			<div class="hang">
				<p class="lab" data-intro>404</p>
				<h1 id="nf-title" class="lead" data-intro>This page wandered off. The work is still here.</h1>
				<p class="links" data-intro><a class="par lnk" href="work.html">(See all work →)</a><a class="par lnk" href="index.html">(Home)</a></p>
			</div>
		</section>
	</main>
''' + foot() + scripts()
open(ROOT + '404.html', 'w').write(notfound)

pages = ['', 'work.html', 'about.html', 'contact.html'] + sorted(f'work/{f}' for f in made)
open(ROOT + 'sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
	+ ''.join(f'\t<url><loc>https://gugadorea.com/{u}</loc></url>\n' for u in pages) + '</urlset>\n')
open(ROOT + 'robots.txt', 'w').write('User-agent: *\nDisallow: /admin/\nDisallow: /preview/\n\nSitemap: https://gugadorea.com/sitemap.xml\n')
