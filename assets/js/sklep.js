/* Patrycja Szałańska: sklep (koszyk, zamówienie, strona po płatności), bez zależności

   Koszyk trzymany jest w przeglądarce kupującego (localStorage, klucz "ps-koszyk": { idProduktu: ilość }).
   Katalog produktów i ceny: assets/js/produkty.js (ten sam plik czyta serwer i sam liczy kwotę do zapłaty).

   ZAPLECZE (PHP, katalogi api/ i zaplecze/)
   -----------------------------------------
   koszyk.html, formularz #checkout-form:
     data-endpoint="api/zamowienie.php"   POST JSON { items, buyer, invoice, note, consents, amount }
                                          -> { redirectUrl, orderId } albo { blad } z kodem 4xx/5xx
     data-stan="api/stan.php"             GET -> { tryb: "test" | "sandbox" | "online", mozna: true/false }
   dziekujemy.html, sekcja #thanks (adres z parametrami ?z=NUMER&k=KLUCZ, które dopisuje serwer):
     data-stan="api/stan.php"             GET ?z=&k= -> stan zamówienia, pozycje, linki do plików
     data-endpoint="api/zamowienie.php"   POST { ponow: { id, k } } -> ponowna płatność za to samo zamówienie

   Zamówienie staje się opłacone dopiero po powiadomieniu od operatora płatności (api/status.php).
   Sam powrót kupującego na dziekujemy.html niczego nie potwierdza, dlatego strona pyta serwer o stan.
   Pusty data-endpoint = tryb pokazowy bez serwera (nic nie jest wysyłane).
*/
(function () {
  'use strict';

  var KEY = 'ps-koszyk';
  var ORDER_KEY = 'ps-zamowienie';
  var MAX_QTY = 10;
  // adresy, na które wolno przekierować kupującego po odpowiedzi serwera (do potwierdzenia przy integracji)
  var PAY_HOSTS = ['secure.przelewy24.pl', 'sandbox.przelewy24.pl'];

  var PRODUKTY = window.SKLEP_PRODUKTY || [];
  var byId = {};
  PRODUKTY.forEach(function (p) { byId[p.id] = p; });

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TYPY = { pakiet: 'Pakiet umów', umowa: 'Umowa', usluga: 'Usługa' };

  /* ---------- koszyk: odczyt / zapis ---------- */
  var memory = null;   // gdy przeglądarka blokuje localStorage (np. tryb prywatny)
  function read() {
    var raw = {};
    try { raw = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { raw = memory || {}; }
    var cart = {};
    if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (id) {
        var p = byId[id], q = parseInt(raw[id], 10);
        if (!p || !(q >= 1)) return;                 // nieznany produkt albo zła ilość — pomijamy
        cart[id] = p.ilosc ? Math.min(q, MAX_QTY) : 1;
      });
    }
    return cart;
  }
  function write(cart) {
    memory = cart;
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* zostaje w pamięci strony */ }
    window.dispatchEvent(new CustomEvent('ps:koszyk'));
  }
  function lines(cart) {
    return PRODUKTY.filter(function (p) { return cart[p.id]; })
      .map(function (p) { return { p: p, qty: cart[p.id], sum: p.cena * cart[p.id] }; });
  }
  function total(cart) { return lines(cart).reduce(function (s, l) { return s + l.sum; }, 0); }
  function count(cart) { return lines(cart).reduce(function (s, l) { return s + l.qty; }, 0); }

  function zl(gr) {
    var s = (gr / 100).toFixed(2).split('.');
    return s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + s[1] + ' PLN';
  }
  function plural(n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, h = n % 100;
    return (d >= 2 && d <= 4 && (h < 10 || h >= 20)) ? few : many;
  }
  /* POST JSON do zaplecza. Błąd z serwera ma pole "komunikat" z treścią dla kupującego. */
  function postJson(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          if (!r.ok || !d) { var e = new Error('http'); e.komunikat = d && d.blad ? String(d.blad) : ''; throw e; }
          return d;
        });
      });
  }
  function payUrlOk(url) {
    try {
      var u = new URL(url, window.location.href);
      if (u.origin === window.location.origin) return true;
      return u.protocol === 'https:' && PAY_HOSTS.indexOf(u.hostname) !== -1;
    } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // porządek przy starcie: jeśli w pamięci przeglądarki zostały pozycje spoza katalogu, zapisz koszyk bez nich
  (function () {
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) { return; }
    if (stored === null || !PRODUKTY.length) return;
    var clean = JSON.stringify(read());
    if (clean !== stored) write(JSON.parse(clean));
  })();

  /* ---------- sklep.html: przyciski "Dodaj do koszyka" + pasek koszyka ---------- */
  (function () {
    var adds = $$('[data-add]');
    if (!adds.length) return;
    var bar = $('#cartbar'), barTxt = $('#cartbar-txt'), barLink = bar && $('a', bar);
    if (barTxt) barTxt.setAttribute('role', 'status');

    function sync() {
      var cart = read(), n = count(cart);
      adds.forEach(function (a) { a.classList.toggle('is-in', !!cart[a.getAttribute('data-add')]); });
      if (!bar) return;
      barTxt.textContent = 'W koszyku: ' + n;
      barTxt.appendChild(el('span', 'pickbar__long', ' ' + plural(n, 'produkt', 'produkty', 'produktów')));   // na telefonie ukryte
      barTxt.appendChild(document.createTextNode(' · ' + zl(total(cart))));
      bar.classList.toggle('is-on', n > 0);
      bar.setAttribute('aria-hidden', n > 0 ? 'false' : 'true');
      if (n > 0) barLink.removeAttribute('tabindex'); else barLink.setAttribute('tabindex', '-1');
    }

    adds.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        var id = a.getAttribute('data-add'), cart = read();
        if (!byId[id] || cart[id]) return;       // już w koszyku (albo brak w katalogu) — link prowadzi do koszyka
        e.preventDefault();
        cart[id] = 1;
        write(cart);
        sync();
      });
    });
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    sync();
  })();

  /* ---------- koszyk.html: lista produktów, podsumowanie, zamówienie ---------- */
  (function () {
    var root = $('#checkout');
    if (!root) return;
    var empty = $('#cart-empty'), list = $('#cart-items'), sumList = $('#sum-lines'), sumTotal = $('#sum-total');
    var form = $('#checkout-form'), status = $('#checkout-status'), submit = $('#checkout-submit');
    var digitalRow = $('#consent-digital-row');
    var invoiceBox = $('#invoice-fields');
    var endpoint = form.getAttribute('data-endpoint');
    var testNote = $('#test-note');
    if (testNote) testNote.hidden = !!endpoint;

    /* stan sklepu z serwera: tryb testowy albo płatności jeszcze niedostępne */
    var stanUrl = form.getAttribute('data-stan');
    if (endpoint && stanUrl && testNote && window.fetch) {
      fetch(stanUrl, { headers: { 'Accept': 'application/json' }, credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (st) {
          if (!st || st.tryb === 'online') return;
          testNote.textContent = '';
          testNote.appendChild(el('b', '', st.tryb === 'test' ? 'Tryb testowy. ' : 'Środowisko testowe operatora. '));
          testNote.appendChild(document.createTextNode(st.tryb === 'test' && !st.mozna
            ? 'Płatności online zostaną uruchomione wkrótce.' : 'Płatność jest próbna. Nic nie zostanie pobrane.'));
          testNote.hidden = false;
        })
        .catch(function () { /* brak serwera: komunikat pojawi się przy próbie zamówienia */ });
    }

    /* podpowiedź, gdy pozycja jest już w całości w innym pakiecie z koszyka */
    function overlap(line, cart) {
      var mine = line.p.typ === 'umowa' ? [line.p.id] : (line.p.zawiera || []);
      if (!mine.length) return '';
      var hit = PRODUKTY.filter(function (o) {
        if (o.typ !== 'pakiet' || !cart[o.id] || o.id === line.p.id) return false;
        var has = o.zawiera || [];
        if (line.p.typ === 'pakiet' && has.length <= mine.length) return false;
        return mine.every(function (id) { return has.indexOf(id) !== -1; });
      })[0];
      if (!hit) return '';
      return (line.p.typ === 'umowa' ? 'Ta umowa jest już w pakiecie: ' : 'Wszystkie umowy z tego pakietu są też w pakiecie: ') + hit.nazwa + '.';
    }

    function render() {
      var cart = read(), ls = lines(cart);
      var has = ls.length > 0;
      empty.hidden = has;
      root.hidden = !has;
      list.textContent = '';
      sumList.textContent = '';
      if (!has) return;

      ls.forEach(function (l) {
        var li = el('li', 'cart__item');

        var info = el('div', 'cart__info');
        info.appendChild(el('span', 'cart__type', TYPY[l.p.typ] || ''));
        info.appendChild(el('h3', '', l.p.nazwa));
        var hint = overlap(l, cart);
        if (hint) info.appendChild(el('p', 'cart__hint', hint));
        li.appendChild(info);

        var qty = el('div', 'cart__qty');
        if (l.p.ilosc) {
          var minus = el('button', 'qty__btn', '−'); minus.type = 'button';
          minus.setAttribute('aria-label', 'Zmniejsz liczbę: ' + l.p.nazwa);
          minus.disabled = l.qty <= 1;
          var num = el('span', 'qty__n', String(l.qty)); num.setAttribute('aria-live', 'polite');
          var plus = el('button', 'qty__btn', '+'); plus.type = 'button';
          plus.setAttribute('aria-label', 'Zwiększ liczbę: ' + l.p.nazwa);
          plus.disabled = l.qty >= MAX_QTY;
          minus.addEventListener('click', function () { change(l.p.id, -1); });
          plus.addEventListener('click', function () { change(l.p.id, 1); });
          qty.appendChild(minus); qty.appendChild(num); qty.appendChild(plus);
        } else {
          qty.appendChild(el('span', 'qty__one', '1 szt.'));
        }
        li.appendChild(qty);

        li.appendChild(el('p', 'cart__price', zl(l.sum)));

        var rm = el('button', 'cart__remove'); rm.type = 'button';
        rm.setAttribute('aria-label', 'Usuń z koszyka: ' + l.p.nazwa);
        rm.appendChild(el('span', '', 'Usuń'));
        rm.addEventListener('click', function () { remove(l.p.id); });
        li.appendChild(rm);

        list.appendChild(li);

        var s = el('li');
        s.appendChild(el('span', '', l.p.nazwa + (l.qty > 1 ? ' × ' + l.qty : '')));
        s.appendChild(el('b', '', zl(l.sum)));
        sumList.appendChild(s);
      });

      sumTotal.textContent = zl(total(cart));
      var digital = ls.some(function (l) { return l.p.typ !== 'usluga'; });
      digitalRow.hidden = !digital;
      if (!digital) form.elements.digital.checked = false;
    }

    function change(id, by) {
      var cart = read();
      if (!cart[id]) return;
      cart[id] = Math.max(1, Math.min(MAX_QTY, cart[id] + by));
      write(cart);
      render();
    }
    function remove(id) {
      var cart = read();
      delete cart[id];
      write(cart);
      render();
      (list.querySelector('.cart__remove') || $('#cart-empty a') || document.body).focus();
    }

    /* faktura na firmę */
    form.elements.invoice.addEventListener('change', function () {
      invoiceBox.hidden = !form.elements.invoice.checked;
    });

    /* walidacja */
    function nipOk(v) {
      var d = v.replace(/[\s-]/g, '');
      if (!/^\d{10}$/.test(d)) return false;
      var w = [6, 5, 7, 2, 3, 4, 5, 6, 7], s = 0;
      for (var i = 0; i < 9; i++) s += w[i] * +d[i];
      return s % 11 === +d[9];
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
      var f = form.elements, first = null;
      var checks = [
        [f.name, function (v) { return v.trim().length >= 3 ? '' : 'Podaj imię i nazwisko.'; }],
        [f.email, function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Podaj poprawny adres e-mail. Na niego wyślę dokumenty.'; }],
        [f.phone, function (v) { return (!v.trim() || v.replace(/\D/g, '').length >= 9) ? '' : 'Numer telefonu powinien mieć co najmniej 9 cyfr.'; }]
      ];
      if (f.invoice.checked) {
        checks.push(
          [f.company, function (v) { return v.trim().length >= 2 ? '' : 'Podaj nazwę firmy.'; }],
          [f.nip, function (v) { return nipOk(v) ? '' : 'Podaj poprawny NIP (10 cyfr).'; }],
          [f.street, function (v) { return v.trim().length >= 3 ? '' : 'Podaj ulicę i numer.'; }],
          [f.zip, function (v) { return /^\d{2}-\d{3}$/.test(v.trim()) ? '' : 'Kod pocztowy w formacie 00-000.'; }],
          [f.city, function (v) { return v.trim().length >= 2 ? '' : 'Podaj miejscowość.'; }]
        );
      }
      checks.forEach(function (c) {
        var msg = c[1](c[0].value);
        setError(c[0], msg);
        if (msg && !first) first = c[0];
      });
      var boxes = [[f.terms, 'Zaakceptuj regulamin i politykę prywatności, aby złożyć zamówienie.']];
      if (!digitalRow.hidden) boxes.push([f.digital, 'Ta zgoda jest potrzebna, abym mogła wysłać dokumenty od razu po płatności.']);
      boxes.forEach(function (b) {
        var msg = b[0].checked ? '' : b[1];
        setError(b[0], msg);
        if (msg && !first) first = b[0];
      });
      if (first) first.focus();
      return !first;
    }
    form.addEventListener('input', function (e) {
      if (e.target.closest && e.target.closest('.field.has-error')) setError(e.target, '');
    });

    function say(kind, text) {
      status.className = 'form__status' + (kind ? ' is-' + kind : '');
      status.textContent = text;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      say('', '');
      endpoint = form.getAttribute('data-endpoint');
      var cart = read(), ls = lines(cart);
      if (!ls.length) { render(); return; }
      if (!validate()) { say('err', 'Uzupełnij zaznaczone pola.'); return; }

      var f = form.elements;
      var order = {
        items: ls.map(function (l) { return { id: l.p.id, qty: l.qty }; }),
        buyer: { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim() },
        invoice: f.invoice.checked ? {
          company: f.company.value.trim(), nip: f.nip.value.replace(/[\s-]/g, ''),
          street: f.street.value.trim(), zip: f.zip.value.trim(), city: f.city.value.trim()
        } : null,
        note: f.note.value.trim(),
        consents: { terms: true, digital: !digitalRow.hidden },
        amount: total(cart),
        currency: 'PLN',
        returnUrl: new URL('dziekujemy.html', window.location.href).href
      };
      // to, co pokaże strona z podziękowaniem (zostaje tylko w tej karcie przeglądarki)
      var snapshot = {
        items: ls.map(function (l) { return { nazwa: l.p.nazwa, qty: l.qty, sum: l.sum }; }),
        total: order.amount, email: order.buyer.email, test: !endpoint
      };
      function keep() { try { sessionStorage.setItem(ORDER_KEY, JSON.stringify(snapshot)); } catch (err) { /* bez podsumowania */ } }

      if (!endpoint) {            // TRYB TESTOWY — nic nie jest wysyłane ani pobierane
        keep();
        window.location.href = 'dziekujemy.html';
        return;
      }

      submit.disabled = true;
      say('', 'Przekierowuję do płatności…');
      postJson(endpoint, order)
        .then(function (data) {
          if (!payUrlOk(data.redirectUrl)) throw new Error('url');
          if (data.orderId) snapshot.orderId = String(data.orderId);
          keep();
          window.location.href = data.redirectUrl;
        })
        .catch(function (err) {
          submit.disabled = false;
          say('err', (err && err.komunikat) || 'Nie udało się rozpocząć płatności. Spróbuj ponownie albo napisz na kontakt@prawnikszalanska.pl.');
        });
    });

    window.addEventListener('storage', render);
    window.addEventListener('pageshow', function () { submit.disabled = false; render(); });
    render();
  })();

  /* ---------- dziekujemy.html: stan zamówienia po powrocie z płatności ---------- */
  (function () {
    var root = $('#thanks');
    if (!root) return;
    var box = $('#thanks-summary'), ul = $('#thanks-lines'), test = $('#thanks-test');

    function summary(items, sum, email, orderId) {
      var mail = $('#thanks-email'); if (mail && email) { mail.textContent = email; mail.parentNode.hidden = false; }
      var no = $('#thanks-order'); if (no && orderId) { no.textContent = orderId; no.parentNode.hidden = false; }
      ul.textContent = '';
      (items || []).forEach(function (i) {
        var li = el('li');
        li.appendChild(el('span', '', String(i.nazwa) + (i.qty > 1 ? ' × ' + i.qty : '')));
        li.appendChild(el('b', '', zl(+i.sum || 0)));
        ul.appendChild(li);
      });
      $('#thanks-total').textContent = zl(+sum || 0);
      box.hidden = !(items && items.length);
    }

    var qs = new URLSearchParams(window.location.search);
    var zid = qs.get('z'), zk = qs.get('k');
    var stanUrl = root.getAttribute('data-stan'), endpoint = root.getAttribute('data-endpoint');

    /* A. zamówienie złożone przez serwer: pytamy o jego stan, aż operator potwierdzi wpłatę */
    if (zid && zk && stanUrl && window.fetch) {
      var title = $('#thanks-title'), lead = $('#thanks-lead'), files = $('#thanks-files');
      var retryRow = $('#thanks-retry-row'), retry = $('#thanks-retry'), status = $('#thanks-status');
      var tries = 0, MAX = 20;

      function show(head, text, waiting) {
        title.textContent = head;
        if (waiting) title.appendChild(el('span', 'thanks__wait'));
        lead.textContent = text;
      }
      function paid(d) {
        write({});                                           // zamówienie opłacone: koszyk pusty
        try { sessionStorage.removeItem(ORDER_KEY); } catch (e) { /* nic */ }
        retryRow.hidden = true;
        files.textContent = '';
        (d.pliki || []).forEach(function (p) {
          var li = el('li'), a = el('a', '', String(p.nazwa));
          if (payUrlOk(p.url)) { a.href = p.url; li.appendChild(a); files.appendChild(li); }
        });
        files.hidden = !files.children.length;
        show('Płatność potwierdzona', files.children.length
          ? 'Dokumenty możesz pobrać poniżej. Linki wysłałam też na Twój adres e-mail.'
          : 'Zamówione dokumenty wyślę mailowo, maksymalnie w ciągu 2 dni roboczych.', false);
      }
      function ask() {
        fetch(stanUrl + '?z=' + encodeURIComponent(zid) + '&k=' + encodeURIComponent(zk), { headers: { 'Accept': 'application/json' }, credentials: 'same-origin', cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
          .then(function (d) {
            summary(d.items, d.total, d.email, d.id);
            if (test) {
              test.hidden = !d.test;
              if (d.test) { test.textContent = ''; test.appendChild(el('b', '', 'Tryb testowy. ')); test.appendChild(document.createTextNode('To zamówienie próbne. Żadna płatność nie została pobrana.')); }
            }
            if (d.oplacone) { paid(d); return; }
            if (d.status === 'anulowane') {
              retryRow.hidden = true;
              show('Zamówienie zostało anulowane', 'Jeżeli to pomyłka, napisz do mnie albo złóż zamówienie ponownie.', false);
              return;
            }
            tries++;
            retryRow.hidden = !(d.ponow && tries >= 3);        // po kilku sekundach: możliwość ponownej płatności
            if (tries < MAX) {
              show('Czekam na potwierdzenie płatności', 'To zwykle trwa kilka sekund. Nie zamykaj tej strony.', true);
              window.setTimeout(ask, 3000);
            } else {
              show('Płatność nie została jeszcze potwierdzona', 'Jeżeli płatność została wykonana, potwierdzenie przyjdzie mailem, gdy tylko operator przekaże wpłatę. Jeżeli została przerwana, możesz zapłacić ponownie.', false);
            }
          })
          .catch(function () {
            show('Nie udało się sprawdzić stanu zamówienia', 'Odśwież stronę za chwilę. Jeżeli płatność została wykonana, potwierdzenie przyjdzie mailem.', false);
          });
      }
      if (retry) retry.addEventListener('click', function () {
        retry.disabled = true;
        status.className = 'form__status';
        status.textContent = 'Przekierowuję do płatności…';
        postJson(endpoint, { ponow: { id: zid, k: zk } })
          .then(function (data) {
            if (!payUrlOk(data.redirectUrl)) throw new Error('url');
            window.location.href = data.redirectUrl;
          })
          .catch(function (err) {
            retry.disabled = false;
            status.className = 'form__status is-err';
            status.textContent = (err && err.komunikat) || 'Nie udało się rozpocząć płatności. Spróbuj ponownie za chwilę.';
          });
      });
      window.addEventListener('pageshow', function () { if (retry) retry.disabled = false; });
      show('Sprawdzam płatność', 'Jeszcze chwila.', true);
      ask();
      return;
    }

    /* B. tryb pokazowy bez serwera: podsumowanie z pamięci tej karty przeglądarki */
    var snap = null;
    try { snap = JSON.parse(sessionStorage.getItem(ORDER_KEY) || 'null'); } catch (e) { snap = null; }
    if (!snap || !snap.items || !snap.items.length || !snap.test) return;       // wejście bez zamówienia: zostaje tekst ogólny
    write({});
    if (test) test.hidden = false;
    summary(snap.items, snap.total, snap.email, snap.orderId);
  })();
})();
