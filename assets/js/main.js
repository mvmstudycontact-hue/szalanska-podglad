/* Patrycja Szałańska: skrypty strony (bez zależności) */
(function () {
  'use strict';

  // Klasa .js włącza animacje wejścia. Dodawana tutaj (a nie w HTML), żeby treść
  // pozostała w pełni widoczna, gdyby ten plik z jakiegoś powodu się nie wczytał.
  document.documentElement.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- rok w stopce ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- polska typografia: bez "sierotek" (w, z, i, o, a, u na końcu wiersza) ---------- */
  (function () {
    var root = $('main') || document.body;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode && n.parentNode.nodeName;
        return (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    var re = /(^|[\s(„])([wziouaWZIOUA]) (?=\S)/g;
    nodes.forEach(function (t) {
      if (t.nodeValue.indexOf(' ') === -1) return;
      var v = t.nodeValue.replace(re, '$1$2 ').replace(re, '$1$2 ');
      if (v !== t.nodeValue) t.nodeValue = v;
    });
  })();

  /* ---------- delikatne wejścia elementów ---------- */
  (function () {
    var root = document.documentElement;

    // pasek postępu czytania u góry strony
    var bar = document.createElement('div');
    bar.className = 'scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    function progress() {
      var max = root.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.pageYOffset / max) : 0).toFixed(4) + ')';
    }

    var motion = !reduceMotion && ('IntersectionObserver' in window);

    // elementy, które nie mają znacznika w HTML: [selektor, efekt, wymuś efekt]
    var AUTO = [
      ['.about__media', 'curtain', true], ['.price-cover', 'curtain', true],   // zdjęcie we Współpracy pojawia się bez animacji
      ['.fact', ''], ['.qa', ''], ['.steps', ''], ['.tile', ''],
      ['.how__step', ''], ['.why__head', 'left'], ['.why__text', 'right'], ['.service', ''], ['.docs__note', ''],
      ['.blogbar', ''], ['.lead-post', ''], ['.pcard', ''], ['.sidecard', ''], ['main .empty', ''], ['.thanks', '']
    ];
    if (motion) {
      AUTO.forEach(function (a) {
        $$(a[0]).forEach(function (el) {
          if (el.hasAttribute('data-rise')) { if (a[2]) el.setAttribute('data-rise', a[1]); return; }
          if (el.parentElement && el.parentElement.closest('[data-rise]')) return;   // rodzic już się animuje
          el.setAttribute('data-rise', a[1]);
        });
      });
    }

    var items = $$('[data-rise]');
    if (motion && items.length) {
      // To, co widać od razu po wczytaniu (albo jest już powyżej), zostaje bez animacji — nic nie "mruga".
      var vh = window.innerHeight, later = [];
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.92) el.classList.add('is-in', 'is-done');
        else later.push(el);
      });
      root.classList.add('anim');

      var io = new IntersectionObserver(function (entries) {
        var k = 0;
        entries.forEach(function (e) {
          var el = e.target;
          var above = e.boundingClientRect.bottom < 0 && (e.boundingClientRect.width || e.boundingClientRect.height);
          if (!e.isIntersecting && !above) return;
          io.unobserve(el);
          if (above) { el.classList.add('is-in', 'is-done'); return; }
          var d = parseFloat(getComputedStyle(el).getPropertyValue('--d'));
          if (isNaN(d)) { d = Math.min(k, 5) * 90; k++; el.style.setProperty('--d', d + 'ms'); }   // elementy z jednego rzędu wchodzą po kolei
          el.classList.add('is-in');
          setTimeout(function () { el.classList.add('is-done'); }, d + 1800);
        });
      }, { rootMargin: '0px 0px -9% 0px', threshold: 0 });
      later.forEach(function (el) { io.observe(el); });
    } else {
      items.forEach(function (el) { el.classList.add('is-in'); });
    }

    // ruch związany z przewijaniem: portret w nagłówku, posąg, zdjęcie przy biurku
    var hero = $('.hero'), layers = motion ? $$('.coop__media, .about2__media') : [];
    var ticking = false;
    function frame() {
      ticking = false;
      progress();
      if (!motion) return;
      var vh = window.innerHeight, y = window.pageYOffset;
      if (hero) {
        var end = hero.offsetTop + hero.offsetHeight;
        hero.style.setProperty('--sy', Math.max(0, Math.min(1, y / end)).toFixed(3));
      }
      layers.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) return;
        el.style.setProperty('--py', Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height))).toFixed(3));
      });
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', onScroll);
    frame();
  })();

  /* ---------- ruch i akcenty: nagłówki, pasek z tekstem, poświata, karty, przyciski, ceny ---------- */
  (function () {
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var canObserve = 'IntersectionObserver' in window;

    // napisy na przyciskach przewijają się przy najechaniu (tylko odnośniki z samym tekstem;
    // przyciski formularzy i sklepu zostają, bo skrypty zmieniają ich napisy)
    $$('a.btn').forEach(function (b) {
      if (b.hasAttribute('data-add') || b.hasAttribute('data-koszyk')) return;
      var t = b.textContent.replace(/\s+/g, ' ').trim();
      if (b.children.length || !t) return;
      if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', t);      // napis powtórzony w CSS nie jest czytany dwa razy
      var s = document.createElement('span'), i = document.createElement('span');
      s.className = 'btn__t';
      s.setAttribute('data-t', t);
      i.textContent = t;
      s.appendChild(i);
      b.textContent = '';
      b.appendChild(s);
    });

    // nagłówki wchodzą słowo po słowie
    if (!reduceMotion && canObserve) {
      var split = function (el) {
        var n = 0;
        (function walk(node) {
          Array.prototype.slice.call(node.childNodes).forEach(function (c) {
            if (c.nodeType === 3) {
              var frag = document.createDocumentFragment();
              c.nodeValue.split(/([ \n\t]+)/).forEach(function (p) {       // twarda spacja zostaje w środku "słowa"
                if (!p) return;
                if (/^[ \n\t]+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
                var w = document.createElement('span'), i = document.createElement('span');
                w.className = 'w';
                i.textContent = p;
                i.style.setProperty('--i', n++);
                w.appendChild(i);
                frag.appendChild(w);
              });
              node.replaceChild(frag, c);
            } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
          });
        })(el);
        el.classList.add('has-words');
        return n;
      };
      var show = function (el, n) {
        el.classList.add('is-words-in');
        setTimeout(function () { el.classList.add('is-words-done'); }, n * 55 + 1500);
      };
      var wio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting && e.boundingClientRect.bottom >= 0) return;
          wio.unobserve(e.target);
          show(e.target, e.target._n);
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
      $$('.hero__title, .h2, .cta-band__big').forEach(function (el) {
        if (!el.textContent.trim() || el.id === 'thanks-title') return;
        el._n = split(el);
        if (el.classList.contains('hero__title')) requestAnimationFrame(function () { requestAnimationFrame(function () { show(el, el._n); }); });
        else wio.observe(el);
      });
    }

    // pasek z przewijanym tekstem: wiersz powielony tyle razy, żeby zawsze wypełniał ekran
    $$('.ticker').forEach(function (t) {
      var track = $('.ticker__track', t), row = track && $('.ticker__row', track);
      if (!row || reduceMotion) return;
      var timer = null;
      function build() {
        while (track.children.length > 1) track.removeChild(track.lastChild);
        var w = row.getBoundingClientRect().width;
        if (!w) return;
        var half = Math.max(1, Math.ceil(window.innerWidth / w));
        for (var i = 1; i < half * 2; i++) track.appendChild(row.cloneNode(true));
        t.style.setProperty('--t', Math.max(18, Math.round(half * w / 62)) + 's');
        t.classList.add('is-on');
      }
      build();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
      window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(build, 200); });
    });

    // bordowa poświata w ciemnych sekcjach: stoi w miejscu.
    // Poświata płynąca za kursorem (także ta na kartach) została usunięta 28.12.2026 na prośbę Klientki:
    // odwiedzający brali ją za usterkę ekranu.
    if (!reduceMotion) $$('.hero, .section--dark').forEach(function (sec) {
      var a = document.createElement('span');
      a.className = 'aura';
      a.setAttribute('aria-hidden', 'true');
      a.appendChild(document.createElement('i'));
      sec.appendChild(a);
    });

    if (fine) {
      // przyciski lekko podążają za kursorem
      if (!reduceMotion) $$('.btn').forEach(function (b) {
        b.addEventListener('mousemove', function (e) {
          var r = b.getBoundingClientRect();
          b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px';
        });
        b.addEventListener('mouseleave', function () { b.style.translate = ''; });
      });
    }

    // ikony w pasku atutów: kształty przygotowane do rysowania (animacja w CSS)
    $$('.fact svg').forEach(function (svg) {
      $$('path, circle', svg).forEach(function (p) { p.setAttribute('pathLength', '1'); p.classList.add('dr'); });
    });

    // ceny liczą się od zera, gdy cennik pojawia się na ekranie
    if (!reduceMotion && canObserve) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          cio.unobserve(e.target);
          var node = e.target._num, cel = e.target._cel, start = null;
          (function krok(t) {
            if (start === null) start = t;
            var p = Math.min(1, (t - start) / 1300);
            node.nodeValue = String(Math.round(cel * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(krok);
          })(performance.now());
        });
      }, { threshold: 0.6 });
      $$('.price__val').forEach(function (el) {
        var node = Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 3 && /^\s*\d+\s*$/.test(c.nodeValue); })[0];
        if (!node) return;
        el._num = node;
        el._cel = parseInt(node.nodeValue, 10);
        cio.observe(el);
      });
    }
  })();

  /* ---------- menu na telefonie (pełnoekranowe) ---------- */
  (function () {
    var nav = $('.hero .nav'), list = nav && $('.nav__links', nav);
    if (!nav || !list) return;
    var cta = $('.nav__cta', nav);
    var panel = document.createElement('div');
    panel.className = 'menu';
    panel.id = 'menu';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Menu');
    var html = '<div class="menu__top"><span class="menu__brand">Patrycja Szałańska</span>'
      + '<button class="menu__close" type="button" aria-label="Zamknij menu"></button></div><ul class="menu__links">';
    $$('a', list).forEach(function (a) {
      html += '<li><a href="' + a.getAttribute('href') + '"' + (a.getAttribute('aria-current') ? ' aria-current="page"' : '') + '>' + a.textContent + '</a></li>';
    });
    html += '</ul><div class="menu__foot">'
      + (cta ? '<a class="btn btn--light" href="' + cta.getAttribute('href') + '">' + cta.textContent + '</a>' : '')
      + '<a class="menu__tel" href="tel:+48665646568">665 646 568</a></div>';
    panel.innerHTML = html;
    document.body.appendChild(panel);
    var closeBtn = $('.menu__close', panel);

    function make() {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-btn';
      b.setAttribute('aria-controls', 'menu');
      b.setAttribute('aria-expanded', 'false');
      b.innerHTML = '<span class="menu-btn__t">Menu</span><span class="menu-btn__i" aria-hidden="true"></span>';
      return b;
    }
    var btns = [make()], last = null;
    ($('.nav__right', nav) || nav).appendChild(btns[0]);
    var bar = $('#floatnav');
    if (bar) {
      var b2 = make();
      bar.appendChild(b2);
      btns.push(b2);
      var tab = function () { if (bar.classList.contains('is-on')) b2.removeAttribute('tabindex'); else b2.setAttribute('tabindex', '-1'); };
      new MutationObserver(tab).observe(bar, { attributes: true, attributeFilter: ['class'] });
      tab();
    }
    var isOpen = false, hideTimer = null;
    function set(open) {
      isOpen = open;
      clearTimeout(hideTimer);
      document.documentElement.classList.toggle('menu-open', open);
      btns.forEach(function (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
      if (open) {
        panel.hidden = false;
        void panel.offsetWidth;                       // przeglądarka zapamiętuje stan początkowy, potem rusza przejście z CSS
        panel.classList.add('is-open');
      } else {
        panel.classList.remove('is-open');
        if (reduceMotion) panel.hidden = true;
        else hideTimer = setTimeout(function () { panel.hidden = true; }, 480);   // chowamy dopiero po animacji zamykania
      }
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () { last = b; set(true); closeBtn.focus(); });
    });
    closeBtn.addEventListener('click', function () { set(false); if (last) last.focus(); });
    panel.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) { set(false); if (last) last.focus(); } });
    window.addEventListener('resize', function () { if (isOpen && window.innerWidth > 1100) set(false); });
  })();

  /* ---------- pływające menu ---------- */
  (function () {
    var bar = $('#floatnav');
    var hero = $('.hero') || $('.page-head');
    if (!bar || !hero) return;
    var links = $$('a', bar);
    var on = false;
    function update() {
      var should = hero.getBoundingClientRect().bottom < 40;
      if (should === on) return;
      on = should;
      bar.classList.toggle('is-on', on);
      bar.setAttribute('aria-hidden', on ? 'false' : 'true');
      links.forEach(function (a) { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* ---------- schemat współpracy: kroki podświetlają się po kolei ---------- */
  (function () {
    var root = $('#steps');
    if (!root) return;
    var steps = $$('.step', root);
    var fill = $('.steps__fill', root);
    var count = steps.length;
    var current = -1, timer = null, visible = false, hovering = false;

    function isVertical() { return window.matchMedia('(max-width: 820px)').matches; }

    function show(i) {
      current = i;
      steps.forEach(function (s, k) {
        s.classList.toggle('is-done', k <= i);
        s.classList.toggle('is-now', k === i);
      });
      var ratio = i < 0 ? 0 : (i + 1) / count;
      fill.style.transform = (isVertical() ? 'scaleY(' : 'scaleX(') + ratio + ')';
    }

    function tick() {
      if (!visible || hovering) return;
      var next = current + 1;
      if (next >= count) { show(-1); timer = setTimeout(tick, 700); return; }
      show(next);
      timer = setTimeout(tick, next === count - 1 ? 3200 : 1300);
    }

    if (reduceMotion || !('IntersectionObserver' in window)) { show(count - 1); steps.forEach(function (s) { s.classList.remove('is-now'); }); return; }

    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      clearTimeout(timer);
      if (visible) timer = setTimeout(tick, 350);
    }, { threshold: 0.35 }).observe(root);

    steps.forEach(function (s, i) {
      s.addEventListener('mouseenter', function () { hovering = true; clearTimeout(timer); show(i); });
      s.addEventListener('mouseleave', function () { hovering = false; clearTimeout(timer); timer = setTimeout(tick, 1300); });
    });
    window.addEventListener('resize', function () { show(current); });
  })();

  /* ---------- FAQ: akordeon + numery podświetlane w miarę przewijania ---------- */
  (function () {
    var list = $('#faq-list');
    if (!list) return;
    var items = $$('.qa', list);

    items.forEach(function (qa, i) {
      var btn = $('.qa__q', qa), panel = $('.qa__a', qa);
      var id = 'faq-a-' + (i + 1);
      panel.id = id; panel.setAttribute('role', 'region');
      btn.setAttribute('aria-controls', id);
      panel.inert = true;
      btn.addEventListener('click', function () {
        var open = !qa.classList.contains('is-open');
        qa.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        panel.inert = !open;
      });
    });

    // wyszukiwarka w pytaniach została usunięta 28.12.2026 na prośbę Klientki

    var ticking = false;
    function light() {
      ticking = false;
      var line = window.innerHeight * 0.62, now = -1;
      items.forEach(function (qa, i) {
        var lit = !qa.hidden && qa.getBoundingClientRect().top < line;
        qa.classList.toggle('is-lit', lit);
        if (lit) now = i;
      });
      items.forEach(function (qa, i) { qa.classList.toggle('is-now', i === now); });
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(light); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    light();

    /* dane strukturalne FAQ dla Google */
    try {
      var data = {
        '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: items.map(function (qa) {
          return {
            '@type': 'Question',
            name: $('.qa__title', qa).textContent.trim(),
            acceptedAnswer: { '@type': 'Answer', text: $('.qa__body', qa).textContent.replace(/\s+/g, ' ').trim() }
          };
        })
      };
      var s = document.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(data);
      document.head.appendChild(s);
    } catch (e) { /* bez znaczenia dla działania strony */ }
  })();

  /* ---------- formularze (kontakt + zapytanie o umowy) ---------- */
  $$('form[data-mailto]').forEach(function (form) {
    var status = $('.form__status', form);
    var messageOptional = form.hasAttribute('data-message-optional');

    if (form.elements.topic) {
      $$('a[data-topic]').forEach(function (link) {
        link.addEventListener('click', function (event) {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          form.elements.topic.value = link.dataset.topic;
        });
      });
    }

    function picked() {
      return $$('input[name="product"]:checked', form).map(function (i) { return i.value; });
    }

    function setError(input, msg) {
      var field = input.closest('.field');
      if (!field) return;
      field.classList.toggle('has-error', !!msg);
      var err = $('.field__err', field);
      if (err) err.textContent = msg || '';
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }

    function validate() {
      var ok = true, first = null;
      var f = form.elements;
      var checks = [
        [f.name, function (v) { return v.trim().length >= 3 ? '' : 'Podaj imię i nazwisko.'; }],
        [f.phone, function (v) { return v.replace(/\D/g, '').length >= 9 ? '' : 'Podaj numer telefonu (min. 9 cyfr).'; }],
        [f.email, function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Podaj poprawny adres e-mail.'; }],
        [f.message, function (v) {
          if (v.trim().length >= 10) return '';
          if (!messageOptional) return 'Opisz krótko swoją sprawę.';
          return picked().length ? '' : 'Zaznacz interesujące Cię pozycje albo opisz, czego potrzebujesz.';
        }]
      ];
      checks.forEach(function (c) {
        var msg = c[1](c[0].value);
        setError(c[0], msg);
        if (msg) { ok = false; first = first || c[0]; }
      });
      var consentMsg = f.consent.checked ? '' : 'Zgoda jest wymagana, abym mogła odpowiedzieć na zapytanie.';
      setError(f.consent, consentMsg);
      if (consentMsg) { ok = false; first = first || f.consent; }
      if (first) first.focus();
      return ok;
    }

    form.addEventListener('input', function (e) {
      if (e.target.closest('.field.has-error')) setError(e.target, '');
      if (e.target.name === 'product' && form.elements.message.closest('.field.has-error')) setError(form.elements.message, '');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form__status';
      status.textContent = '';
      if (!validate()) {
        status.classList.add('is-err');
        status.textContent = 'Uzupełnij zaznaczone pola.';
        return;
      }
      var f = form.elements;
      var topic = (form.querySelector('input[name="topic"]:checked') || {}).value || '';
      var products = picked();
      var payload = { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), topic: topic, products: products, message: f.message.value.trim(), consent: !!f.consent.checked };
      var endpoint = form.getAttribute('data-endpoint');
      // zapytania o mediację trafiają na osobną skrzynkę
      var adres = (topic === 'Mediacja' && form.getAttribute('data-mailto-mediacja')) || form.getAttribute('data-mailto');

      if (endpoint) {
        // wysyłka przez skrypt na serwerze (api/kontakt.php)
        var btn = form.querySelector('[type="submit"]');
        payload.website = f.website ? f.website.value : '';       // pole-pułapka na roboty, człowiek go nie widzi
        if (btn) btn.disabled = true;
        status.textContent = 'Wysyłam zapytanie.';
        fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(payload) })
          .then(function (r) {
            return r.json().catch(function () { return null; }).then(function (d) {
              if (!r.ok || !d || !d.ok) throw new Error((d && d.blad) || '');
            });
          })
          .then(function () { form.reset(); status.textContent = ''; okno(false); })
          .catch(function (err) {
            status.classList.add('is-err');
            status.textContent = err.message || ('Nie udało się wysłać zapytania. Spróbuj ponownie albo napisz bezpośrednio na adres ' + adres + ' lub zadzwoń: 665 646 568.');
          })
          .then(function () { if (btn) btn.disabled = false; });
        return;
      }

      // wersja pokazowa (podgląd bez serwera): samo okienko, nic nie jest wysyłane
      if (form.hasAttribute('data-pokaz')) { form.reset(); okno(true); return; }

      // bez skryptu na serwerze: otwiera program pocztowy z gotową wiadomością
      var subject = (form.getAttribute('data-subject') || 'Zapytanie ze strony') + (topic ? ': ' + topic.toLowerCase() : '');
      var body = (products.length ? 'Interesują mnie:\n' + products.map(function (x) { return '- ' + x; }).join('\n') + '\n\n' : '')
        + (payload.message ? payload.message + '\n\n' : '')
        + payload.name + '\ntel. ' + payload.phone + '\n' + payload.email + (topic ? '\nRodzaj sprawy: ' + topic : '');
      window.location.href = 'mailto:' + adres + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      status.classList.add('is-ok');
      status.textContent = 'Otwieram Twój program pocztowy z gotową wiadomością. Wystarczy kliknąć „Wyślij”.';
    });
  });

  /* ---------- okienko z potwierdzeniem wysłania zapytania (samo znika po kilkunastu sekundach) ---------- */
  function okno(pokaz) {
    var stare = $('.okno');
    if (stare) stare.parentNode.removeChild(stare);
    var wroc = document.activeElement, timer = null;
    var o = document.createElement('div');
    o.className = 'okno';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-labelledby', 'okno-h');
    o.innerHTML = '<div class="okno__box">'
      + '<button class="okno__x" type="button" aria-label="Zamknij okno"></button>'
      + '<span class="okno__ok" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 16.5l5.5 5.5L24.5 10.5"/></svg></span>'
      + '<h2 class="okno__h" id="okno-h">Zapytanie zostało wysłane</h2>'
      + '<p>Twoje zapytanie z formularza kontaktowego zostało do mnie pomyślnie przesłane. Odpowiedź ode mnie powinna nadejść w ciągu najbliższych 3 dni roboczych.</p>'
      + '<p>Jeżeli w tym czasie nie otrzymasz ode mnie odpowiedzi, uprzejmie proszę o przesłanie przypomnienia w wiadomości mailowej lub SMS.</p>'
      + (pokaz ? '<p class="okno__demo">Wersja pokazowa strony: ta wiadomość nie została wysłana.</p>' : '')
      + '<button class="btn okno__btn" type="button">Zamknij</button>'
      + '<span class="okno__czas" aria-hidden="true"></span></div>';
    function zamknij() {
      clearTimeout(timer);
      document.removeEventListener('keydown', klawisz);
      o.classList.remove('is-on');
      setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, reduceMotion ? 0 : 320);
      if (wroc && wroc.focus) wroc.focus();
    }
    function klawisz(e) { if (e.key === 'Escape') zamknij(); }
    o.addEventListener('click', function (e) {
      if (e.target === o || (e.target.closest && e.target.closest('.okno__x, .okno__btn'))) zamknij();
    });
    document.addEventListener('keydown', klawisz);
    document.body.appendChild(o);
    void o.offsetWidth;                                  // stan początkowy zapamiętany, rusza przejście z CSS
    o.classList.add('is-on');
    $('.okno__btn', o).focus();
    timer = setTimeout(zamknij, 16000);
  }

  /* ---------- koszyk: odnośnik z licznikiem w menu ---------- */
  (function () {
    var self = $('script[src*="assets/js/main.js"]');
    var base = self ? self.getAttribute('src').split('assets/js/main.js')[0] : '';
    var onShop = !!$('[data-add], #koszyk, #thanks');     // na stronach sklepu odnośnik widać zawsze
    var ICON = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3.2 5.6h11.6l-1 9.9H4.2z"/><path d="M6.3 7.6V4.9a2.7 2.7 0 0 1 5.4 0v2.7"/></svg>';
    var items = [];

    function count() {
      try {
        var c = JSON.parse(localStorage.getItem('ps-koszyk') || '{}'), n = 0;
        Object.keys(c || {}).forEach(function (k) { var q = parseInt(c[k], 10); if (q > 0) n += q; });
        return n;
      } catch (e) { return 0; }
    }
    function make() {
      var li = document.createElement('li');
      li.className = 'cartli';
      var a = document.createElement('a');
      a.className = 'cartlink';
      a.href = base + 'koszyk.html';
      a.innerHTML = ICON + '<span class="cartlink__t">Koszyk</span><b class="cartlink__n"></b>';
      li.appendChild(a);
      items.push({ li: li, a: a, n: a.lastChild });
      return li;
    }

    var navList = $('.hero .nav__links');
    if (navList) navList.appendChild(make());
    var bar = $('#floatnav'), barList = bar && $('ul', bar);
    if (barList) {
      var li = make(), a = li.firstChild;
      barList.insertBefore(li, barList.lastElementChild);
      var tab = function () { if (bar.classList.contains('is-on')) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); };
      new MutationObserver(tab).observe(bar, { attributes: true, attributeFilter: ['class'] });
      tab();
    }

    function sync() {
      var n = count();
      items.forEach(function (o) {
        o.li.hidden = !(n > 0 || onShop);
        o.n.textContent = n;
        o.n.hidden = n === 0;
        o.a.setAttribute('aria-label', n ? 'Koszyk, liczba produktów: ' + n : 'Koszyk, pusty');
      });
    }
    window.addEventListener('ps:koszyk', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    sync();
  })();

  /* ---------- blog: tematy i wyszukiwarka ---------- */
  (function () {
    var bar = $('.blogbar');
    if (!bar) return;
    var posts = $$('[data-post]');
    var chips = $$('[data-cat-filter]', bar);
    var input = $('#blog-query');
    var status = $('.blog__status');
    var cat = '';

    function norm(s) {
      return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    }
    function plural(n) {
      if (n === 1) return 'wpis';
      var d = n % 10, h = n % 100;
      return (d >= 2 && d <= 4 && (h < 10 || h >= 20)) ? 'wpisy' : 'wpisów';
    }
    var texts = posts.map(function (p) {      // szukamy w tytule i zajawce, nie w nazwie tematu
      return norm($$('h2, h3, p', p).map(function (el) { return el.textContent; }).join(' '));
    });

    function apply() {
      var q = norm(input.value.trim()), n = 0;
      posts.forEach(function (p, i) {
        var ok = (!cat || p.getAttribute('data-cat') === cat) && (!q || texts[i].indexOf(q) !== -1);
        p.hidden = !ok;
        if (ok) n++;
      });
      if (!cat && !q) status.textContent = '';
      else status.textContent = n ? 'Znaleziono: ' + n + ' ' + plural(n) : 'Brak wpisów dla tych kryteriów. Zmień temat lub szukane słowo.';
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        cat = chip.getAttribute('data-cat-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        apply();
      });
    });
    input.addEventListener('input', apply);
    bar.hidden = false;      // bez skryptu pasek zostaje ukryty, a lista jest po prostu pełna
  })();
})();
