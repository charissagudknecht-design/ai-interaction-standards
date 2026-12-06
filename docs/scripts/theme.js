/* Dark mode test toggle (sun/moon), Dec 2026.
   The site's colors are mostly hard-coded, so instead of hand-writing a second theme this
   builds one: on switch, every color in the page's styles is remapped.
   - Neutrals (whites, grays, near-blacks) flip to a warm dark scale (matches charissa.design):
     page #1A1616, raised surfaces #231E1E, rules about #4A4343, text #FAFAFA, muted text #B3ACAC.
   - Pale tints (lavender, peach, mint washes) become rich dark tints of the same hue.
   - Brand colors used for text get a little lighter so they read on dark.
   - Solid brand fills (buttons, gradients, badges) stay as bright as in light mode.
   - Visual Language swatches and ramp steps keep their true colors.
   Images and videos are untouched. The choice is remembered across pages. */
(function () {
  var KEY = 'ai-theme';
  var root = document.documentElement;
  var styleEl = null;
  var inlineDone = new WeakSet();
  var observer = null;

  // ---------- color math ----------
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (s === 0) { var v = Math.round(l * 255); return [v, v, v]; }
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = t < 0 ? t + 1 : t > 1 ? t - 1 : t; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
  }
  // role: 'text' (color, fill on text), 'bg' (backgrounds, fills), 'line' (borders, outlines)
  function mapRGB(r, g, b, role) {
    var hsl = rgb2hsl(r, g, b), h = hsl[0], s = hsl[1], l = hsl[2];
    var neutral = s < 0.14 || (l > 0.96) || (l < 0.06);
    if (neutral) {
      // light -> dark, dark -> light, along a warm scale (hue 0, like the portfolio site)
      var nl;
      if (role === 'text') { if (l >= 0.6) return [r, g, b]; nl = clamp(0.97 - l * 0.7, 0.68, 0.97); } // dark text -> #FAFAFA, mid gray -> ~#B3ACAC; light text sits on a colored fill, so it stays
      else if (role === 'line') nl = clamp(0.25 + (1 - l) * 0.5, 0.25, 0.6);   // pale rules -> visible warm rules (~#4A4343)
      else nl = clamp(0.095 + (1 - l) * 0.8, 0.095, 0.9);                      // #FFF -> #1A1616, #F5F5F7 -> ~#231E1E
      return hsl2rgb(0, role === 'text' ? 0.04 : 0.07, nl);
    }
    if (role === 'text') {
      if (l < 0.62) return hsl2rgb(h, Math.max(s, Math.min(1, s * 1.1)), clamp(0.66 + (0.5 - l) * 0.2, 0.64, 0.78)); // Ruby #C0429F -> ~#DB6FBE, still saturated
      return [r, g, b];
    }
    if (l > 0.82) return hsl2rgb(h, clamp(s * 0.6, 0.3, 0.55), clamp(0.16 + (1 - l) * 0.5, 0.16, 0.3)); // pale washes -> rich dark tints, not muddy
    if (role === 'line' && l > 0.6) return hsl2rgb(h, Math.min(s, 0.4), 0.38);
    return [r, g, b];                                                                                   // solid brand colors stay
  }
  var NAMED = { white: [255, 255, 255], black: [0, 0, 0] };
  function hexToRgb(hx) {
    hx = hx.slice(1);
    if (hx.length === 3 || hx.length === 4) hx = hx.split('').map(function (c) { return c + c; }).join('');
    return [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16), hx.length === 8 ? parseInt(hx.slice(6, 8), 16) / 255 : 1];
  }
  function fmt(c, a) { return a === undefined || a >= 1 ? 'rgb(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')' : 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + a + ')'; }
  var COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\)|\b(?:white|black)\b/g;
  function mapValue(value, role, prop) {
    return value.replace(COLOR_RE, function (m) {
      var c, a;
      if (m[0] === '#') { c = hexToRgb(m); a = c[3]; }
      else if (m === 'white' || m === 'black') { if (prop === 'font-family') return m; c = NAMED[m]; a = 1; }
      else { var n = m.match(/[\d.]+/g).map(Number); c = n; a = n.length > 3 ? n[3] : 1; }
      // shadows: keep dark shadows dark
      if (prop === 'box-shadow' || prop === 'text-shadow' || prop === 'filter') {
        var sh = rgb2hsl(c[0], c[1], c[2]);
        if (sh[2] < 0.5) return fmt([0, 0, 0], Math.min(1, (a === undefined ? 1 : a) * 2.2));
        return fmt(mapRGB(c[0], c[1], c[2], 'bg'), a);
      }
      // faint rules (e.g. rgba(40,30,20,.08)) would vanish on dark: use their color as seen on white, made solid
      if (role === 'line' && a < 1) {
        var lh = rgb2hsl(c[0], c[1], c[2]);
        if (lh[1] < 0.14 || lh[2] < 0.06) { var e = Math.round(255 - a * (255 - (c[0] + c[1] + c[2]) / 3)); return fmt(mapRGB(e, e, e, 'line')); }
      }
      // translucent white overlays (frosted bars, glass) become translucent dark
      return fmt(mapRGB(c[0], c[1], c[2], role), a);
    });
  }
  function roleFor(prop) {
    if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' || prop === 'text-decoration-color' || prop === 'column-rule-color') return 'text';
    if (prop.indexOf('border') === 0 || prop.indexOf('outline') === 0) return 'line';
    if (prop === 'fill' || prop === 'stroke') return 'text'; // icon strokes and fills behave like text
    return 'bg';
  }
  var KEEP = '.pal-swatch__bar, .conf-ramp__step';            // true-color swatches stay as they are
  var KEEP_RE = /pal-swatch__bar|conf-ramp__step/;
  var COLOR_PROPS = /color|background|border|outline|shadow|fill|stroke|^--/;

  // ---------- rewrite style sheets into a scoped dark layer ----------
  function rewriteDecl(style) {
    var out = [];
    for (var i = 0; i < style.length; i++) {
      var p = style[i];
      if (!COLOR_PROPS.test(p)) continue;
      var v = style.getPropertyValue(p);
      if (!v) continue;
      // values with no color (transparent, none) are copied as they are, so the dark layer keeps the same cascade
      if (!COLOR_RE.test(v)) { COLOR_RE.lastIndex = 0; out.push(p + ': ' + v + (style.getPropertyPriority(p) ? ' !important' : '')); continue; }
      COLOR_RE.lastIndex = 0;
      var role = p.indexOf('--') === 0 ? (/text|ink|fg|foreground/i.test(p) ? 'text' : /border|line|stroke|divider/i.test(p) ? 'line' : 'bg') : roleFor(p);
      out.push(p + ': ' + mapValue(v, role, p) + (style.getPropertyPriority(p) ? ' !important' : ''));
    }
    // Shorthands that use var() (e.g. background: linear-gradient(#fff,#fff) padding-box, conic-gradient(var(--x)...))
    // leave their longhands empty, so read those straight from the rule text
    splitDecls(style.cssText).forEach(function (d) {
      var i = d.indexOf(':'); if (i < 0) return;
      var p = d.slice(0, i).trim(), v = d.slice(i + 1).trim(), imp = /!important\s*$/.test(v);
      if (imp) v = v.replace(/!important\s*$/, '').trim();
      if (!/var\(/.test(v) || !COLOR_PROPS.test(p) || p.indexOf('--') === 0) return;
      if (!COLOR_RE.test(v)) { COLOR_RE.lastIndex = 0; return; }
      COLOR_RE.lastIndex = 0;
      out.push(p + ': ' + mapValue(v, roleFor(p), p) + (imp ? ' !important' : ''));
    });
    return out.join('; ');
  }
  function splitDecls(t) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < t.length; i++) { var c = t[i]; if (c === '(') depth++; else if (c === ')') depth--; if (c === ';' && depth === 0) { out.push(cur); cur = ''; } else cur += c; }
    if (cur.trim()) out.push(cur);
    return out;
  }
  function scopeSel(sel) {
    return sel.split(',').map(function (s) {
      s = s.trim();
      if (/^(html|:root)\b/.test(s)) return s.replace(/^(html|:root)/, 'html[data-theme="dark"]');
      return 'html[data-theme="dark"] ' + s;
    }).join(', ');
  }
  function walk(rules, out) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 1) { if (KEEP_RE.test(r.selectorText)) continue; var d = rewriteDecl(r.style); if (d) out.push(scopeSel(r.selectorText) + ' { ' + d + ' }'); }
      else if (r.type === 4) { var inner = []; walk(r.cssRules, inner); if (inner.length) out.push('@media ' + r.media.mediaText + ' { ' + inner.join('\n') + ' }'); }
      else if (r.type === 12) { var inn = []; walk(r.cssRules, inn); if (inn.length) out.push('@supports ' + r.conditionText + ' { ' + inn.join('\n') + ' }'); }
      else if (r.type === 7) {
        // keyframes: rewrite each step's colors
        var steps = [];
        for (var k = 0; k < r.cssRules.length; k++) { var kd = rewriteDecl(r.cssRules[k].style); if (kd) steps.push(r.cssRules[k].keyText + ' { ' + kd + ' }'); }
        if (steps.length) out.push('@keyframes ' + r.name + ' { ' + steps.join(' ') + ' }');
      }
    }
  }
  function buildSheet() {
    var out = [
      'html[data-theme="dark"] { color-scheme: dark; }',
      'html[data-theme="dark"] body { background-color: rgb(26, 22, 22); }'
    ];
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sh = document.styleSheets[i];
      if (sh.ownerNode && sh.ownerNode.id === 'ai-dark-layer') continue;
      try { walk(sh.cssRules, out); } catch (e) { /* cross-origin sheet (fonts): skip */ }
    }
    // hand-tuned: header Glow when the assistant is open (disabled) sits in Deep Plum
    out.push('html[data-theme="dark"] .surf-viewport.copilot-open .surf-vp-topbar__glow::before { background: #5A2A7A !important; }');
    // hand-tuned: the stuck sub nav bar and its hairline
    out.push('html[data-theme="dark"] .ai-hub__jump-links.is-stuck { box-shadow: 0 0 0 100vmax #1A1616, 0 1px 0 100vmax #3A3333 !important; }');
    // hand-tuned: the top-of-page wash keeps the Ruby and Magenta glow instead of turning the peach into brown
    out.push('html[data-theme="dark"] .ai-hub-backdrop { background: linear-gradient(180deg, rgba(192, 66, 159, 0.14) 0%, rgba(150, 61, 189, 0.06) 45%, rgba(26, 22, 22, 0) 85%) !important; }');
    out.push('html[data-theme="dark"] .ai-hub-backdrop::before { background: radial-gradient(closest-side, rgba(192, 66, 159, 0.32), transparent) !important; }');
    out.push('html[data-theme="dark"] .ai-hub-backdrop::after { background: radial-gradient(closest-side, rgba(150, 61, 189, 0.28), transparent) !important; }');
    return out.join('\n');
  }

  // ---------- inline styles and SVG attributes ----------
  function darkInline(el) {
    if (inlineDone.has(el)) return;
    inlineDone.add(el);
    if (el.closest && el.closest(KEEP)) return;
    var st = el.getAttribute('style');
    if (st && COLOR_RE.test(st)) {
      COLOR_RE.lastIndex = 0;
      el.setAttribute('data-light-style', st);
      var d = rewriteDecl(el.style);
      if (d) d.split('; ').forEach(function (pair) { var i = pair.indexOf(':'); var p = pair.slice(0, i).trim(); var rest = pair.slice(i + 1).replace(' !important', '').trim(); el.style.setProperty(p, rest, /!important/.test(pair) ? 'important' : ''); });
    }
    COLOR_RE.lastIndex = 0;
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') {
      ['fill', 'stroke', 'stop-color'].forEach(function (a) {
        var v = el.getAttribute(a);
        if (v && COLOR_RE.test(v)) { COLOR_RE.lastIndex = 0; el.setAttribute('data-light-' + a, v); el.setAttribute(a, mapValue(v, a === 'stop-color' ? 'bg' : 'text', a)); }
        COLOR_RE.lastIndex = 0;
      });
    }
  }
  function lightInline(el) {
    if (el.hasAttribute('data-light-style')) { el.setAttribute('style', el.getAttribute('data-light-style')); el.removeAttribute('data-light-style'); }
    ['fill', 'stroke', 'stop-color'].forEach(function (a) { var k = 'data-light-' + a; if (el.hasAttribute(k)) { el.setAttribute(a, el.getAttribute(k)); el.removeAttribute(k); } });
  }
  function eachEl(fn, scope) { (scope || document).querySelectorAll('[style], svg *, svg').forEach(fn); }

  // ---------- switch ----------
  var busy = false;
  function apply(dark) {
    if (dark) {
      if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = 'ai-dark-layer'; styleEl.textContent = buildSheet(); document.head.appendChild(styleEl); }
      root.setAttribute('data-theme', 'dark');
      busy = true; inlineDone = new WeakSet(); eachEl(darkInline); busy = false;
      if (!observer && 'MutationObserver' in window) {
        observer = new MutationObserver(function (muts) {
          if (busy || root.getAttribute('data-theme') !== 'dark') return;
          busy = true;
          muts.forEach(function (m) {
            if (m.type === 'attributes') { var el = m.target; if (el.hasAttribute('data-light-style') && m.attributeName === 'style') { el.removeAttribute('data-light-style'); inlineDone.delete(el); } if (!inlineDone.has(el)) darkInline(el); }
            else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { darkInline(n); eachEl(darkInline, n); } });
          });
          busy = false;
        });
        observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'fill', 'stroke'] });
      }
    } else {
      root.removeAttribute('data-theme');
      busy = true; eachEl(lightInline); inlineDone = new WeakSet(); busy = false;
    }
    if (btn) { btn.setAttribute('aria-pressed', String(dark)); btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); btn.title = dark ? 'Light mode' : 'Dark mode'; }
  }

  // ---------- button (sun/moon, like charissa.design) ----------
  var btn = null;
  function makeButton() {
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ai-theme-toggle';
    btn.innerHTML = '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
    var css = document.createElement('style');
    css.textContent = '.ai-theme-toggle{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;margin-left:auto;border-radius:50%;border:0;background:transparent;color:inherit;cursor:pointer;flex:none;transition:background .2s}' +
      '.ai-theme-toggle:hover{background:rgba(127,127,127,.14)}.ai-theme-toggle:focus-visible{outline:2px solid #C0429F;outline-offset:2px}' +
      '.ai-theme-toggle svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
      '.ai-theme-toggle .sun{display:none}html[data-theme="dark"] .ai-theme-toggle .sun{display:block}html[data-theme="dark"] .ai-theme-toggle .moon{display:none}' +
      '.ai-theme-toggle.float{position:fixed;right:16px;bottom:16px;z-index:9999;background:#fff;box-shadow:0 6px 20px rgba(0,0,0,.18)}html[data-theme="dark"] .ai-theme-toggle.float{background:#231E1E}' +
      '.ai-theme-toggle.edge{position:absolute;right:20px;top:50%;transform:translateY(-50%);margin:0}' +
      '@media (max-width:1120px){.ai-hub__nav-inner{padding-right:64px !important}}';
    document.head.appendChild(css);
    var bar = document.querySelector('.ai-hub__nav');
    var host = bar ? null : document.querySelector('header nav, header, nav');
    if (bar) { if (getComputedStyle(bar).position === 'static') bar.style.position = 'relative'; btn.classList.add('edge'); bar.appendChild(btn); }
    else if (host) { host.appendChild(btn); if (getComputedStyle(host).display.indexOf('flex') < 0) btn.classList.add('float'); }
    else { btn.classList.add('float'); document.body.appendChild(btn); }
    btn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') !== 'dark';
      try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) {}
      apply(dark);
    });
  }

  function start() {
    makeButton();
    var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
    apply(saved === 'dark');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
