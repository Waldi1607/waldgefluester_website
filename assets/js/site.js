(function () {
  'use strict';

  var WG_EN = (document.documentElement.lang || 'de').indexOf('en') === 0;

  var form = document.querySelector('[data-wg-contact]');
  if (!form) return;

  var fields = Array.prototype.slice.call(form.querySelectorAll('input, select, textarea'));
  var submit = form.querySelector('.wg-contact-submit');
  var submitLabel = submit ? submit.querySelector('span') : null;
  var status = form.querySelector('[data-wg-form-status]');

  function errorMessage(field) {
    if (field.validity.valueMissing) return WG_EN ? 'Please fill in this field.' : 'Bitte füllt dieses Feld aus.';
    if (field.validity.typeMismatch) return WG_EN ? 'Please enter a valid e-mail address.' : 'Bitte gebt eine gültige E-Mail-Adresse ein.';
    if (field.validity.patternMismatch) return WG_EN ? 'Please enter a four-digit year.' : 'Bitte gebt eine vierstellige Jahreszahl ein.';
    if (field.validity.tooShort) return WG_EN ? 'Please write at least 20 characters.' : 'Bitte schreibt uns mindestens 20 Zeichen.';
    if (field.validity.rangeUnderflow || field.validity.rangeOverflow) return WG_EN ? 'Please enter a realistic number of guests.' : 'Bitte gebt eine realistische Personenanzahl ein.';
    return WG_EN ? 'Please check this entry.' : 'Bitte prüft diese Angabe.';
  }

  function errorNode(field) {
    var describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/);
    for (var i = 0; i < describedBy.length; i += 1) {
      var node = document.getElementById(describedBy[i]);
      if (node && node.classList.contains('wg-field-error')) return node;
    }
    return null;
  }

  function showError(field) {
    var node = errorNode(field);
    var wrapper = field.closest('.wg-field') || field.closest('.wg-consent');
    if (wrapper) wrapper.classList.add('is-invalid');
    field.setAttribute('aria-invalid', 'true');
    if (node) node.textContent = errorMessage(field);
  }

  function clearError(field) {
    if (!field.validity.valid) return;
    var node = errorNode(field);
    var wrapper = field.closest('.wg-field') || field.closest('.wg-consent');
    if (wrapper) wrapper.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    if (node) node.textContent = '';
  }

  fields.forEach(function (field) {
    field.addEventListener('invalid', function () { showError(field); });
    field.addEventListener('input', function () { clearError(field); });
    field.addEventListener('change', function () { clearError(field); });
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();

    var data = new FormData(form);
    var value = function (name) { return String(data.get(name) || '').trim(); };
    var payload = {
      name: value('name'),
      email: value('email'),
      phone: value('phone'),
      event: value('event'),
      guests: Number(value('guests')),
      year: value('year'),
      referral: value('referral'),
      message: value('message'),
      privacyAccepted: data.get('privacy') === 'on',
      source: window.location.pathname
    };
    var endpoint = form.getAttribute('data-endpoint') || window.WG_CONTACT_ENDPOINT || '';

    if (submit) {
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
    }
    if (submitLabel) submitLabel.textContent = WG_EN ? 'Sending inquiry …' : 'Anfrage wird gesendet …';

    if (!endpoint) {
      // Kein Backend konfiguriert: Anfrage über das E-Mail-Programm des Nutzers
      // versenden (funktioniert ohne Server; kann später auf ein echtes
      // Endpoint/Formcarry umgestellt werden, indem data-endpoint gesetzt wird).
      var subject = WG_EN ? 'Event inquiry via the website' : 'Eventanfrage über die Website';
      var lines = WG_EN
        ? ['Name: ' + payload.name, 'E-mail: ' + payload.email, 'Phone: ' + payload.phone,
           'Type of event: ' + payload.event, 'Number of guests: ' + payload.guests,
           'Preferred year: ' + payload.year, 'How you found us: ' + payload.referral, '', 'Message:', payload.message]
        : ['Name: ' + payload.name, 'E-Mail: ' + payload.email, 'Telefonnummer: ' + payload.phone,
           'Was geplant ist: ' + payload.event, 'Personenanzahl: ' + payload.guests,
           'Wunschjahr: ' + payload.year, 'Aufmerksam geworden durch: ' + payload.referral, '', 'Nachricht:', payload.message];
      window.location.href = 'mailto:anfrage@waldgefluester-events.de?subject='
        + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
      if (window.wgTrack) {
        window.wgTrack('anfrage_abgeschickt', {
          eventform: payload.event, personenanzahl: payload.guests, wunschjahr: payload.year
        });
      }
      if (status) {
        status.className = 'wg-form-status is-success';
        status.textContent = WG_EN
          ? 'Your e-mail program opens with the pre-filled inquiry – just send it and we will get back to you.'
          : 'Euer E-Mail-Programm öffnet sich mit der vorausgefüllten Anfrage – einfach abschicken, wir melden uns bei euch.';
      }
      if (submit) {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
      }
      if (submitLabel) submitLabel.textContent = submit.getAttribute('data-default-label');
      return;
    }

    try {
      // Formcarry-Versand: lesbare deutsche/englische Feldnamen für die Anfrage-Mail;
      // das Feld "email" nutzt Formcarry als Antwortadresse, "_gotcha" ist der Honeypot
      // gegen Spam-Bots (bleibt bei echten Nutzern leer).
      // Kurzfassung fuer den Mail-Betreff bei Formcarry ({{kurzfassung}} in den Einstellungen):
      // Jahr · Anlass · Personenanzahl, in DE und EN gleich benannt.
      var kurzfassung = [payload.year, payload.event, payload.guests + (WG_EN ? ' guests' : ' Personen')].join(' · ');
      var mailBody = WG_EN ? {
        'Name': payload.name,
        'E-mail': payload.email,
        'Phone': payload.phone,
        'Occasion': payload.event,
        'Number of guests': payload.guests,
        'Preferred year': payload.year,
        'How you found us': payload.referral,
        'Message': payload.message,
        'Privacy accepted': payload.privacyAccepted ? 'yes' : 'no',
        'Page': payload.source,
        kurzfassung: kurzfassung,
        email: payload.email,
        _gotcha: ''
      } : {
        'Name': payload.name,
        'E-Mail': payload.email,
        'Telefon': payload.phone,
        'Anlass': payload.event,
        'Personenanzahl': payload.guests,
        'Wunschjahr': payload.year,
        'Aufmerksam geworden durch': payload.referral,
        'Nachricht': payload.message,
        'Datenschutz akzeptiert': payload.privacyAccepted ? 'ja' : 'nein',
        'Seite': payload.source,
        kurzfassung: kurzfassung,
        email: payload.email,
        _gotcha: ''
      };
      var response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(mailBody)
      });
      if (!response.ok) throw new Error('contact_request_failed');
      // Formcarry bestätigt gespeicherte Anfragen mit code 200 / status "success".
      var result = await response.json().catch(function () { return null; });
      if (!result || result.code !== 200) throw new Error('contact_request_rejected');

      if (window.wgTrack) {
        window.wgTrack('anfrage_abgeschickt', {
          eventform: payload.event,
          personenanzahl: payload.guests,
          wunschjahr: payload.year
        });
      }
      form.reset();
      if (status) {
        status.className = 'wg-form-status is-success';
        status.textContent = WG_EN ? 'Thank you! Your inquiry has arrived. We will get back to you personally.' : 'Vielen Dank! Eure Anfrage ist angekommen. Wir melden uns persönlich bei euch.';
      }
    } catch (error) {
      if (status) {
        status.className = 'wg-form-status is-error';
        status.textContent = WG_EN
          ? 'Your inquiry could not be sent right now. Please try again or give us a quick call.'
          : 'Die Anfrage konnte gerade nicht gesendet werden. Bitte versucht es erneut oder ruft uns kurz an.';
      }
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
      }
      if (submitLabel) submitLabel.textContent = submit.getAttribute('data-default-label');
    }
  });
})();

(function () {
  'use strict';

  var WG_EN = (document.documentElement.lang || 'de').indexOf('en') === 0;
  var body = document.body;
  var root = document.documentElement;
  var header = document.getElementById('header');
  var burger = document.querySelector('.av-burger-menu-main > a');
  var scrollTopLink = document.getElementById('scroll-top-link');
  var cookieNotice = document.querySelector('.avia-cookie-consent');
  var homeHeroBoundary = body.classList.contains('home')
    ? document.getElementById('sub_menu1')
    : null;
  var mobileQuery = window.matchMedia('(max-width: 1180px)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lastScrollY = Math.max(window.scrollY, 0);
  var ticking = false;

  if (!header && !scrollTopLink) return;

  function menuIsOpen() {
    return root.classList.contains('av-burger-overlay-active') ||
      root.classList.contains('av-burger-overlay-active-delayed') ||
      body.classList.contains('av-burger-overlay-active');
  }

  function showHeader() {
    if (body.classList.contains('wg-nav-hidden')) {
      body.classList.remove('wg-nav-hidden');
    }
  }

  function cookieNoticeIsOpen() {
    return cookieNotice && cookieNotice.getAttribute('aria-hidden') === 'false';
  }

  function syncMenuState() {
    var open = menuIsOpen();
    if (burger) {
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? (WG_EN ? 'Close menu' : 'Menü schließen') : (WG_EN ? 'Open menu' : 'Menü öffnen'));
    }
    if (open) showHeader();
  }

  function syncScrollTopLink(y) {
    if (!scrollTopLink) return;
    var visible = y > Math.max(520, window.innerHeight * 0.7) && !cookieNoticeIsOpen();
    scrollTopLink.classList.toggle('wg-scrolltop-visible', visible);
    scrollTopLink.setAttribute('aria-hidden', visible ? 'false' : 'true');
    scrollTopLink.tabIndex = visible ? 0 : -1;
  }

  function syncHomeHeroState() {
    if (!body.classList.contains('home') || !mobileQuery.matches) {
      body.classList.remove('wg-home-hero-passed');
      return;
    }

    var navHeight = header ? header.getBoundingClientRect().height : 72;
    var heroPassed = homeHeroBoundary
      ? homeHeroBoundary.getBoundingClientRect().top <= navHeight
      : window.scrollY >= window.innerHeight - navHeight;
    body.classList.toggle('wg-home-hero-passed', heroPassed);
  }

  function updateScrollState() {
    var y = Math.max(window.scrollY, 0);
    var delta = y - lastScrollY;

    if (mobileQuery.matches && header) {
      body.classList.toggle('wg-nav-scrolled', y > 24);

      if (menuIsOpen() || y <= 16 || delta < -3) {
        showHeader();
      } else if (delta > 3 && y > 96) {
        body.classList.add('wg-nav-hidden');
      }
    } else {
      body.classList.remove('wg-nav-hidden', 'wg-nav-scrolled');
    }

    syncHomeHeroState();
    syncScrollTopLink(y);
    lastScrollY = y;
    ticking = false;
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  if (burger) {
    burger.addEventListener('click', showHeader);
  }

  if (header) {
    header.addEventListener('focusin', showHeader);
  }

  if (scrollTopLink) {
    scrollTopLink.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
  }

  var menuObserver = new MutationObserver(syncMenuState);
  menuObserver.observe(root, { attributes: true, attributeFilter: ['class'] });

  if (cookieNotice) {
    var cookieObserver = new MutationObserver(function () {
      var noticeOpen = cookieNoticeIsOpen();
      if (body.classList.contains('wg-cookie-notice-open') !== noticeOpen) {
        body.classList.toggle('wg-cookie-notice-open', noticeOpen);
      }
      syncScrollTopLink(Math.max(window.scrollY, 0));
    });
    cookieObserver.observe(cookieNotice, { attributes: true, attributeFilter: ['aria-hidden', 'class'] });
    var noticeOpen = cookieNoticeIsOpen();
    if (body.classList.contains('wg-cookie-notice-open') !== noticeOpen) {
      body.classList.toggle('wg-cookie-notice-open', noticeOpen);
    }
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate);
  if (typeof mobileQuery.addEventListener === 'function') {
    mobileQuery.addEventListener('change', requestScrollUpdate);
  }

  syncMenuState();
  updateScrollState();
})();

/* Hintergrundbilder der Galerie-Kacheln erst laden, wenn sie in die Naehe des Viewports kommen
   (Markup liefert data-bg statt style, siehe Masonry-Galerien). */
(function () {
  'use strict';
  var tiles = document.querySelectorAll('[data-bg]');
  if (!tiles.length) return;
  function show(el) {
    el.style.backgroundImage = 'url(' + el.getAttribute('data-bg') + ')';
    el.removeAttribute('data-bg');
  }
  if (!('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(tiles, show);
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      show(entry.target);
      io.unobserve(entry.target);
    });
  }, { rootMargin: '600px 0px' });
  Array.prototype.forEach.call(tiles, function (el) { io.observe(el); });
})();

/* Smartphone/Tablet: Unternavigation (Sprungmarken) unter der festen Kopfzeile mitfuehren.
   Enfold macht sie auf schmalen Bildschirmen statisch; CSS position:sticky scheitert an
   overflow:hidden auf #wrap_all. */
(function () {
  'use strict';
  var sub = document.querySelector('.av-submenu-container.av-sticky-submenu');
  if (!sub) return;
  var placeholder = sub.nextElementSibling && sub.nextElementSibling.classList.contains('sticky_placeholder') ? sub.nextElementSibling : null;
  var narrow = window.matchMedia('(max-width: 989px)');
  var HEADER_HEIGHT = 72;
  var fixed = false;
  var main = document.getElementById('main');
  var defaultOffset = main ? main.getAttribute('data-scroll-offset') : null;
  function syncScrollOffset() {
    if (!main) return;
    // Enfold scrollt Sprungmarken um diesen Wert unter den oberen Rand; auf schmalen Bildschirmen
    // muessen feste Kopfzeile und Unternavigation dazu.
    main.setAttribute('data-scroll-offset', narrow.matches ? String(HEADER_HEIGHT + sub.offsetHeight + 12) : (defaultOffset || '88'));
  }
  function anchorTop() {
    var ref = (placeholder && placeholder.offsetHeight > 0) ? placeholder : sub;
    return ref.getBoundingClientRect().top;
  }
  function update() {
    if (!narrow.matches) {
      if (fixed) { sub.classList.remove('wg-sub-fixed'); fixed = false; }
      return;
    }
    var shouldFix = anchorTop() <= HEADER_HEIGHT;
    if (shouldFix !== fixed) {
      sub.classList.toggle('wg-sub-fixed', shouldFix);
      if (placeholder) placeholder.style.height = shouldFix ? sub.offsetHeight + 'px' : '';
      fixed = shouldFix;
    }
  }
  window.addEventListener('scroll', update, { passive: true });
  // Sprungmarken der Unternavigation selbst scrollen: Enfolds Rechnung passt nicht zur festen
  // Kopfzeile auf schmalen Bildschirmen (Ziel landete unter oder ueber der Leiste).
  document.addEventListener('click', function (event) {
    if (!narrow.matches) return;
    var link = event.target.closest ? event.target.closest('.av-submenu-container a[href*="#"]') : null;
    if (!link) return;
    var id = link.getAttribute('href').split('#')[1];
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    // Zielabschnitt auf dem Smartphone ausgeblendet (z.B. Galerie)? Dann zum naechsten sichtbaren Nachbarn.
    while (target && target.getBoundingClientRect().height === 0 && target.nextElementSibling) target = target.nextElementSibling;
    event.preventDefault();
    event.stopPropagation();
    var top = target.getBoundingClientRect().top + window.scrollY - (HEADER_HEIGHT + sub.offsetHeight + 12);
    window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
    if (window.history && history.replaceState) history.replaceState(null, '', '#' + id);
  }, true);
  window.addEventListener('resize', syncScrollOffset);
  syncScrollOffset();
  window.addEventListener('resize', update);
  update();
})();

/* Links auf #kontaktformular: punktgenau zum Formular scrollen und nachkorrigieren, falls sich
   darueber noch etwas verschiebt (z.B. wechselnde Reiter bei den Caterern auf dem Smartphone). */
(function () {
  'use strict';
  var target = document.getElementById('kontaktformular');
  if (!target) return;
  var narrow = window.matchMedia('(max-width: 989px)');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var sub = document.querySelector('.av-submenu-container.av-sticky-submenu');
  var timer = null;
  function goal() {
    var offset = (narrow.matches ? 72 : 88) + (sub ? sub.offsetHeight : 0);
    var max = document.documentElement.scrollHeight - window.innerHeight;
    return Math.round(Math.min(Math.max(target.getBoundingClientRect().top + window.scrollY - offset, 0), max));
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function go(instant) { window.scrollTo({ top: goal(), behavior: instant || reduced.matches ? 'instant' : 'smooth' }); }
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) {
    window.addEventListener(type, stop, { passive: true });
  });
  function start() {
    stop();
    go();
    var last = -1, ticks = 0, arrived = false;
    timer = setInterval(function () {
      var y = Math.round(window.scrollY);
      var off = Math.abs(goal() - y) > 4;
      if (!off) arrived = true;
      else if (arrived) go(true);
      else if (y === last) go();
      last = y;
      if (++ticks >= 100) stop();
    }, 200);
  }
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var link = event.target.closest ? event.target.closest('a[href="#kontaktformular"]') : null;
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    if (window.history && history.replaceState) history.replaceState(null, '', '#kontaktformular');
    start();
  }, true);
  /* Aufruf der Seite direkt mit #kontaktformular, z.B. ueber /freie-hochzeitstermine/ */
  if (window.location.hash === "#kontaktformular") {
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start);
  }
})();
