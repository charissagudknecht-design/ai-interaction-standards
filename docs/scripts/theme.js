/* Light and dark mode toggle (sun/moon).
   Colors live in styles/tokens.css: every page uses role tokens such as --color-text-primary,
   and dark mode swaps their values under :root[data-theme="dark"].
   This script only decides which theme is on:
   1. the visitor's saved choice (localStorage "ai-theme"), else
   2. their system setting (prefers-color-scheme).
   It loads in <head> so the theme is set before the page paints. */
(function () {
  var KEY = 'ai-theme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var btn = document.querySelector('.ai-theme-toggle');
    if (btn) {
      var dark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      btn.title = dark ? 'Light mode' : 'Dark mode';
    }
  }

  // Set the theme right away, before first paint
  apply(saved() || (media && media.matches ? 'dark' : 'light'));
  if (media && media.addEventListener) {
    media.addEventListener('change', function (e) { if (!saved()) apply(e.matches ? 'dark' : 'light'); });
  }

  function makeButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ai-theme-toggle';
    btn.innerHTML =
      '<svg class="ai-theme-toggle__sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg class="ai-theme-toggle__moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>' +
      // In the side nav the button reads "Dark mode" with an on/off switch; elsewhere these stay hidden
      '<span class="ai-theme-toggle__label" aria-hidden="true">Dark mode</span><span class="ai-theme-toggle__switch" aria-hidden="true"></span>';
    var bar = document.querySelector('.ai-hub__nav-inner');   // inside the content width, so it lines up with the page content
    if (bar) bar.appendChild(btn);
    else { btn.classList.add('ai-theme-toggle--float'); document.body.appendChild(btn); }
    btn.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) {}
      apply(next);
    });
    apply(current());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', makeButton); else makeButton();
})();
