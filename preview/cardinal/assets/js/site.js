/* Cardinal Build Solutions · site.js (no dependencies) */
(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.querySelector(".site-header");

  /* ── Header: hairline once the page moves ── */
  if (header) {
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ── Mobile menu ── */
  const toggle = document.querySelector(".menu-toggle");
  const sheet = document.getElementById("menu-sheet");
  if (toggle && sheet) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.querySelector(".menu-toggle__label").textContent = open ? "Close" : "Menu";
      sheet.hidden = !open;
      document.documentElement.style.overflow = open ? "hidden" : "";
      if (open) sheet.querySelector("a")?.focus();
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia("(min-width: 960px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  }

  /* ── Quotes: one at a time, every 6 s; pauses on hover/focus, stops once the visitor takes over ── */
  document.querySelectorAll("[data-quotes]").forEach((root) => {
    const slides = [...root.querySelectorAll("[data-slide]")];
    const dotsWrap = root.querySelector("[data-dots]");
    const stage = root.querySelector(".quotes__stage");
    if (slides.length < 2 || !dotsWrap) return;
    let i = 0, timer = null, paused = false, manual = false;
    const dots = slides.map((_, n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dot";
      b.setAttribute("aria-label", `Quote ${n + 1} of ${slides.length}`);
      b.addEventListener("click", () => { manual = true; stop(); show(n, true); });
      dotsWrap.appendChild(b);
      return b;
    });
    const show = (n, user) => {
      slides[i].hidden = true;
      slides[i].classList.remove("is-active", "is-entering");
      dots[i].removeAttribute("aria-current");
      i = (n + slides.length) % slides.length;
      const s = slides[i];
      s.hidden = false;
      s.classList.add("is-active");
      dots[i].setAttribute("aria-current", "true");
      void s.offsetWidth; s.classList.add("is-entering");
      stage.setAttribute("aria-live", user ? "polite" : "off");
    };
    const stop = () => { clearInterval(timer); timer = null; };
    const start = () => {
      stop();
      if (!paused && !manual && !reduceMotion.matches) timer = setInterval(() => show(i + 1, false), 6000);
    };
    root.addEventListener("pointerenter", () => { paused = true; stop(); });
    root.addEventListener("pointerleave", () => { paused = false; start(); });
    root.addEventListener("focusin", () => { paused = true; stop(); });
    root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) { paused = false; start(); } });
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    let x0 = null;
    stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { manual = true; stop(); show(i + (dx < 0 ? 1 : -1), true); }
      x0 = null;
    });
    show(0, false);
    start();
  });

  /* ── Recent work rail: arrows scroll one tile ── */
  document.querySelectorAll("[data-rail]").forEach((root) => {
    const track = root.querySelector("[data-track]");
    const prev = root.querySelector("[data-prev]");
    const next = root.querySelector("[data-next]");
    if (!track || !prev || !next) return;
    const step = () => {
      const item = track.querySelector(".rail__item");
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return item ? item.getBoundingClientRect().width + gap : track.clientWidth;
    };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
    };
    const go = (dir) => track.scrollBy({ left: dir * step(), behavior: reduceMotion.matches ? "auto" : "smooth" });
    prev.addEventListener("click", () => go(-1));
    next.addEventListener("click", () => go(1));
    track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    window.addEventListener("resize", update);
    update();
  });

  /* ── Scroll reveal: content rises in once as it nears the viewport (fade only under Reduce Motion).
     Anything already passed (anchor jump, find-in-page, fast fling) is shown at once; printing shows all. ── */
  {
    const groups = [
      ".quotes .container",
      ".recent__head", ".rail__item",
      ".section .split > *", ".history", ".team__head", ".person",
      ".trade-grid > li", ".photo-grid > li", ".grid-foot",
      ".project",
      ".contact__side", ".form-card",
      ".footer-cta",
    ];
    const pending = new Set();
    document.querySelectorAll(groups.join(",")).forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return; // first screen: never hidden
      const sibs = el.parentElement ? [...el.parentElement.children] : [];
      el.style.setProperty("--d", `${Math.min(sibs.indexOf(el) % 3, 2) * 90}ms`);
      el.setAttribute("data-reveal", "");
      pending.add(el);
    });
    let ticking = false;
    const reveal = () => {
      ticking = false;
      const line = window.innerHeight * 0.92;
      pending.forEach((el) => {
        if (el.getBoundingClientRect().top < line) { el.classList.add("is-in"); pending.delete(el); }
      });
      if (!pending.size) window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(reveal); } };
    if (pending.size) {
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      window.addEventListener("beforeprint", () => pending.forEach((el) => el.classList.add("is-in")));
    }
  }

  /* ── Trade pages: every quote link carries the trade into the form ── */
  const tradeKey = document.querySelector("[data-trade]")?.dataset.trade;
  if (tradeKey) {
    document.querySelectorAll('a[href="/preview/cardinal/contact.html"]').forEach((a) => {
      a.href = `/preview/cardinal/contact.html?trade=${encodeURIComponent(tradeKey)}`;
    });
  }

  /* ── Mobile quote dock: shows once the first screen is behind, steps aside at the footer CTA ── */
  const dock = document.querySelector("[data-dock]");
  const footerCta = document.querySelector(".footer-cta");
  if (dock) {
    let pastTop = false, atFooter = false;
    const sync = () => {
      const on = pastTop && !atFooter;
      dock.classList.toggle("is-visible", on);
      dock.inert = !on;
    };
    window.addEventListener("scroll", () => { pastTop = window.scrollY > window.innerHeight * 0.6; sync(); }, { passive: true });
    if (footerCta && "IntersectionObserver" in window) {
      // hidden from the footer CTA down to the end of the page
      new IntersectionObserver(([en]) => { atFooter = en.isIntersecting || en.boundingClientRect.top < 0; sync(); }).observe(footerCta);
    }
    sync();
  }

  /* ── Lightbox for trade galleries ── */
  const dialog = document.querySelector("[data-lightbox-dialog]");
  const tiles = [...document.querySelectorAll("[data-lightbox]")];
  if (dialog && tiles.length && typeof dialog.showModal === "function") {
    const img = document.createElement("img");
    img.decoding = "async";
    dialog.querySelector("[data-lb-stage]").appendChild(img);
    const countEl = dialog.querySelector("[data-lb-count]");
    let i = 0, opener = null;
    const show = (n) => {
      i = (n + tiles.length) % tiles.length;
      const t = tiles[i];
      const thumb = t.querySelector("img");
      img.classList.remove("is-swapping");
      void img.offsetWidth;
      img.src = t.getAttribute("href");
      img.alt = thumb ? thumb.alt : "";
      img.classList.add("is-swapping");
      countEl.textContent = `${i + 1} of ${tiles.length}`;
      const nxt = tiles[(i + 1) % tiles.length];
      if (nxt) { const pre = new Image(); pre.src = nxt.getAttribute("href"); }
    };
    tiles.forEach((t, n) => t.addEventListener("click", (e) => {
      e.preventDefault();
      opener = t;
      show(n);
      dialog.showModal();
      dialog.querySelector("[data-lb-close]").focus();
    }));
    dialog.querySelector("[data-lb-prev]").addEventListener("click", () => show(i - 1));
    dialog.querySelector("[data-lb-next]").addEventListener("click", () => show(i + 1));
    dialog.querySelector("[data-lb-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(i + 1); }
    });
    dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.classList.contains("lightbox__stage")) dialog.close(); });
    dialog.addEventListener("close", () => { img.removeAttribute("src"); opener?.focus(); });
    let x0 = null;
    dialog.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    dialog.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 48) show(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  /* ── Quote request form ──
     The form service and receiving email are still open (Formspree, Web3Forms or GoDaddy PHP).
     Set data-endpoint on the form when it is chosen; until then the form validates and shows
     the success state locally without sending anything. */
  document.querySelectorAll("[data-quote-form]").forEach((form) => {
    const card = form.closest(".form-card");
    const success = card.querySelector("[data-success]");
    const status = form.querySelector("[data-status]");
    const submit = form.querySelector('button[type="submit"]');
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    // arriving from a trade gallery: that trade is already picked
    const preset = new URLSearchParams(location.search).get("trade");
    const presetTrade = () => {
      if (!preset) return;
      const box = form.querySelector(`[data-trade-key="${CSS.escape(preset)}"]`);
      if (box) box.checked = true;
    };
    presetTrade();

    const check = (el) => {
      const err = document.getElementById(el.getAttribute("aria-describedby") || "");
      let ok = el.value.trim() !== "";
      if (ok && el.type === "email") ok = emailRe.test(el.value.trim());
      el.setAttribute("aria-invalid", String(!ok));
      if (err) err.hidden = ok;
      return ok;
    };
    const required = [...form.querySelectorAll("[required]")];
    required.forEach((el) => {
      el.addEventListener("blur", () => { if (el.value.trim() !== "" || el.getAttribute("aria-invalid")) check(el); });
      el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") check(el); });
    });

    // attachments
    const dz = form.querySelector("[data-dropzone]");
    const fileInput = dz?.querySelector('input[type="file"]');
    const list = dz?.querySelector("[data-files]");
    const renderFiles = () => {
      const files = [...(fileInput.files || [])];
      list.innerHTML = "";
      files.forEach((f) => {
        const li = document.createElement("li");
        li.textContent = `${f.name} · ${(f.size / 1048576).toFixed(1)} MB`;
        list.appendChild(li);
      });
      list.hidden = files.length === 0;
    };
    if (dz && fileInput) {
      fileInput.addEventListener("change", renderFiles);
      ["dragenter", "dragover"].forEach((t) => dz.addEventListener(t, () => dz.classList.add("is-over")));
      ["dragleave", "drop"].forEach((t) => dz.addEventListener(t, () => dz.classList.remove("is-over")));
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      status.textContent = "";
      const bad = required.filter((el) => !check(el));
      if (bad.length) { bad[0].focus(); return; }
      const endpoint = form.dataset.endpoint;
      submit.setAttribute("aria-busy", "true");
      submit.disabled = true;
      try {
        if (endpoint) {
          const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
          if (!res.ok) throw new Error(String(res.status));
        } else {
          await new Promise((r) => setTimeout(r, 500));
        }
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
        success.scrollIntoView({ block: "center", behavior: reduceMotion.matches ? "auto" : "smooth" });
      } catch {
        status.textContent = "The request did not go through. Check your connection and send it again.";
      } finally {
        submit.removeAttribute("aria-busy");
        submit.disabled = false;
      }
    });

    card.querySelector("[data-reset]")?.addEventListener("click", () => {
      form.reset();
      presetTrade();
      if (list) { list.innerHTML = ""; list.hidden = true; }
      required.forEach((el) => el.removeAttribute("aria-invalid"));
      success.hidden = true;
      form.hidden = false;
      form.querySelector("input")?.focus();
    });
  });
})();
