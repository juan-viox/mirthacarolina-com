/* =============================================================================
   MIRTHA CAROLINA · SHARED SITE SCRIPT
   - Bilingual toggle (EN/ES)
   - Nav scroll state + mobile overlay + smooth scroll + current-page highlight
   - Hero canvas engine (guarded — only runs if #hero-canvas exists)
   - Hover parallax (.property-card / [data-parallax])
   - Marquee velocity
   - Magnetic CTA (guarded)
   - Neighborhood crossfade (guarded)
   - IntersectionObserver reveals
   - Cross-page hash smooth-scroll on load
   ========================================================================== */

(function () {
  'use strict';

  const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------------------
  // BILINGUAL TOGGLE
  // ---------------------------------------------------------------------------
  function setLocale(loc) {
    document.documentElement.lang = loc;
    document.querySelectorAll('[data-en]').forEach(function (el) {
      var val = el.dataset[loc];
      if (val !== undefined && val !== null) el.textContent = val;
    });
    try { localStorage.setItem('mc-locale', loc); } catch (e) {}
    document.querySelectorAll('.lang-pill').forEach(function (p) {
      p.classList.toggle('active', p.dataset.lang === loc);
    });
  }
  // expose globally so partials.js can re-run after injecting nav/footer
  window.MC_setLocale = setLocale;
  window.MC_getLocale = function () {
    try { return localStorage.getItem('mc-locale') || (document.documentElement.lang || 'en'); }
    catch (e) { return document.documentElement.lang || 'en'; }
  };

  function initLocale() {
    var loc;
    try { loc = localStorage.getItem('mc-locale'); } catch (e) {}
    if (!loc) {
      loc = (navigator.language && navigator.language.toLowerCase().startsWith('es')) ? 'es' : 'en';
    }
    setLocale(loc);
  }

  document.addEventListener('click', function (e) {
    var pill = e.target.closest('.lang-pill');
    if (pill && pill.dataset.lang) {
      setLocale(pill.dataset.lang);
    }
  });

  // ---------------------------------------------------------------------------
  // NAV: scrolled state, mobile overlay, smooth scroll, current-page highlight
  // ---------------------------------------------------------------------------
  function initNav() {
    var nav = document.getElementById('nav');
    if (nav) {
      var updateNav = function () {
        if (window.scrollY > 10) nav.classList.add('scrolled');
        else nav.classList.remove('scrolled');
      };
      updateNav();
      window.addEventListener('scroll', updateNav, { passive: true });
    }

    var burger = document.getElementById('navBurger');
    var overlay = document.getElementById('navOverlay');
    // Idempotent: initNav() runs on boot, on mc:partials-ready, and on every
    // SPA-lite page swap. Without this guard each call stacks another click
    // handler, causing the menu to toggle open→close instantly (appears
    // broken on mobile after the first navigation).
    if (burger && overlay && !burger.dataset.mcBurgerBound) {
      burger.dataset.mcBurgerBound = '1';
      var closeMenu = function () {
        overlay.classList.remove('open');
        burger.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        burger.focus();
      };
      burger.addEventListener('click', function () {
        var isOpen = overlay.classList.toggle('open');
        burger.classList.toggle('open', isOpen);
        burger.setAttribute('aria-expanded', String(isOpen));
        document.body.style.overflow = isOpen ? 'hidden' : '';
      });
      overlay.addEventListener('click', function (e) {
        // Close on link or close-button click; ignore lang-toggle button clicks
        if (e.target.closest('a, .overlay-close')) closeMenu();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlay.classList.contains('open')) closeMenu();
      });
    }

    // Current-page highlight. Live URLs have no trailing slash; the links do.
    var norm = function (p) { return p.replace(/index\.html$/, '').replace(/\/*$/, '/'); };
    var path = norm(window.location.pathname);
    document.querySelectorAll('.nav-links a, .nav-overlay a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#') return;
      var hrefPath = norm(href);
      a.classList.toggle('active', hrefPath === path || (hrefPath !== '/' && path.indexOf(hrefPath) === 0));
    });

    // Smooth scroll (focus fix) for same-page hash links
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id && id.length > 1 && document.querySelector(id)) {
          e.preventDefault();
          document.querySelector(id).scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // HERO CANVAS FRAME SEQUENCE (only runs on pages with #hero-canvas)
  // ---------------------------------------------------------------------------
  function initHero() {
    var canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var FRAME_COUNT = 121;
    var FRAME_PAD   = 4;
    var framePath = function (i) {
      var n = String(i).padStart(FRAME_PAD, '0');
      return '/assets/frames/frame_' + n + '.jpg';
    };
    var images = [];
    var framesLoaded = 0;
    var frameState = { i: 1 };

    function sizeCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width  = canvas.clientWidth  * dpr;
      canvas.height = canvas.clientHeight * dpr;
    }

    function drawFrame(i) {
      var idx = Math.max(1, Math.min(FRAME_COUNT, Math.round(i)));
      var img = images[idx - 1];
      if (!img || !img.complete || img.naturalWidth === 0) return;
      var cw = canvas.width, ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);
      var iw = img.naturalWidth, ih = img.naturalHeight;
      var scale = Math.max(cw / iw, ch / ih);
      var w = iw * scale, h = ih * scale;
      var x = (cw - w) / 2, y = (ch - h) / 2;
      ctx.drawImage(img, x, y, w, h);
    }

    sizeCanvas();
    var first = new Image();
    first.onload = function () {
      images[0] = first;
      drawFrame(1);
      preloadRest();
    };
    first.src = framePath(1);

    function preloadRest() {
      for (var i = 2; i <= FRAME_COUNT; i++) {
        (function (n) {
          var im = new Image();
          im.onload = function () { images[n - 1] = im; framesLoaded++; };
          im.onerror = function () { framesLoaded++; };
          im.src = framePath(n);
        })(i);
      }
    }

    window.addEventListener('resize', function () {
      sizeCanvas();
      drawFrame(frameState.i);
    });

    if (window.gsap && window.ScrollTrigger && !prefersReduce) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.to(frameState, {
        i: FRAME_COUNT,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.4
        },
        onUpdate: function () { drawFrame(frameState.i); }
      });
    }

    // Hero safety check — hide canvas if it remains empty
    setTimeout(function () {
      if (ctx) {
        try {
          var d = ctx.getImageData(Math.floor(canvas.width/2), Math.floor(canvas.height/2), 1, 1).data;
          if (d[3] === 0) canvas.style.display = 'none';
        } catch (e) {}
      }
    }, 2500);
  }

  // ---------------------------------------------------------------------------
  // HERO ENTRANCE ANIMATIONS
  // ---------------------------------------------------------------------------
  function initHeroEntrance() {
    if (!window.gsap || prefersReduce) return;
    if (!document.querySelector('.hero-headline')) return;
    gsap.from('.hero-eyebrow', { autoAlpha: 0, y: 24, duration: 1.1, delay: 0.3, ease: 'power3.out' });
    gsap.from('.hero-headline', { autoAlpha: 0, y: 44, duration: 1.4, delay: 0.5, ease: 'power3.out' });
    gsap.from('.hero-subline',  { autoAlpha: 0, y: 28, duration: 1.2, delay: 0.85, ease: 'power3.out' });
    // Animate the row, not .cta: its CSS transition left the buttons stuck hidden
    gsap.from('.hero-ctas', { autoAlpha: 0, y: 20, duration: 1, delay: 1.05, ease: 'power3.out' });
    gsap.from('.hero-scroll-cue', { autoAlpha: 0, duration: 1, delay: 1.4 });
  }

  // ---------------------------------------------------------------------------
  // REVEAL ON SCROLL
  // ---------------------------------------------------------------------------
  function initReveals() {
    var reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
      reveals.forEach(function (r) { io.observe(r); });
    } else {
      reveals.forEach(function (r) { r.classList.add('in'); });
    }
  }

  // ---------------------------------------------------------------------------
  // HOVER PARALLAX
  // ---------------------------------------------------------------------------
  function initParallax() {
    if (prefersReduce) return;
    document.querySelectorAll('[data-parallax]').forEach(function (card) {
      var layers = card.querySelectorAll('.layer');
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        layers.forEach(function (l) {
          var depth = parseFloat(l.dataset.depth || 0.25);
          var tx = x * depth * 40;
          var ty = y * depth * 40;
          l.style.transform = 'translate3d(' + (-tx) + 'px,' + (-ty) + 'px,0)';
        });
      });
      card.addEventListener('mouseleave', function () {
        layers.forEach(function (l) { l.style.transform = 'translate3d(0,0,0)'; });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // NEIGHBORHOOD CROSSFADE
  // ---------------------------------------------------------------------------
  function initNeighborhoods() {
    var entries = document.querySelectorAll('.nbh-entry');
    var layers  = document.querySelectorAll('.nbh-layer');
    var badge   = document.getElementById('nbhBadge');
    if (!entries.length || !layers.length) return;

    var labels = {
      holmdel: { en: 'NOW FILMING · HOLMDEL',  es: 'RODANDO · HOLMDEL'  },
      redbank: { en: 'NOW FILMING · RED BANK', es: 'RODANDO · RED BANK' },
      rumson:  { en: 'NOW FILMING · RUMSON',   es: 'RODANDO · RUMSON'   },
      pier:    { en: 'NOW FILMING · PIER VILLAGE', es: 'RODANDO · PIER VILLAGE' }
    };

    function activate(key) {
      layers.forEach(function (l) { l.classList.toggle('active', l.dataset.nbh === key); });
      entries.forEach(function (ent) { ent.classList.toggle('active', ent.dataset.nbh === key); });
      if (badge && labels[key]) {
        var loc = document.documentElement.lang === 'es' ? 'es' : 'en';
        badge.textContent = labels[key][loc];
        badge.dataset.en = labels[key].en;
        badge.dataset.es = labels[key].es;
      }
    }

    if ('IntersectionObserver' in window) {
      var nbhIO = new IntersectionObserver(function (obs) {
        var best = null, bestRatio = 0;
        obs.forEach(function (o) {
          if (o.intersectionRatio > bestRatio) { best = o; bestRatio = o.intersectionRatio; }
        });
        if (best && best.target && best.isIntersecting) {
          activate(best.target.dataset.nbh);
        }
      }, { threshold: [0.35, 0.6, 0.85], rootMargin: '-20% 0px -20% 0px' });
      entries.forEach(function (e) { nbhIO.observe(e); });
    }
  }

  // ---------------------------------------------------------------------------
  // MAGNETIC CTA
  // ---------------------------------------------------------------------------
  function initMagneticCTA() {
    if (prefersReduce) return;
    var btn = document.getElementById('magneticCTA');
    if (!btn) return;
    var radius = 80;
    window.addEventListener('mousemove', function (e) {
      var r = btn.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top  + r.height / 2;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < radius * 2) {
        var strength = Math.max(0, 1 - dist / (radius * 2));
        btn.style.transform = 'translate(' + (dx * strength * 0.35) + 'px,' + (dy * strength * 0.35) + 'px)';
      } else {
        btn.style.transform = 'translate(0,0)';
      }
    });
    btn.addEventListener('mouseleave', function () {
      btn.style.transform = 'translate(0,0)';
    });
  }

  // ---------------------------------------------------------------------------
  // MARQUEE VELOCITY
  // ---------------------------------------------------------------------------
  function initMarqueeVelocity() {
    if (prefersReduce) return;
    var lastY = window.scrollY;
    var lastT = performance.now();
    var baseDurPlaces = 48;
    var baseDurKeys   = 32;
    var baseDurStories = 60;
    var places = document.querySelector('.marquee-row.places');
    var keys   = document.querySelector('.marquee-row.keywords');
    var stories = document.getElementById('storiesMarquee');
    if (!places && !keys && !stories) return;

    var rafPending = false;
    function onScroll() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        var t = performance.now();
        var dy = Math.abs(y - lastY);
        var dt = Math.max(1, t - lastT);
        var v  = dy / dt;
        var factor = Math.min(3, 1 + v * 6);
        if (places)  places.style.animationDuration  = (baseDurPlaces / factor).toFixed(2) + 's';
        if (keys)    keys.style.animationDuration    = (baseDurKeys   / factor).toFixed(2) + 's';
        if (stories) stories.style.animationDuration = (baseDurStories / factor).toFixed(2) + 's';
        lastY = y; lastT = t;
        rafPending = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ---------------------------------------------------------------------------
  // CROSS-PAGE HASH SCROLL — on load, if URL has #hash, smooth-scroll to it
  // ---------------------------------------------------------------------------
  function initHashScroll() {
    var hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    // Let layout settle (and partials inject) before scrolling
    setTimeout(function () {
      var el = document.querySelector(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
  }

  // ---------------------------------------------------------------------------
  // BOOT
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // EDITORIAL SPREAD PARALLAX · gentle vertical drift on .ed-img elements
  // (used on the listing editorials). Idempotent — safe to
  // re-run after SPA-lite swaps.
  // ---------------------------------------------------------------------------
  function initEditorialParallax() {
    if (prefersReduce) return;
    var spreads = document.querySelectorAll('.ed-spread');
    if (!spreads.length) return;

    function update() {
      var vh = window.innerHeight || 800;
      spreads.forEach(function (s) {
        var img = s.querySelector('.ed-img');
        if (!img) return;
        var speed = parseFloat(s.getAttribute('data-parallax-speed') || '0.05');
        var rect = s.getBoundingClientRect();
        // Distance from viewport center (px). Negative = scrolled past.
        var dist = (rect.top + rect.height / 2) - vh / 2;
        // Translate the ed-img inversely so the image appears to drift slowly.
        var ty = -dist * speed;
        img.style.transform = 'translate3d(0, ' + ty.toFixed(1) + 'px, 0)';
      });
    }

    var ticking = false;
    function onScroll() {
      if (!ticking) {
        requestAnimationFrame(function () { update(); ticking = false; });
        ticking = true;
      }
    }

    // Cleanup previous listener if re-running (SPA nav)
    if (window.__mcEdScroll) {
      window.removeEventListener('scroll', window.__mcEdScroll);
      window.removeEventListener('resize', window.__mcEdScroll);
    }
    window.__mcEdScroll = onScroll;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  // ---------------------------------------------------------------------------
  // CONTACT FORM → /api/lead → VioX CRM
  // Hijacks the inquire form so submissions land in the CRM as a lead +
  // first-stage deal. Falls back to a friendly error with Mirtha's cell
  // if the proxy is unreachable. Idempotent for SPA-lite re-init.
  // ---------------------------------------------------------------------------
  function initInquireForm() {
    var form = document.getElementById('mcInquireForm');
    if (!form || form.dataset.mcBound) return;
    form.dataset.mcBound = '1';

    var statusEl = document.createElement('p');
    statusEl.className = 'inquire-status';
    statusEl.style.cssText =
      'margin-top:18px; font-family:var(--ff-body); font-size:13px;' +
      'letter-spacing:0.06em; min-height:1.2em; transition:opacity 0.4s ease;';
    form.appendChild(statusEl);

    function setStatus(msg, kind) {
      statusEl.textContent = msg || '';
      statusEl.style.color =
        kind === 'error'   ? 'var(--christies-red, #9B2032)' :
        kind === 'success' ? 'var(--champagne-dk, #A68A3F)'  :
                             'var(--muted-ink, #5b5f6a)';
      statusEl.style.opacity = msg ? '1' : '0';
    }

    // The listing field stays blank; the page they came from goes in the message instead
    function cameFrom() {
      var from = new URLSearchParams(window.location.search).get('listing');
      return from ? '\n\nCame from: ' + from.slice(0, 80) : '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var btn = form.querySelector('button[type="submit"]');
      var prevDisabled = btn ? btn.disabled : false;
      if (btn) btn.disabled = true;

      var fd = new FormData(form);
      var payload = {
        name:         (fd.get('name')         || '').toString().trim(),
        email:        (fd.get('email')        || '').toString().trim(),
        phone:        (fd.get('phone')        || '').toString().trim(),
        neighborhood: (fd.get('neighborhood') || '').toString().trim(),
        listing:      (fd.get('listing')      || '').toString().trim(),
        message:      (fd.get('message')      || '').toString().trim() + cameFrom(),
        locale:       (typeof window.MC_getLocale === 'function' ? window.MC_getLocale() : 'en'),
      };

      var loc = payload.locale === 'es' ? 'es' : 'en';
      var msgs = {
        sending:  loc === 'es' ? 'Enviando…' : 'Sending…',
        success:  loc === 'es'
                  ? 'Gracias. Mirtha Carolina responderá el mismo día hábil.'
                  : 'Thank you. Mirtha Carolina will reach out within the same business day.',
        error:    loc === 'es'
                  ? 'No se pudo enviar. Llama al 201-554-7166 y resolvemos al instante.'
                  : 'Could not send. Call 201-554-7166 and we will resolve immediately.',
      };

      setStatus(msgs.sending, 'pending');

      fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, body: d }; }); })
        .then(function (res) {
          if (res.ok) {
            setStatus(msgs.success, 'success');
            form.reset();
          } else {
            setStatus((res.body && res.body.error) || msgs.error, 'error');
          }
        })
        .catch(function () { setStatus(msgs.error, 'error'); })
        .finally(function () {
          if (btn) btn.disabled = prevDisabled;
        });
    });
  }

  /* Short form above every home list: name, email, phone and the home they like */
  function renderLeadBoxes() {
    document.querySelectorAll('[data-lead-box]:empty').forEach(function (box) {
      function field(id, type, en, es, attrs) {
        return '<div class="field"><label for="ql-' + id + '" data-en="' + en + '" data-es="' + es + '">' + en + '</label>' +
          '<input type="' + type + '" id="ql-' + id + '" name="' + id + '" ' + attrs + ' /></div>';
      }
      box.innerHTML =
        '<p class="ask-lead" data-en="Like one of these homes, or want new ones sent to you? Mirtha Carolina can help with any home here, no matter who lists it." data-es="¿Te gusta una de estas casas o quieres recibir casas nuevas? Mirtha Carolina puede ayudarte con cualquiera de ellas, sin importar quién la tenga listada."></p>' +
        '<form class="quick-lead" data-quick-lead="' + box.getAttribute('data-lead-box') + '">' +
        field('name', 'text', 'NAME', 'NOMBRE', 'required maxlength="120" autocomplete="name"') +
        field('email', 'email', 'EMAIL', 'CORREO', 'required maxlength="200" autocomplete="email"') +
        field('phone', 'tel', 'PHONE (OPTIONAL)', 'TELÉFONO (OPCIONAL)', 'maxlength="40" autocomplete="tel"') +
        field('listing', 'text', 'HOME OR TOWN (OPTIONAL)', 'CASA O CIUDAD (OPCIONAL)', 'maxlength="200"') +
        '<div class="ask-actions"><button type="submit" class="cta dark"><span data-en="SEND ME HOMES" data-es="ENVÍENME CASAS">SEND ME HOMES</span></button>' +
        '<a href="tel:+12015547166" class="cta dark"><span data-en="CALL (201) 554-7166" data-es="LLAMAR (201) 554-7166">CALL (201) 554-7166</span></a></div>' +
        '<p class="fine" data-en="By sending this, you agree that Mirtha Carolina may contact you by email or phone." data-es="Al enviar, aceptas que Mirtha Carolina te contacte por correo o teléfono."></p></form>';
      // Phones: start with the two buttons so the homes stay near the top; one tap opens the form
      var form = box.querySelector('form');
      if (window.matchMedia('(max-width: 720px)').matches) form.classList.add('is-closed');
      form.querySelector('button').addEventListener('click', function (e) {
        if (!form.classList.contains('is-closed')) return;
        e.preventDefault();
        form.classList.remove('is-closed');
        form.querySelector('input').focus();
      });
    });
  }

  function initQuickLeads() {
    document.querySelectorAll('form[data-quick-lead]').forEach(function (form) {
      if (form.dataset.mcBound) return;
      form.dataset.mcBound = '1';
      var status = document.createElement('p');
      status.className = 'quick-status';
      status.setAttribute('role', 'status');
      form.appendChild(status);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var es = typeof window.MC_getLocale === 'function' && window.MC_getLocale() === 'es';
        var btn = form.querySelector('button[type="submit"]'), fd = new FormData(form);
        function val(k) { return (fd.get(k) || '').toString().trim(); }
        function fail() {
          status.textContent = es ? 'No se pudo enviar. Llama al 201-554-7166.' : 'Could not send. Please call 201-554-7166.';
        }
        // Tell Mirtha Carolina where it came from, and the search they had open
        var note = 'From: ' + form.getAttribute('data-quick-lead');
        if (location.search && document.getElementById('mcHomeSearch')) note += '\nTheir search: ' + location.href;
        btn.disabled = true;
        status.textContent = es ? 'Enviando…' : 'Sending…';
        fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: val('name'), email: val('email'), phone: val('phone'), listing: val('listing'), message: note, locale: es ? 'es' : 'en' }),
        }).then(function (r) {
          if (!r.ok) return fail();
          form.reset();
          status.textContent = es ? 'Gracias. Mirtha Carolina se pondrá en contacto contigo.' : 'Thank you. Mirtha Carolina will be in touch.';
          var report = form.getAttribute('data-report');
          if (report) {
            status.textContent = es ? 'Gracias. Su informe está listo: ' : 'Thank you. Your report is ready: ';
            (es ? ['es', 'en'] : ['en', 'es']).forEach(function (l, i) {
              var a = document.createElement('a');
              a.href = report + l + '.pdf';
              a.target = '_blank';
              a.rel = 'noopener';
              a.textContent = l === 'es' ? 'Español (PDF)' : 'English (PDF)';
              if (i) status.appendChild(document.createTextNode(' · '));
              status.appendChild(a);
            });
          }
        }).catch(fail).finally(function () { btn.disabled = false; });
      });
    });
  }

  /* Home search: builds a filtered link to Mirtha's own FlexMLS search page. */
  function initHomeSearch() {
    function es() { return typeof window.MC_getLocale === 'function' && window.MC_getLocale() === 'es'; }
    function placeholders() {
      document.querySelectorAll('[data-ph-en]').forEach(function (el) {
        el.placeholder = el.getAttribute(es() ? 'data-ph-es' : 'data-ph-en');
      });
    }
    placeholders();
    if (!window.MC_hsLocaleBound) {
      window.MC_hsLocaleBound = true;
      new MutationObserver(placeholders).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }

    var form = document.getElementById('mcHomeSearch');
    if (!form || form.dataset.mcBound) return;
    form.dataset.mcBound = '1';
    var BASE = 'https://my.flexmls.com/MirthaSolorzano/search/idx_links/default/listings';
    var KIND = {
      single: "PropertySubType Eq 'Single Family Residence'",
      condo: "PropertySubType Eq 'Condominium'",
      adult: "PropertySubType Eq 'Adult Community'"
    };
    var PRICES = {
      A: [200000, 300000, 400000, 500000, 600000, 750000, 900000, 1000000, 1250000, 1500000, 2000000, 3000000, 5000000],
      F: [1500, 2000, 2500, 3000, 3500, 4000, 5000, 7500, 10000]
    };
    var FIELDS = ['where', 'type', 'min', 'max', 'beds', 'baths', 'kind'];
    var el = form.elements;
    var frame = document.getElementById('hsFrame');
    var status = form.querySelector('.hs-status');
    var toggle = form.querySelector('.hs-toggle');
    var towns = document.querySelectorAll('.hs-town');
    var townNames = {};
    document.querySelectorAll('#hs-towns option').forEach(function (o) { townNames[o.value.toLowerCase()] = o.value; });

    function fillPrices() {
      ['min', 'max'].forEach(function (n) {
        while (el[n].options.length > 1) el[n].remove(1);
        PRICES[el.type.value].forEach(function (v) { el[n].add(new Option('$' + v.toLocaleString('en-US'), v)); });
      });
      // Multi-family and land are for-sale categories in the MLS
      Array.prototype.forEach.call(el.kind.options, function (o) {
        o.disabled = el.type.value === 'F' && (o.value === 'multi' || o.value === 'land');
      });
      if (el.kind.selectedOptions[0] && el.kind.selectedOptions[0].disabled) el.kind.value = '';
    }

    function title(s) { return s.toLowerCase().replace(/(^|[ -])[a-z]/g, function (c) { return c.toUpperCase(); }); }

    // Turns the search box into Flexmls filters
    function place(raw) {
      var s = raw.replace(/[^\w\s,.#-]/g, '').replace(/,?\s*\b(nj|new jersey)\b\.?/i, '').replace(/\s+/g, ' ').trim();
      if (!s) return ["CountyOrParish Eq 'Monmouth'"];
      if (/^\d{8}$/.test(s)) return ["ListingId Eq '" + s + "'"];
      if (/^\d{5}$/.test(s)) return ["PostalCode Eq '" + s + "'"];
      var zip = s.match(/[ ,]+(\d{5})$/);
      if (zip) s = s.slice(0, zip.index);
      var addr = s.match(/^(\d+[a-z]?)\s+([^,#]+)(?:[^,]*,\s*([^,]+))?/i);
      var out = [];
      if (addr) {
        var street = addr[2].trim(), town = (addr[3] || '').trim();
        if (!town) Object.keys(townNames).forEach(function (n) {
          var at = street.toLowerCase().lastIndexOf(' ' + n);
          if (at > 0 && at + n.length + 1 === street.length && n.length > town.length) town = n;
        });
        if (town && !addr[3]) street = street.slice(0, -town.length).trim();
        street = street.replace(/\./g, '').replace(/^(n|s|e|w|ne|nw|se|sw|north|south|east|west)\s+(?=\S+\s+\S)/i, '')
          .replace(/\s+(street|st|avenue|ave|road|rd|drive|dr|lane|ln|court|ct|place|pl|boulevard|blvd|terrace|ter|way|circle|cir|parkway|pkwy|highway|hwy)(\s+(apt|unit)?\s*\w+)?$/i, '');
        out.push("StreetNumber Eq '" + addr[1] + "'", "StreetName Eq '*" + title(street) + "*'");
        if (town && /^[a-z .-]+$/i.test(town)) out.push("City Eq '" + title(town) + "'");
      } else {
        s = title(s.split(',')[0].trim());
        if (!/[a-z]/i.test(s)) return null;
        out.push(townNames[s.toLowerCase()] ? "City Eq '" + townNames[s.toLowerCase()] + "'"
          : "(City Eq '" + s + "' Or SubdivisionName Eq '*" + s + "*')");
      }
      if (zip) out.push("PostalCode Eq '" + zip[1] + "'");
      return out;
    }

    function search(scroll) {
      var where = place(el.where.value);
      if (!where) {
        status.textContent = es() ? 'Escribe una dirección, ciudad, vecindario o ZIP.' : 'Enter an address, city, neighborhood or ZIP.';
        el.where.focus();
        return;
      }
      if (el.min.value && el.max.value && +el.min.value > +el.max.value) {
        status.textContent = es() ? 'El precio mínimo es mayor que el máximo.' : 'The minimum price is higher than the maximum.';
        return;
      }
      status.textContent = '';
      var kind = el.kind.value;
      var f = ["MlsStatus Eq 'Active'", "PropertyType Eq '" + (kind === 'multi' ? 'D' : kind === 'land' ? 'C' : el.type.value) + "'"].concat(where);
      if (KIND[kind]) f.push(KIND[kind]);
      if (el.min.value) f.push('ListPrice Ge ' + el.min.value + '.00');
      if (el.max.value) f.push('ListPrice Le ' + el.max.value + '.00');
      if (kind !== 'land') {
        if (el.beds.value) f.push('BedsTotal Ge ' + el.beds.value);
        if (el.baths.value) f.push('BathsTotal Ge ' + el.baths.value);
      }
      var url = BASE + '?_filter=' + encodeURIComponent(f.join(' And ')).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\*/g, '%2A');
      // replace() keeps the Back button on this site, not inside the results box
      frame.removeAttribute('loading');
      try { frame.contentWindow.location.replace(url); } catch (e) { frame.src = url; }
      // One address or MLS number brings up a home or two, so the list stays short
      frame.parentNode.classList.toggle('is-short', /(StreetNumber|ListingId) Eq/.test(where[0]));
      var typed = el.where.value.trim().toLowerCase();
      towns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.town.toLowerCase() === typed)); });
      var n = ['min', 'max', 'beds', 'baths', 'kind'].filter(function (k) { return el[k].value; }).length;
      toggle.dataset.count = n || '';
      // Keep the search in the address so it can be shared or refreshed
      var q = FIELDS.filter(function (k) { return el[k].value && !(k === 'type' && el[k].value === 'A'); })
        .map(function (k) { return k + '=' + encodeURIComponent(el[k].value.trim()); }).join('&');
      try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '')); } catch (e) { /* address stays as is */ }
      if (scroll) document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); search(true); });
    el.type.addEventListener('change', fillPrices);
    form.querySelectorAll('select').forEach(function (s) { s.addEventListener('change', function () { search(false); }); });
    toggle.addEventListener('click', function () {
      toggle.setAttribute('aria-expanded', String(form.classList.toggle('filters-open')));
    });
    form.querySelector('.hs-reset').addEventListener('click', function () { form.reset(); fillPrices(); search(false); });
    towns.forEach(function (b) {
      b.addEventListener('click', function () { el.where.value = b.dataset.town; search(true); });
    });

    // Full screen opens on this page, so buyers stay on the site
    var openFull = document.getElementById('hsAll'), closeFull = document.getElementById('hsClose');
    function full(on) {
      frame.removeAttribute('loading');
      frame.parentNode.classList.toggle('is-full', on);
      (on ? closeFull : openFull).focus();
    }
    openFull.addEventListener('click', function () { full(true); });
    closeFull.addEventListener('click', function () { full(false); });
    frame.parentNode.addEventListener('keydown', function (e) { if (e.key === 'Escape') full(false); });

    fillPrices();
    var params = new URLSearchParams(location.search), given = false;
    if (params.get('type') === 'F') { el.type.value = 'F'; fillPrices(); given = true; }
    FIELDS.forEach(function (k) {
      if (k === 'type' || !params.get(k)) return;
      el[k].value = params.get(k).slice(0, 80);
      if (el[k].value) given = true; else if (el[k].tagName === 'SELECT') el[k].value = '';
    });
    if (given) search(!!params.get('where'));
  }

  function boot() {
    renderLeadBoxes();
    initLocale();
    initNav();
    initHero();
    initHeroEntrance();
    initReveals();
    initParallax();
    initNeighborhoods();
    initMagneticCTA();
    initMarqueeVelocity();
    initHashScroll();
    initEditorialParallax();
    initInquireForm();
    initQuickLeads();
    initHomeSearch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // When partials.js finishes injecting the nav/footer, re-wire nav behaviors
  document.addEventListener('mc:partials-ready', function () {
    initNav();
  });

  // Expose for SPA-lite re-init after page swaps (see spa-nav.js)
  window.MC_boot = boot;
  window.MC_initNav = initNav;
})();
