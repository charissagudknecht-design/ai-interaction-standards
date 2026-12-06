/* App shell helpers for the hub pages.
   Desktop: copies the page's sub nav (.ai-hub__jump-links) into the side nav, nested
   under the current page. The copies click the originals, so the page's own scroll-spy
   keeps working, and the active state is mirrored back. Phones keep the sub nav bar. */
(function () {
  function init() {
    var jump = document.querySelector('.ai-hub__jump-links');
    var current = document.querySelector('.ai-hub__nav-links a.active');
    if (!jump || !current) return;
    var sub = document.createElement('div');
    sub.className = 'ai-hub__subnav';
    sub.setAttribute('aria-label', 'On this page');
    Array.prototype.forEach.call(jump.querySelectorAll('a'), function (orig) {
      var a = document.createElement('a');
      a.href = orig.getAttribute('href');
      a.textContent = orig.textContent;
      a.addEventListener('click', function (e) { e.preventDefault(); orig.click(); });
      function sync() {
        var on = orig.classList.contains('active');
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      }
      new MutationObserver(sync).observe(orig, { attributes: true, attributeFilter: ['class'] });
      sync();
      sub.appendChild(a);
    });
    current.insertAdjacentElement('afterend', sub);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
