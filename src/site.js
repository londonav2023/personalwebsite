(function () {
  var root = document.documentElement;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  // ----- Theme: OS preference until the visitor chooses, then the saved choice -----
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var toggle = document.querySelector('.theme-toggle');
  function effective() { return root.getAttribute('data-theme') || (mq && mq.matches ? 'dark' : 'light'); }
  function sync() { if (toggle) toggle.setAttribute('aria-pressed', String(effective() === 'dark')); }
  if (toggle) toggle.addEventListener('click', function () {
    var next = effective() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store.set('theme', next);
    sync();
  });
  if (mq) (mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync));
  sync();

  // ----- Sticky header height -> scroll offset for in-page links -----
  var header = document.querySelector('.site-header');
  function measure() { if (header) root.style.setProperty('--header-h', header.offsetHeight + 'px'); }
  measure();
  window.addEventListener('resize', measure);

  // ----- Current section: drives nav highlight and the language-switch target -----
  var ids = ['top', 'skills', 'examples', 'experience', 'contact'];
  var sections = ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var navLinks = document.querySelectorAll('.site-nav a');
  function current() {
    var line = (header ? header.offsetHeight : 0) + window.innerHeight * 0.25, cur = sections[0];
    sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) cur = s; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) cur = sections[sections.length - 1];
    return cur;
  }
  function highlight() {
    var id = current().id;
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; highlight(); }); }
  }, { passive: true });
  highlight();

  // ----- Language switch: save explicit choice, land on the same section -----
  var langLink = document.querySelector('.lang-switch');
  if (langLink) {
    var base = langLink.getAttribute('href').split('#')[0];
    var update = function () {
      var id = current().id;
      langLink.setAttribute('href', id === 'top' ? base : base + '#' + id);
    };
    langLink.addEventListener('click', function () { update(); store.set('lang', langLink.getAttribute('data-lang')); });
    langLink.addEventListener('focus', update);
    langLink.addEventListener('pointerenter', update);
  }

  // ----- Jump to a case study: move focus there too, for keyboard users -----
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#case-"]');
    if (!a) return;
    var t = document.getElementById(a.getAttribute('href').slice(1));
    if (t) setTimeout(function () { t.focus({ preventScroll: true }); }, 0);
  });
})();
