/* gugadorea.com — interações (V5)
   Mesma base do site da Super8ito, em vanilla:
   Lenis (lerp .1) no ticker do GSAP · cursor próprio só em mouse ·
   transição em círculo a partir do clique · reveal por máscara ·
   tudo respeita prefers-reduced-motion. */
(() => {
	const $ = (sel, root = document) => root.querySelector(sel);
	const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
	const root = document.documentElement;
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
	const hasGsap = typeof window.gsap !== 'undefined';
	const EASE_IO = 'power3.inOut'; // ≈ cubic-bezier(.76,0,.24,1)
	const arriving = root.classList.contains('arriving') && hasGsap && !reduce;

	root.classList.add('js');
	if (hasGsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

	/* Rolagem suave ------------------------------------------------------- */
	let lenis = null;
	if (!reduce && typeof window.Lenis !== 'undefined') {
		lenis = new Lenis({ lerp: 0.16 });
		if (hasGsap) {
			lenis.on('scroll', () => window.ScrollTrigger && ScrollTrigger.update());
			gsap.ticker.add((t) => lenis.raf(t * 1000));
			gsap.ticker.lagSmoothing(0);
		} else {
			const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
			requestAnimationFrame(raf);
		}
	}
	const navH = () => ($('.nav') ? $('.nav').offsetHeight : 0);
	const scrollToY = (target) => {
		if (lenis) return lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : -navH() - 16 });
		if (typeof target === 'number') return scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
		return target.scrollIntoView();
	};
	const scrollY = () => (lenis ? lenis.animatedScroll : window.scrollY);

	$$('[data-top]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); scrollToY(0); }));
	$$('a[href^="#"]:not([href="#"])').forEach((a) => a.addEventListener('click', (e) => {
		const t = document.getElementById(a.getAttribute('href').slice(1));
		if (!t) return;
		e.preventDefault();
		scrollToY(t);
	}));
	// chegando com âncora de outra página (ex.: index.html#work)
	if (location.hash && lenis) {
		const t = document.getElementById(location.hash.slice(1));
		if (t) requestAnimationFrame(() => lenis.scrollTo(t, { offset: -navH() - 16, immediate: true }));
	}

	/* Tema claro / escuro ------------------------------------------------- */
	const themeMeta = $('meta[name="theme-color"]');
	const applyTheme = (t) => {
		root.dataset.theme = t;
		try { localStorage.setItem('gd-theme', t); } catch (e) { /* modo privado */ }
		$$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-checked', String(t === 'dark')));
		if (themeMeta) themeMeta.content = t === 'dark' ? '#121212' : '#ffffff';
	};
	$$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-checked', String(root.dataset.theme === 'dark')));
	$$('[data-theme-toggle]').forEach((btn) => btn.addEventListener('click', (e) => {
		const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
		if (!document.startViewTransition || reduce) { applyTheme(next); return; }
		// mesmo círculo da transição de página, abrindo a partir do botão
		const r = btn.getBoundingClientRect();
		const x = e.clientX || r.left + r.width / 2;
		const y = e.clientY || r.top + r.height / 2;
		const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
		const vt = document.startViewTransition(() => applyTheme(next));
		vt.ready.then(() => root.animate(
			{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
			{ duration: 700, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' },
		));
	}));

	/* Topo: vidro ao rolar; no About a faixa rosa sobe e volta ----------- */
	const strip = $('.strip');
	let lastY = 0;
	const onScroll = () => {
		const y = scrollY();
		root.classList.toggle('is-scrolled', y > 8);
		if (strip) {
			const h = strip.offsetHeight;
			if (y > h && y > lastY + 2) root.classList.add('bar-hidden');
			else if (y < lastY - 6 || y <= h) root.classList.remove('bar-hidden');
		}
		lastY = y;
	};
	lenis ? lenis.on('scroll', onScroll) : addEventListener('scroll', onScroll, { passive: true });
	onScroll();

	/* About: o nome rola da direita para a esquerda na faixa rosa -------- */
	const track = $('.strip__track');
	if (track && !reduce) {
		let x = 0;
		let half = track.scrollWidth / 2;
		addEventListener('resize', () => { half = track.scrollWidth / 2; });
		if (document.fonts) document.fonts.ready.then(() => { half = track.scrollWidth / 2; });
		let last = performance.now();
		const tick = (now) => {
			const dt = Math.min((now - last) / 1000, 0.05);
			last = now;
			const boost = lenis ? Math.min(Math.abs(lenis.velocity) * 0.6, 14) : 0;
			x -= (50 * (innerWidth / 1920) + boost * 40) * dt;
			if (-x >= half) x += half;
			track.style.transform = `translate3d(${x}px,0,0)`;
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}

	/* Reveal --------------------------------------------------------------- */
	const io = new IntersectionObserver((entries) => {
		entries.forEach((en) => {
			if (!en.isIntersecting) return;
			en.target.classList.add('is-in');
			io.unobserve(en.target);
		});
	}, { rootMargin: '0px 0px -8% 0px' });
	// Chegando pela transição, espera o círculo abrir antes de revelar.
	setTimeout(() => $$('[data-reveal]').forEach((el) => io.observe(el)), arriving ? 220 : 0);

	/* Nome do tamanho da página, letra por letra ------------------------- */
	$$('[data-fit]').forEach((name) => {
		const inner = $('.name__in', name);
		inner.innerHTML = [...inner.textContent].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
		const fit = () => {
			name.style.fontSize = '100px';
			const cs = getComputedStyle(name);
			const avail = name.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
			name.style.fontSize = `${(100 * avail) / inner.offsetWidth}px`;
		};
		fit();
		addEventListener('resize', fit);
		if (document.fonts) document.fonts.ready.then(fit);
	});

	/* Entrada: as colunas descem, os textos chegam, o nome sobe ---------- */
	if (hasGsap && !reduce) {
		const delay = arriving ? 0.25 : 0.05;
		gsap.from($$('.cols i'), { scaleY: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04, delay });
		gsap.from($$('.nav .par, [data-intro]'), { opacity: 0, y: 10, duration: 0.6, ease: 'expo.out', stagger: 0.02, delay: delay + 0.1, clearProps: 'opacity,transform' });
		$$('.page-contact [data-fit] .name__in').forEach((n) => gsap.from(n.children, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.035, delay: delay + 0.1 }));
	}

	/* Relógio de Brasília ------------------------------------------------- */
	const clocks = $$('[data-clock]');
	if (clocks.length) {
		const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
		const tickClock = () => { const t = fmt.format(new Date()) + ' BRT'; clocks.forEach((c) => { c.textContent = t; }); };
		tickClock();
		setInterval(tickClock, 20000);
	}

	/* Trabalhos: filtro por categoria + busca ----------------------------
	   Um projeto que sobra sozinho ocupa a linha toda; a conta segue o que
	   está visível. Trocar de categoria some a grade e traz os projetos em
	   cascata; a busca filtra na hora, a cada letra. */
	$$('[data-tiles]').forEach((grid) => {
		const tiles = $$('.tile', grid);
		const section = grid.closest('section');
		const count = section && $('[data-count]', section);
		const empty = section && $('[data-empty]', section);
		const btns = section ? $$('[data-filter]', section) : [];
		const search = section && $('[data-search]', section);
		let cat = 'all';
		const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
		const layout = () => {
			const vis = tiles.filter((t) => !t.hidden);
			tiles.forEach((t) => t.classList.remove('tile--wide'));
			if (vis.length % 2 === 1) vis[vis.length - 1].classList.add('tile--wide');
			if (count) count.textContent = `(${String(vis.length).padStart(2, '0')})`;
			if (empty) empty.hidden = vis.length > 0;
			return vis;
		};
		const apply = () => {
			const q = search ? norm(search.value.trim()) : '';
			tiles.forEach((t) => {
				const inCat = cat === 'all' || (t.dataset.cats || '').split(' ').includes(cat);
				const inText = !q || norm(t.textContent).includes(q);
				t.hidden = !(inCat && inText);
			});
			return layout();
		};
		layout();
		// chegando de um serviço da Home: work.html?cat=packaging já abre filtrado
		const pre = new URLSearchParams(location.search).get('cat');
		const preBtn = pre && btns.find((x) => x.dataset.filter === pre);
		if (preBtn) {
			btns.forEach((x) => x.setAttribute('aria-pressed', String(x === preBtn)));
			cat = pre;
			apply();
		}
		btns.forEach((btn) => btn.addEventListener('click', () => {
			if (btn.getAttribute('aria-pressed') === 'true') return;
			btns.forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
			cat = btn.dataset.filter;
			if (!hasGsap || reduce) { apply(); return; }
			gsap.killTweensOf(grid);
			gsap.to(grid, { opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: () => {
				const vis = apply();
				vis.forEach((t) => t.classList.add('is-in'));
				gsap.set(grid, { opacity: 1 });
				gsap.fromTo(vis, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05, clearProps: 'opacity,transform' });
				if (window.ScrollTrigger) ScrollTrigger.refresh();
			} });
		}));
		if (search) search.addEventListener('input', () => {
			apply().forEach((t) => t.classList.add('is-in'));
			if (window.ScrollTrigger) ScrollTrigger.refresh();
		});
	});

	/* Segunda imagem do card: só baixa quando vai aparecer (hover, foco ou,
	   no toque, quando o card chega perto do meio da tela). -------------- */
	const loadAlt = (tile) => {
		const im = tile.querySelector('.tile__alt[data-src]');
		if (im) { im.src = im.dataset.src; delete im.dataset.src; }
	};
	if (finePointer) {
		$$('.tile:has(.tile__alt)').forEach((t) => {
			const go = () => loadAlt(t);
			t.addEventListener('pointerenter', go, { once: true });
			t.addEventListener('focus', go, { once: true });
		});
	} else if ('IntersectionObserver' in window) {
		const pre = new IntersectionObserver((es) => es.forEach((e) => {
			if (e.isIntersecting) { loadAlt(e.target); pre.unobserve(e.target); }
		}), { rootMargin: '0px 0px -20% 0px' });
		$$('.tile:has(.tile__alt)').forEach((t) => pre.observe(t));
	}

	/* Toque: sem hover, a segunda imagem entra quando o card passa pelo
	   meio da tela (e a foto do About ganha cor do mesmo jeito) -------- */
	if (!finePointer && !reduce && 'IntersectionObserver' in window) {
		const alvos = $$('.tile:has(.tile__alt), .about-photo');
		if (alvos.length) {
			const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-center', e.isIntersecting)),
				{ rootMargin: '-40% 0px -40% 0px' });
			alvos.forEach((t) => io.observe(t));
		}
	}

	/* Cases: vídeo só carrega e toca quando aparece na tela -------------- */
	const videos = $$('video[data-autoplay]');
	if (videos.length && !reduce && 'IntersectionObserver' in window) {
		const vio = new IntersectionObserver((es) => es.forEach((e) => {
			if (e.isIntersecting) e.target.play().catch(() => {});
			else e.target.pause();
		}), { rootMargin: '200px 0px' });
		videos.forEach((v) => vio.observe(v));
	} else if (videos.length) {
		// "Reduzir movimento" ligado: nada toca sozinho, mas o vídeo do case ganha play
		videos.forEach((v) => { if (!v.closest('.tile')) { v.controls = true; v.preload = 'metadata'; } });
	}

	/* About: Appearances anda só quando a página rola -------------------- */
	const rail = $('[data-rail]');
	if (rail && hasGsap && window.ScrollTrigger && !reduce) {
		gsap.fromTo(rail, { x: 0 }, {
			x: () => -Math.max(0, rail.scrollWidth - innerWidth),
			ease: 'none',
			scrollTrigger: { trigger: rail.parentElement, start: 'top bottom', end: 'max', scrub: true, invalidateOnRefresh: true },
		});
	}

	/* Cursor próprio: bolinha em modo diferença, sempre do mesmo tamanho -- */
	if (finePointer && hasGsap && !reduce) {
		const cur = document.createElement('div');
		cur.className = 'cursor';
		cur.setAttribute('aria-hidden', 'true');
		cur.innerHTML = '<div class="cursor__dot"></div>';
		document.body.append(cur);
		root.classList.add('has-cursor');
		const xTo = gsap.quickTo(cur, 'x', { duration: 0.18, ease: 'power3' });
		const yTo = gsap.quickTo(cur, 'y', { duration: 0.18, ease: 'power3' });
		addEventListener('mousemove', (e) => {
			root.classList.add('cursor-on');
			xTo(e.clientX);
			yTo(e.clientY);
		}, { passive: true });
		document.addEventListener('mouseleave', () => root.classList.remove('cursor-on'));
		addEventListener('blur', () => root.classList.remove('cursor-on'));
	}

	/* Pré-carrega a página do link no hover/toque: quando o círculo fecha,
	   ela já está no cache. (Chrome também usa as speculation rules.) ---- */
	const prefetched = new Set([location.pathname]);
	const prefetch = (e) => {
		const a = e.target.closest && e.target.closest('a[href]');
		if (!a || a.target === '_blank') return;
		const url = new URL(a.href, location.href);
		if (url.origin !== location.origin || prefetched.has(url.pathname)) return;
		prefetched.add(url.pathname);
		const l = document.createElement('link');
		l.rel = 'prefetch';
		l.href = url.pathname;
		document.head.append(l);
	};
	document.addEventListener('pointerover', prefetch, { passive: true });
	document.addEventListener('touchstart', prefetch, { passive: true });

	/* Transição de página: cobre a partir do clique, abre na próxima ----- */
	const wipe = document.createElement('div');
	wipe.className = 'wipe';
	wipe.setAttribute('aria-hidden', 'true');
	document.body.append(wipe);
	const radius = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40;
	const KEY = 'gd-wipe';
	const css = (v, el = root) => getComputedStyle(el).getPropertyValue(v).trim();
	const wipeColor = () => css('--rosa');   // toda transição é rosa

	if (!hasGsap || reduce) { sessionStorage.removeItem(KEY); root.classList.remove('arriving'); }

	if (hasGsap && !reduce) {
		if (sessionStorage.getItem(KEY)) {
			sessionStorage.removeItem(KEY);
			const x = innerWidth / 2;
			const y = innerHeight / 2;
			gsap.set(wipe, { clipPath: `circle(${radius(x, y)}px at ${x}px ${y}px)` });
			root.classList.remove('arriving');
			gsap.to(wipe, { clipPath: `circle(0px at ${x}px ${y}px)`, duration: 0.5, ease: EASE_IO });
		}

		document.addEventListener('click', (e) => {
			const a = e.target.closest('a[href]');
			if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			if (a.target === '_blank' || a.hasAttribute('download')) return;
			const url = new URL(a.href, location.href);
			if (url.origin !== location.origin || url.protocol === 'mailto:') return;
			if (url.pathname === location.pathname) {
				// mesma página: só rola até a âncora, sem cobrir a tela
				if (url.hash) {
					const t = document.getElementById(url.hash.slice(1));
					if (t) { e.preventDefault(); scrollToY(t); }
				} else { e.preventDefault(); scrollToY(0); }
				return;
			}
			e.preventDefault();
			const x = e.clientX || innerWidth / 2;
			const y = e.clientY || innerHeight / 2;
			const color = wipeColor();
			wipe.style.setProperty('--wipe', color);
			wipe.classList.add('is-covering');
			gsap.fromTo(wipe, { clipPath: `circle(0px at ${x}px ${y}px)` }, {
				clipPath: `circle(${radius(x, y)}px at ${x}px ${y}px)`,
				duration: 0.38,
				ease: EASE_IO,
				onComplete: () => { sessionStorage.setItem(KEY, color); location.href = url.href; },
			});
		});

		// Voltar pelo histórico (bfcache) não pode mostrar a tela coberta.
		addEventListener('pageshow', (e) => {
			if (!e.persisted) return;
			wipe.classList.remove('is-covering');
			gsap.set(wipe, { clipPath: 'circle(0px at 50% 50%)' });
		});
	}
})();

/* Home: objetos e fotos dos serviços --------------------------------------
   Recortes sem fundo (pote, lettering) saem da palavra e ficam flutuando
   dentro da abertura: quicam nas bordas, batem um no outro, dá para
   arrastar e arremessar. Fotos só aparecem junto do mouse enquanto ele
   está sobre a palavra e somem quando sai. Em toque, os recortes entram
   sozinhos. Com movimento reduzido, nada se move sozinho. */
(() => {
	const words = [...document.querySelectorAll('[data-float]')];
	const stage = document.querySelector('.page-home .cx');
	if (!words.length || !stage) return;
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
	const base = (document.querySelector('link[href*="site.css"]').getAttribute('href').split('assets/')[0]) + 'assets/img/float/';
	const CUT = {
		packaging: { src: 'packaging.webp', w: 130 },
		labels: { src: 'labels.webp', w: 140 },
	};
	const PHOTO = {
		'creative-direction': { src: 'creative-direction.webp' },
		identity: { src: 'identity.webp' },
		'art-direction': { src: 'art-direction.webp' },
		illustration: { src: 'illustration.webp' },
		motion: { src: 'motion-poster.webp', video: base.replace('img/float/', 'video/jelly-vibe-show/gmo.mp4') },
	};
	const layer = document.createElement('div');
	layer.className = 'floaters';
	layer.setAttribute('aria-hidden', 'true');
	stage.append(layer);
	const box = () => layer.getBoundingClientRect();
	const scale = () => (innerWidth <= 760 ? 0.62 : Math.min(1.25, Math.max(0.7, innerWidth / 1440)));

	/* Fotos: aparecem junto do cursor e somem ao sair da palavra ---------- */
	let peek = null, peekKey = null;
	if (!touch) {
		peek = document.createElement('div');
		peek.className = 'peek';
		peek.setAttribute('aria-hidden', 'true');
		document.body.append(peek);
		const show = (key, e) => {
			const o = PHOTO[key];
			if (peekKey !== key) {
				peek.textContent = '';
				let m;
				if (o.video) { m = document.createElement('video'); Object.assign(m, { muted: true, loop: true, playsInline: true, autoplay: true, poster: base + o.src }); m.src = o.video; }
				else { m = new Image(); m.src = base + o.src; m.alt = ''; }
				peek.append(m);
				peekKey = key;
			}
			// parada onde o mouse entrou, logo acima e à direita do cursor, sem sair da tela
			const w = peek.offsetWidth || 150, h = w * 1.2;
			const x = Math.min(innerWidth - w - 12, e.clientX + 16), y = Math.max(12, e.clientY - h - 16);
			peek.style.transform = `translate3d(${x}px, ${y}px, 0)`;
			peek.classList.add('is-on');
			const v = peek.querySelector('video'); if (v) v.play().catch(() => {});
		};
		const hide = () => { peek.classList.remove('is-on'); const v = peek.querySelector('video'); if (v) v.pause(); };
		words.filter((w) => PHOTO[w.dataset.float]).forEach((w) => {
			w.addEventListener('pointerenter', (e) => show(w.dataset.float, e));
			w.addEventListener('pointerleave', hide);
		});
		addEventListener('scroll', hide, { passive: true });
	}

	/* Recortes: flutuam dentro da abertura -------------------------------- */
	const bodies = new Map();
	const CRUISE = 70;   // px/s de deriva
	const place = (b) => { b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.rot.toFixed(2)}deg)`; };

	const grab = (b) => {
		const at = (e) => { const L = box(); return [e.clientX - L.left, e.clientY - L.top]; };
		b.el.addEventListener('pointerdown', (e) => {
			e.preventDefault();
			b.el.setPointerCapture(e.pointerId);
			b.el.classList.add('is-drag');
			const [x, y] = at(e);
			b.drag = { id: e.pointerId, dx: x - b.x, dy: y - b.y, hist: [[x, y, performance.now()]] };
			b.vx = b.vy = 0;
		});
		b.el.addEventListener('pointermove', (e) => {
			if (!b.drag || e.pointerId !== b.drag.id) return;
			const [x, y] = at(e);
			b.x = Math.max(0, Math.min(layer.clientWidth - b.w, x - b.drag.dx));
			b.y = Math.max(0, Math.min(layer.clientHeight - b.h, y - b.drag.dy));
			const hst = b.drag.hist; hst.push([x, y, performance.now()]); if (hst.length > 6) hst.shift();
			place(b);
		});
		const drop = (e) => {
			if (!b.drag || e.pointerId !== b.drag.id) return;
			const hst = b.drag.hist, a = hst[0], z = hst[hst.length - 1], dt = Math.max(16, z[2] - a[2]) / 1000;
			let vx = (z[0] - a[0]) / dt, vy = (z[1] - a[1]) / dt;
			const s = Math.hypot(vx, vy), MAX = 1600;
			if (s > MAX) { vx *= MAX / s; vy *= MAX / s; }
			b.vx = reduce ? 0 : vx; b.vy = reduce ? 0 : vy;
			b.vr = reduce ? 0 : vx * 0.06;   // arremesso gira um pouco
			b.drag = null;
			b.el.classList.remove('is-drag');
		};
		b.el.addEventListener('pointerup', drop);
		b.el.addEventListener('pointercancel', drop);
	};

	const make = (key, from) => {
		const o = CUT[key];
		const el = document.createElement('div');
		el.className = 'floater is-new';
		el.style.setProperty('--w', Math.round(o.w * scale()) + 'px');
		const inner = document.createElement('div');
		inner.className = 'floater__in';
		const img = new Image();
		img.src = base + o.src; img.alt = ''; img.decoding = 'async'; img.draggable = false;
		inner.append(img);
		el.append(inner);
		layer.append(el);
		const w = o.w * scale(), h = w * 0.8;
		const b = { key, el, w, h, r: w * 0.42, x: from.x - w / 2, y: from.y - h / 2, vx: 0, vy: 0, rot: (Math.random() - 0.5) * 30, vr: 0, ph: Math.random() * 6.28, drag: null };
		const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
		const sp = reduce ? 0 : 160 + Math.random() * 120;
		b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
		const size = () => { b.w = el.offsetWidth; b.h = el.offsetHeight || b.h; b.r = Math.max(b.w, b.h) * 0.42; };
		img.complete ? size() : img.addEventListener('load', size, { once: true });
		requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-new')));
		grab(b);
		bodies.set(key, b);
		place(b);
	};

	let last = 0, running = false;
	let visible = true;
	new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
	const step = (t) => {
		const dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t;
		if (!visible) { requestAnimationFrame(step); return; }
		const W = layer.clientWidth, H = layer.clientHeight;
		const list = [...bodies.values()];
		for (const b of list) {
			if (b.drag) continue;
			if (!reduce) {
				const s = Math.hypot(b.vx, b.vy);
				if (s > CRUISE) { const k = Math.max(CRUISE / s, 1 - 1.6 * dt); b.vx *= k; b.vy *= k; }
				else if (s < CRUISE * 0.6) { const a = s ? Math.atan2(b.vy, b.vx) : Math.random() * 6.28; b.vx = Math.cos(a) * CRUISE * 0.6; b.vy = Math.sin(a) * CRUISE * 0.6; }
				b.x += b.vx * dt; b.y += b.vy * dt;
				// balanço leve (±6°) em volta de um alvo que oscila; o giro do arremesso morre na mola
				const target = Math.sin(t / 1000 * 0.7 + b.ph) * 6;
				b.vr += ((target - b.rot) * 6 - b.vr * 3.2) * dt;
				b.rot += b.vr * dt;
			}
			if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); b.vr += b.vy * 0.08; }
			if (b.x + b.w > W) { b.x = W - b.w; b.vx = -Math.abs(b.vx); b.vr -= b.vy * 0.08; }
			if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
			if (b.y + b.h > H) { b.y = H - b.h; b.vy = -Math.abs(b.vy); }
		}
		for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
			const a = list[i], c = list[j];
			const dx = (c.x + c.w / 2) - (a.x + a.w / 2), dy = (c.y + c.h / 2) - (a.y + a.h / 2);
			const d = Math.hypot(dx, dy) || 1, min = a.r + c.r;
			if (d >= min) continue;
			const nx = dx / d, ny = dy / d, push = (min - d) / 2;
			if (!a.drag) { a.x -= nx * push; a.y -= ny * push; }
			if (!c.drag) { c.x += nx * push; c.y += ny * push; }
			const ma = a.drag ? 1e6 : a.r * a.r, mc = c.drag ? 1e6 : c.r * c.r;
			const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
			if (rv > 0) continue;
			const imp = (-2 * rv) / (1 / ma + 1 / mc);
			if (!a.drag) { a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; }
			if (!c.drag) { c.vx += (imp / mc) * nx; c.vy += (imp / mc) * ny; }
		}
		for (const b of list) if (!b.drag) place(b);
		requestAnimationFrame(step);
	};
	const run = () => { if (running) return; running = true; last = performance.now(); requestAnimationFrame(step); };

	const spawn = (word) => {
		const key = word.dataset.float;
		if (!CUT[key]) return;
		const r = word.getBoundingClientRect(), L = box();
		const from = { x: r.left + r.width / 2 - L.left, y: r.top + r.height / 2 - L.top };
		const b = bodies.get(key);
		if (b) {
			if (!reduce && !b.drag) { const a = Math.atan2(b.y + b.h / 2 - from.y, b.x + b.w / 2 - from.x); b.vx += Math.cos(a) * 220; b.vy += Math.sin(a) * 220; }
			return;
		}
		make(key, from);
		run();
	};

	const cutWords = words.filter((w) => CUT[w.dataset.float]);
	if (touch) {
		const go = () => cutWords.forEach((w, i) => setTimeout(() => spawn(w), 900 + i * 450));
		document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
	} else {
		cutWords.forEach((w) => {
			w.addEventListener('pointerenter', () => spawn(w));
			w.addEventListener('focus', () => spawn(w));
		});
	}
})();
