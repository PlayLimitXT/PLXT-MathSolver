/* Safe, dependency-free renderer for AI prose. It escapes every HTML
   fragment from the model, then applies a small Markdown subset and renders
   LaTeX with the locally bundled KaTeX. No network and no script execution. */
(function (global) {
  'use strict';

  var PH = '\u0001'; /* placeholder sentinel, never present in model text */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mathHTML(tex, display) {
    var katex = global.katex;
    if (!katex) return esc(tex);
    try {
      return katex.renderToString(tex, {
        displayMode: !!display, throwOnError: false, strict: 'ignore',
        trust: false, maxExpand: 100, maxSize: 100, output: 'html'
      });
    } catch (e) {
      return '<span class="rt-math-error">' + esc(tex) + '</span>';
    }
  }

  /* Render a Markdown + LaTeX string into a trusted HTML string. */
  function render(src) {
    var slots = [];
    var s = String(src == null ? '' : src);
    function stash(html) {
      slots.push(html);
      return PH + (slots.length - 1) + PH;
    }

    /* Fenced code first, so math inside code is never interpreted. */
    s = s.replace(/```[ \t]*([a-z0-9+#-]*)[ \t]*\n?([\s\S]*?)```/gi, function (all, lang, code) {
      return '\n\n' + stash('<pre class="rt-pre"><code>' + esc(code.replace(/\n$/, '')) + '</code></pre>') + '\n\n';
    });
    /* Display math: $$...$$ and \[...\] (LaTeX's own display delimiters). */
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, function (all, tex) {
      return '\n\n' + stash(mathHTML(tex, true)) + '\n\n';
    });
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, function (all, tex) {
      return '\n\n' + stash(mathHTML(tex, true)) + '\n\n';
    });
    /* Inline math: $...$ and \(...\). */
    s = s.replace(/\\\(([\s\S]+?)\\\)/g, function (all, tex) {
      return stash(mathHTML(tex, false));
    });
    s = s.replace(/\$([^$\n]+?)\$/g, function (all, tex) {
      return stash(mathHTML(tex, false));
    });
    /* Inline code. */
    s = s.replace(/`([^`\n]+)`/g, function (all, code) {
      return stash('<code class="rt-code">' + esc(code) + '</code>');
    });

    /* Everything from the model is now escaped before markdown runs. */
    s = esc(s);

    /* Block constructs, applied line by line. */
    var lines = s.split('\n');
    var out = [], inList = false;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^(#{1,4})\s+/.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        var lvl = RegExp.$1.length;
        out.push('<div class="rt-h rt-h' + lvl + '">' + line.replace(/^#{1,4}\s+/, '') + '</div>');
      } else if (/^\s*[-*]\s+/.test(line)) {
        if (!inList) { out.push('<ul class="rt-list">'); inList = true; }
        out.push('<li>' + line.replace(/^\s*[-*]\s+/, '') + '</li>');
      } else if (/^\s*\d+\.\s+/.test(line)) {
        if (!inList) { out.push('<ul class="rt-list">'); inList = true; }
        out.push('<li>' + line.replace(/^\s*\d+\.\s+/, '') + '</li>');
      } else if (/^&gt;\s?/.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<div class="rt-quote">' + line.replace(/^&gt;\s?/, '') + '</div>');
      } else if (line.trim() === '') {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<div class="rt-gap"></div>');
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<div class="rt-line">' + line + '</div>');
      }
    }
    if (inList) out.push('</ul>');
    s = out.join('');

    /* Inline emphasis on escaped text (placeholders carry no markdown chars). */
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');

    /* Restore stashed, pre-rendered HTML. */
    s = s.replace(new RegExp(PH + '(\\d+)' + PH, 'g'), function (all, n) {
      return slots[Number(n)] || '';
    });
    return s;
  }

  /* Typeset a single LaTeX expression (as opposed to a Markdown document).
     Used by the answer area for the model's human-readable `display` string.
     Surrounding math delimiters are stripped, every fallback is escaped, and
     KaTeX stays locked down (trust:false, expansion/size limits). */
  function math(tex, display) {
    var s = String(tex == null ? '' : tex).trim();
    var m = s.match(/^\$\$([\s\S]+)\$\$$/) || s.match(/^\\\[([\s\S]+)\\\]$/) ||
      s.match(/^\\\(([\s\S]+)\\\)$/) || s.match(/^\$([^\$]+)\$$/);
    if (m) s = m[1];
    return mathHTML(s, display !== false);
  }

  global.PLXT = global.PLXT || {};
  global.PLXT.richtext = { render: render, esc: esc, math: math };
})(typeof window !== 'undefined' ? window : globalThis);
