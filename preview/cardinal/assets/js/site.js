/* Cardinal Build Solutions · site.js
   Progressive enhancement only: every page reads and works without it. No dependencies.
   Each feature is one function; a failure in one never takes the others down. */
(() => {
  "use strict";

  const doc = document;
  const html = doc.documentElement;
  const $ = (selector, scope = doc) => scope.querySelector(selector);
  const $$ = (selector, scope = doc) => [...scope.querySelectorAll(selector)];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const scrollMode = () => (reducedMotion.matches ? "auto" : "smooth");
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* One scroll/resize loop for the page: each subscriber runs at most once per frame.
     Subscribing runs the callback once right away and returns an unsubscribe function. */
  const everyFrame = (() => {
    const subscribers = new Set();
    let queued = false;
    const run = () => {
      queued = false;
      subscribers.forEach((fn) => fn());
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(run);
      }
    };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue, { passive: true });
    return (fn) => {
      subscribers.add(fn);
      fn();
      return () => subscribers.delete(fn);
    };
  })();

  /* ── Header: a hairline appears once the page moves under it ── */
  function header() {
    const bar = $(".site-header");
    if (bar) everyFrame(() => bar.classList.toggle("is-scrolled", scrollY > 4));
  }

  /* ── Mobile menu: a full sheet under the header. While it is open the page behind is inert,
     so Tab stays in the menu and screen readers don't wander behind it. ── */
  function menu() {
    const toggle = $(".menu-toggle");
    const sheet = $("#menu-sheet");
    if (!toggle || !sheet) return;
    const label = $(".menu-toggle__label", toggle);
    const behind = $$("body > :not(.site-header)");
    let open = false;

    const set = (next, returnFocus = false) => {
      if (next === open) return;
      open = next;
      toggle.setAttribute("aria-expanded", String(open));
      if (label) label.textContent = open ? "Close" : "Menu";
      sheet.hidden = !open;
      html.classList.toggle("is-menu-open", open);
      behind.forEach((el) => { el.inert = open; });
      if (open) $("a", sheet)?.focus({ preventScroll: true });
      else if (returnFocus) toggle.focus();
    };

    toggle.addEventListener("click", () => set(!open));
    doc.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open) set(false, true);
    });
    matchMedia("(min-width: 960px)").addEventListener("change", (e) => {
      if (e.matches) set(false);
    });
  }

  /* ── Quotes: one at a time, cross-fading in place. They turn on their own every 6 s, and the
     current dot fills meanwhile; that fill is the clock. Turning pauses while the strip is off
     screen, pointed at or tabbed into. A click, swipe or arrow key hands control to the visitor
     for good. Under Reduce Motion they never turn on their own. ── */
  function quotes() {
    $$("[data-quotes]").forEach((strip) => {
      const stage = $(".quotes__stage", strip);
      const slides = $$("[data-slide]", strip);
      const dotsWrap = $("[data-dots]", strip);
      if (!stage || !dotsWrap || slides.length < 2) return;

      let current = 0;
      let hovered = false;
      let focused = false;
      let onScreen = !("IntersectionObserver" in window);
      let visitorTookOver = false;

      const show = (n, announce) => {
        current = (n + slides.length) % slides.length;
        slides.forEach((slide, k) => {
          slide.hidden = false; // without JS only the first is shown; here all stack in one cell
          slide.classList.toggle("is-active", k === current);
        });
        dots.forEach((dot, k) => {
          if (k === current) dot.setAttribute("aria-current", "true");
          else dot.removeAttribute("aria-current");
        });
        stage.setAttribute("aria-live", announce ? "polite" : "off");
      };

      const sync = () => {
        strip.classList.toggle("is-autoplay", !visitorTookOver && !reducedMotion.matches);
        strip.classList.toggle("is-paused", hovered || focused || !onScreen || doc.hidden);
      };

      const takeOver = (n) => {
        visitorTookOver = true;
        show(n, true);
        sync();
      };

      const dots = slides.map((_, n) => {
        const dot = doc.createElement("button");
        dot.type = "button";
        dot.className = "dot";
        dot.setAttribute("aria-label", `Quote ${n + 1} of ${slides.length}`);
        dot.addEventListener("click", () => takeOver(n));
        dotsWrap.append(dot);
        return dot;
      });

      dotsWrap.addEventListener("animationend", (e) => {
        if (e.animationName === "dot-fill" && strip.classList.contains("is-autoplay")) show(current + 1, false);
      });
      dotsWrap.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        takeOver(current + step);
        dots[current].focus();
      });

      strip.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse") { hovered = true; sync(); }
      });
      strip.addEventListener("pointerleave", (e) => {
        if (e.pointerType === "mouse") { hovered = false; sync(); }
      });
      strip.addEventListener("focusin", () => { focused = true; sync(); });
      strip.addEventListener("focusout", (e) => {
        if (!strip.contains(e.relatedTarget)) { focused = false; sync(); }
      });
      doc.addEventListener("visibilitychange", sync);
      reducedMotion.addEventListener("change", sync);
      if (!onScreen) {
        new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        }, { threshold: 0.6 }).observe(strip);
      }

      let startX = null;
      stage.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
      stage.addEventListener("touchend", (e) => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(dx) > 40) takeOver(current + (dx < 0 ? 1 : -1));
      }, { passive: true });

      show(0, false);
      sync();
    });
  }

  /* ── Recent work rail: the arrows page through the tiles that fit and dim at either end;
     a button that switches off while focused hands focus to its partner. ── */
  function rails() {
    $$("[data-rail]").forEach((section) => {
      const track = $("[data-track]", section);
      const prev = $("[data-prev]", section);
      const next = $("[data-next]", section);
      if (!track || !prev || !next) return;

      const page = () => {
        const tile = track.firstElementChild;
        if (!tile) return track.clientWidth;
        const style = getComputedStyle(track);
        const gap = parseFloat(style.columnGap) || 0;
        const step = tile.getBoundingClientRect().width + gap;
        const room = track.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + gap;
        return Math.max(1, Math.floor(room / step)) * step;
      };

      let queued = false;
      const update = () => {
        queued = false;
        const atStart = track.scrollLeft <= 2;
        const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
        const focused = doc.activeElement; // read first: disabling a focused button drops its focus
        prev.disabled = atStart;
        next.disabled = atEnd;
        if (focused === prev && atStart && !atEnd) next.focus({ preventScroll: true });
        if (focused === next && atEnd && !atStart) prev.focus({ preventScroll: true });
      };
      const queue = () => {
        if (!queued) {
          queued = true;
          requestAnimationFrame(update);
        }
      };

      prev.addEventListener("click", () => track.scrollBy({ left: -page(), behavior: scrollMode() }));
      next.addEventListener("click", () => track.scrollBy({ left: page(), behavior: scrollMode() }));
      track.addEventListener("scroll", queue, { passive: true });
      if ("ResizeObserver" in window) new ResizeObserver(queue).observe(track);
      update();
    });
  }

  /* ── Trade switcher: on a narrow screen the current trade is scrolled into view ── */
  function tabs() {
    const list = $(".tabs__list");
    const current = list && $('[aria-current="page"]', list);
    if (!current || list.scrollWidth <= list.clientWidth) return;
    const offset = current.getBoundingClientRect().left - list.getBoundingClientRect().left;
    list.scrollLeft += offset - (list.clientWidth - current.offsetWidth) / 2;
  }

  /* ── Scroll reveal: groups below the first screen rise in once as they near the viewport
     (a fade only under Reduce Motion). Anything already passed (anchor jump, find-in-page,
     a fast fling) shows at once, the first screen is never hidden, printing shows all. ── */
  function reveal() {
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
    $$(groups.join(",")).forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const index = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty("--d", `${(index % 3) * 90}ms`);
      el.setAttribute("data-reveal", "");
      pending.add(el);
    });
    if (!pending.size) return;

    addEventListener("beforeprint", () => pending.forEach((el) => el.classList.add("is-in")));
    let unsubscribe = null;
    const check = () => {
      const line = innerHeight * 0.92;
      pending.forEach((el) => {
        if (el.getBoundingClientRect().top < line) {
          el.classList.add("is-in");
          pending.delete(el);
        }
      });
      if (!pending.size && unsubscribe) unsubscribe();
    };
    unsubscribe = everyFrame(check);
  }

  /* ── Photos fade in as they arrive instead of popping onto the gray well ── */
  function photoFade() {
    $$(".work-tile__media img, .trade-card__media img, .photo-tile img").forEach((img) => {
      if (img.complete) return;
      img.classList.add("is-loading");
      const done = () => img.classList.remove("is-loading");
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    });
  }

  /* ── Trade pages: every quote link carries the trade into the form ── */
  function tradeLinks() {
    const trade = $("[data-trade]")?.dataset.trade;
    if (!trade) return;
    $$('a[href="/preview/cardinal/contact.html"]').forEach((a) => {
      a.href = `/preview/cardinal/contact.html?trade=${encodeURIComponent(trade)}`;
    });
  }

  /* ── Mobile quote dock: shows once the first screen is behind, steps aside from the footer CTA down ── */
  function dock() {
    const button = $("[data-dock]");
    if (!button) return;
    const cta = $(".footer-cta");
    let pastTop = false;
    let atFooter = false;
    const sync = () => {
      const on = pastTop && !atFooter;
      button.classList.toggle("is-visible", on);
      button.inert = !on;
    };
    everyFrame(() => {
      pastTop = scrollY > innerHeight * 0.6;
      sync();
    });
    if (cta && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        atFooter = entry.isIntersecting || entry.boundingClientRect.top < 0;
        sync();
      }).observe(cta);
    }
  }

  /* ── Lightbox for the trade galleries. Opens at once on the copy the grid already loaded,
     sharpens in place when the full photo has decoded, preloads both neighbours, and closes back
     onto the photo last viewed. Arrows, swipe, Escape, a tap outside or a swipe down. ── */
  function lightbox() {
    const dialog = $("[data-lightbox-dialog]");
    const tiles = $$("[data-lightbox]");
    if (!dialog || !tiles.length || typeof dialog.showModal !== "function") return;

    const count = $("[data-lb-count]", dialog);
    const closeButton = $("[data-lb-close]", dialog);
    const photo = new Image();
    photo.decoding = "async";
    photo.className = "is-swapping";
    $("[data-lb-stage]", dialog).append(photo);

    let index = 0;
    let request = 0; // bumps on every move, so a slow decode never lands on the wrong photo
    let closing = 0;
    const wrap = (n) => (n + tiles.length) % tiles.length;
    const preload = (n) => { new Image().src = tiles[wrap(n)].getAttribute("href"); };
    const decode = (src) => {
      const img = new Image();
      img.src = src;
      return img.decode().then(() => true, () => false);
    };

    const show = async (n, opening = false) => {
      index = wrap(n);
      const mine = ++request;
      const tile = tiles[index];
      const thumb = $("img", tile);
      const full = tile.getAttribute("href");
      count.textContent = `${index + 1} of ${tiles.length}`;

      let fullReady = false;
      const fullDecoded = decode(full).then((ok) => (fullReady = ok));
      const put = (src) => {
        photo.src = src;
        photo.alt = thumb?.alt ?? "";
        photo.classList.remove("is-swapping");
      };

      photo.classList.add("is-swapping");
      if (!opening) await wait(160); // the current photo fades out first
      if (mine !== request) return;

      const small = thumb?.complete && thumb.naturalWidth ? thumb.currentSrc : "";
      if (fullReady || !small) {
        await fullDecoded;
        if (mine === request) put(full);
      } else {
        put(small);
        fullDecoded.then((ok) => { if (ok && mine === request) photo.src = full; });
      }
      preload(index + 1);
      preload(index - 1);
    };

    const close = () => {
      if (!dialog.open || closing) return;
      dialog.classList.add("is-closing");
      closing = setTimeout(() => dialog.close(), 220);
    };

    tiles.forEach((tile, n) => tile.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let "open in new tab" work
      e.preventDefault();
      show(n, true);
      dialog.showModal();
      closeButton.focus();
    }));
    $("[data-lb-prev]", dialog).addEventListener("click", () => show(index - 1));
    $("[data-lb-next]", dialog).addEventListener("click", () => show(index + 1));
    closeButton.addEventListener("click", close);
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Escape
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog || e.target.matches(".lightbox__stage")) close();
    });
    dialog.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      show(index + step);
    });
    dialog.addEventListener("close", () => {
      clearTimeout(closing);
      closing = 0;
      request++;
      dialog.classList.remove("is-closing");
      photo.removeAttribute("src");
      photo.classList.add("is-swapping");
      // back onto the photo last viewed (scrolled into view if needed), once the browser has
      // finished its own focus restore
      setTimeout(() => tiles[index].focus(), 0);
    });

    let touch = null;
    dialog.addEventListener("touchstart", (e) => {
      touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; // pinch: ignore
    }, { passive: true });
    dialog.addEventListener("touchend", (e) => {
      if (!touch) return;
      const dx = e.changedTouches[0].clientX - touch.x;
      const dy = e.changedTouches[0].clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
      else if (dy > 80 && dy > Math.abs(dx)) close();
    }, { passive: true });
  }

  /* ── Quote request form. The form service and receiving email are still open (Formspree,
     Web3Forms or GoDaddy PHP): set data-endpoint on the form once chosen. Until then it validates
     and shows the success state locally without sending anything. ── */
  function quoteForms() {
    $$("[data-quote-form]").forEach((form) => {
      const card = form.closest(".form-card");
      const success = card && $("[data-success]", card);
      const status = $("[data-status]", form);
      const submit = $('button[type="submit"]', form);
      if (!success || !status || !submit) return;
      const submitLabel = submit.textContent;
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      const required = $$("[required]", form);

      // arriving from a trade gallery: that trade is already picked
      const preset = new URLSearchParams(location.search).get("trade");
      const presetTrade = () => {
        const box = preset && $(`[data-trade-key="${CSS.escape(preset)}"]`, form);
        if (box) box.checked = true;
      };
      presetTrade();

      const check = (field) => {
        const error = doc.getElementById(field.getAttribute("aria-describedby") || "");
        const value = field.value.trim();
        const ok = value !== "" && (field.type !== "email" || emailPattern.test(value));
        field.setAttribute("aria-invalid", String(!ok));
        if (error) error.hidden = ok;
        return ok;
      };
      required.forEach((field) => {
        // judged when the visitor leaves it, then live once it has been flagged
        field.addEventListener("blur", () => {
          if (field.value.trim() || field.hasAttribute("aria-invalid")) check(field);
        });
        field.addEventListener("input", () => {
          if (field.getAttribute("aria-invalid") === "true") check(field);
        });
      });

      // attachments
      const dropzone = $("[data-dropzone]", form);
      const fileInput = dropzone && $('input[type="file"]', dropzone);
      const fileList = dropzone && $("[data-files]", dropzone);
      if (fileInput && fileList) {
        fileInput.addEventListener("change", () => {
          const files = [...(fileInput.files || [])];
          fileList.replaceChildren(...files.map((file) => {
            const li = doc.createElement("li");
            li.textContent = `${file.name} · ${(file.size / 1048576).toFixed(1)} MB`;
            return li;
          }));
          fileList.hidden = !files.length;
        });
        ["dragenter", "dragover"].forEach((type) => dropzone.addEventListener(type, () => dropzone.classList.add("is-over")));
        ["dragleave", "drop"].forEach((type) => dropzone.addEventListener(type, () => dropzone.classList.remove("is-over")));
      }

      // busy: the button keeps focus (aria-disabled, not disabled) and says what is happening
      let sending = false;
      const busy = (on) => {
        sending = on;
        submit.textContent = on ? "Sending…" : submitLabel;
        for (const attr of ["aria-busy", "aria-disabled"]) {
          if (on) submit.setAttribute(attr, "true");
          else submit.removeAttribute(attr);
        }
      };

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (sending) return;
        status.textContent = "";
        const invalid = required.filter((field) => !check(field));
        if (invalid.length) {
          invalid[0].focus();
          return;
        }
        busy(true);
        try {
          const endpoint = form.dataset.endpoint;
          if (endpoint) {
            const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
          } else {
            await wait(500);
          }
          form.hidden = true;
          success.hidden = false;
          success.focus({ preventScroll: true });
          success.scrollIntoView({ block: "center", behavior: scrollMode() });
        } catch {
          status.textContent = "The request did not go through. Check your connection and send it again.";
        } finally {
          busy(false);
        }
      });

      $("[data-reset]", card)?.addEventListener("click", () => {
        form.reset();
        presetTrade();
        if (fileList) {
          fileList.replaceChildren();
          fileList.hidden = true;
        }
        required.forEach((field) => field.removeAttribute("aria-invalid"));
        $$(".field-error", form).forEach((el) => { el.hidden = true; });
        status.textContent = "";
        success.hidden = true;
        form.hidden = false;
        $("input, textarea", form)?.focus();
      });
    });
  }

  [header, menu, quotes, rails, tabs, reveal, photoFade, tradeLinks, dock, lightbox, quoteForms].forEach((init) => {
    try {
      init();
    } catch (error) {
      console.error(`site.js · ${init.name}:`, error);
    }
  });
})();
