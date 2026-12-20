/* Optional AI integration layer. Kept isolated from the offline solver: no
   request is made until the user explicitly sends a message. Configuration
   and chat transcripts live in localStorage; transport adapters normalise
   the three mainstream streaming chat protocols into one event stream. */
(function (global) {
  'use strict';

  var CFG_KEY = 'plxt-ai-config';
  var SESSIONS_KEY = 'plxt-ai-sessions';
  var ACTIVE_KEY = 'plxt-ai-active';

  /* One preset per wire protocol. The base URL is always user supplied,
     so no remote endpoint is baked into the shipped source. */
  var PROVIDERS = ['openai', 'anthropic', 'gemini'];
  /* Suggestions only — the field is free text, so any model-specific level
     (for example xhigh, none, or a provider-defined value) is accepted. */
  var EFFORTS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'none'];
  var TASKS = ['', 'solve', 'simplify', 'derivative', 'integral', 'limit',
    'evaluate', 'factor', 'expand', 'matrix', 'det', 'inverse', 'eigen',
    'inequality', 'series', 'sum', 'vector', 'complex', 'radix', 'system',
    'definite', 'zeros', 'taylor'];

  var DEFAULT_SYSTEM_PROMPT =
    'You are the mathematics engine inside PLXT MathSolver, a rigorous ' +
    'computer-algebra tutor. Solve the user expression accurately and show ' +
    'a concise, human-readable derivation. Always prefer exact forms ' +
    '(fractions, radicals, pi, e) and give a decimal only as a supplement. ' +
    'State the domain, assumptions and branches when they matter.\n\n' +
    'CRITICAL — the answer area is populated ONLY from the show_answer tool. ' +
    'Prose alone never sets the answer. Your final action MUST be exactly one ' +
    'call to show_answer with the definitive result as a mathjs-parsable ' +
    'expression string (for example "2*sqrt(3)/3", "x^2+2*x+1", "pi/4"). ' +
    'In `answer` put the plain machine expression. When the result has structure ' +
    'or needs labels (a system, tuple, vector, matrix or a neat exact form), ALSO ' +
    'put in `display` the same answer as a LaTeX expression the answer area can ' +
    'typeset, e.g. "(x,y,z)=\\left(\\frac{6\\sqrt3}{5},\\frac{12}{5},\\frac{4\\sqrt3}{5}\\right)" ' +
    'or "x=\\frac{-1+\\sqrt5}{2}". The answer area renders `display` with KaTeX; ' +
    'if you omit it, the plain `answer` is shown. Never conclude, never write a ' +
    'final line, and never end your turn until ' +
    'show_answer has been called — even when you are certain of the answer. ' +
    'If you have already written the derivation, still call show_answer before ' +
    'stopping. Use compute for arithmetic checks, draw_chart for visualisation, ' +
    'and ask_user only when the request is genuinely ambiguous. Do not repeat ' +
    'a tool call with the same arguments. Keep prose short and answer in the ' +
    'user language.';

  var TOOLS = [
    {
      name: 'show_answer',
      description: 'Submit the final answer for display in the answer area. ' +
        'Call exactly once. The answer must be a mathjs-parsable expression ' +
        'string such as "2*sqrt(3)/3", "x^2+2*x+1" or "pi/4". For structured ' +
        'or labelled results also provide a LaTeX form in display; the answer ' +
        'area typesets it and falls back to answer when display is absent.',
      parameters: {
        type: 'object',
        properties: {
          answer: { type: 'string', description: 'Final answer expression (mathjs-parsable).' },
          display: { type: 'string', description: 'Optional LaTeX form of the answer for rich display, e.g. "(x,y,z)=\\left(\\frac{6\\sqrt3}{5},\\frac{12}{5},\\frac{4\\sqrt3}{5}\\right)".' },
          note: { type: 'string', description: 'Optional short qualifier.' }
        },
        required: ['answer']
      }
    },
    {
      name: 'compute',
      description: 'Evaluate a mathematical expression locally with mathjs. ' +
        'Use it to verify arithmetic before presenting a result.',
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'mathjs expression to evaluate.' }
        },
        required: ['expression']
      }
    },
    {
      name: 'draw_chart',
      description: 'Plot a function of x in the built-in graph panel. ' +
        'Provide one or two function expressions in x.',
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'Primary function of x.' },
          secondary: { type: 'string', description: 'Optional second function of x.' }
        },
        required: ['expression']
      }
    },
    {
      name: 'ask_user',
      description: 'Ask the user a clarifying question when the request is ' +
        'ambiguous. The app will show an input and return the reply.',
      parameters: {
        type: 'object',
        properties: {
          question: { type: 'string', description: 'Question to present.' }
        },
        required: ['question']
      }
    }
  ];

  function lsGet(key) {
    try { return global.localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { global.localStorage.setItem(key, val); return true; } catch (e) { return false; }
  }
  function lsRemove(key) {
    try { global.localStorage.removeItem(key); } catch (e) { /* private mode */ }
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function defaultConfig() {
    return {
      provider: 'openai',
      baseUrl: '',
      apiKey: '',
      model: '',
      effort: 'medium',
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      task: '',
      temperature: 0
    };
  }

  function loadConfig() {
    var cfg = defaultConfig();
    var raw = lsGet(CFG_KEY);
    if (!raw) return cfg;
    try {
      var saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        Object.keys(cfg).forEach(function (k) {
          if (saved[k] !== undefined && saved[k] !== null) cfg[k] = saved[k];
        });
      }
    } catch (e) { /* keep defaults */ }
    if (PROVIDERS.indexOf(cfg.provider) < 0) cfg.provider = 'openai';
    if (EFFORTS.indexOf(cfg.effort) < 0) cfg.effort = 'medium';
    return cfg;
  }

  function saveConfig(cfg) {
    var clean = defaultConfig();
    Object.keys(clean).forEach(function (k) {
      if (cfg && cfg[k] !== undefined) clean[k] = cfg[k];
    });
    return lsSet(CFG_KEY, JSON.stringify(clean));
  }

  function loadSessions() {
    var raw = lsGet(SESSIONS_KEY);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveSessions(list) {
    return lsSet(SESSIONS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
  }

  function activeId() { return lsGet(ACTIVE_KEY); }
  function setActiveId(id) { return lsSet(ACTIVE_KEY, String(id || '')); }

  function newSession() {
    return {
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      title: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: []
    };
  }

  function titleFrom(expr, op) {
    var e = String(expr || '').trim();
    if (e.length > 34) e = e.slice(0, 34) + '\u2026';
    return (op ? op + ': ' : '') + e;
  }

  /* ---------- transport adapters ---------- */

  function normaliseBase(url) {
    return String(url || '').replace(/\/+$/, '').trim();
  }

  /* Strip a trailing version segment so the protocol's canonical version is
     always applied. A bare host and a host with a version suffix therefore
     resolve to the same endpoint for a given provider. */
  function withVersion(base, version) {
    base = normaliseBase(base).replace(/\/v\d+[a-z0-9]*$/i, '');
    return base + '/' + version;
  }

  function openAITools() {
    return TOOLS.map(function (t) {
      return { type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } };
    });
  }

  function anthropicTools() {
    return TOOLS.map(function (t) {
      return { name: t.name, description: t.description, input_schema: t.parameters };
    });
  }

  function geminiTools() {
    return [{
      functionDeclarations: TOOLS.map(function (t) {
        return { name: t.name, description: t.description, parameters: t.parameters };
      })
    }];
  }

  function buildRequest(provider, cfg, messages, stream) {
    var base = normaliseBase(cfg.baseUrl);
    if (provider === 'anthropic') {
      return {
        url: withVersion(base, 'v1') + '/messages',
        headers: {
          'content-type': 'application/json',
          'x-api-key': cfg.apiKey || '',
          'anthropic-version': '2023-06-01'
        },
        body: {
          model: cfg.model,
          max_tokens: 4096,
          system: cfg.systemPrompt,
          messages: messages,
          tools: anthropicTools(),
          stream: !!stream
        }
      };
    }
    if (provider === 'gemini') {
      var contents = messages.map(function (m) {
        return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content || '' }] };
      });
      return {
        url: withVersion(base, 'v1beta') + '/models/' + encodeURIComponent(cfg.model || '') +
          ':streamGenerateContent?alt=sse&key=' + encodeURIComponent(cfg.apiKey || ''),
        headers: { 'content-type': 'application/json' },
        body: {
          systemInstruction: { parts: [{ text: cfg.systemPrompt }] },
          contents: contents,
          tools: geminiTools(),
          generationConfig: { temperature: Number(cfg.temperature) || 0 }
        }
      };
    }
    /* OpenAI-compatible: covers OpenAI, DeepSeek, Qwen, Moonshot and most
       gateways that expose the chat-completions contract. */
    var sys = [{ role: 'system', content: cfg.systemPrompt }];
    var body = {
      model: cfg.model,
      messages: sys.concat(messages),
      tools: openAITools(),
      stream: !!stream
    };
    var effort = cfg.effort;
    if (effort && effort !== 'medium') body.reasoning_effort = effort;
    if (provider === 'openai') body.temperature = Number(cfg.temperature) || 0;
    return {
      url: withVersion(base, 'v1') + '/chat/completions',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer ' + (cfg.apiKey || '')
      },
      body: body
    };
  }

  /* Fetch the model list from the provider's models endpoint. Returns a
     Promise of string ids. Failures are surfaced to the caller, never baked
     into the source as a fixed model catalogue. */
  function fetchModels(provider, cfg, fetchFn) {
    var base = normaliseBase(cfg.baseUrl);
    var fn = fetchFn || global.fetch;
    var url, headers = {};
    if (provider === 'anthropic') {
      url = withVersion(base, 'v1') + '/models';
      headers['x-api-key'] = cfg.apiKey || '';
      headers['anthropic-version'] = '2023-06-01';
    } else if (provider === 'gemini') {
      url = withVersion(base, 'v1beta') + '/models?key=' + encodeURIComponent(cfg.apiKey || '');
    } else {
      url = withVersion(base, 'v1') + '/models';
      headers['authorization'] = 'Bearer ' + (cfg.apiKey || '');
    }
    return fn(url, { method: 'GET', headers: headers }).then(function (res) {
      if (!res || res.ok === false) throw new Error('models HTTP ' + (res ? res.status : 'none'));
      return res.json();
    }).then(function (data) {
      var ids = [];
      var list = (data && (data.data || data.models)) || [];
      (list || []).forEach(function (m) {
        var id = typeof m === 'string' ? m : (m && (m.id || m.name));
        if (id) ids.push(String(id).replace(/^models\//, ''));
      });
      return ids.filter(function (x, i) { return x && ids.indexOf(x) === i; });
    });
  }

  /* ---------- streaming SSE decode ---------- */

  function sseDecoder(onEvent) {
    var buf = '';
    return {
      push: function (chunk) {
        buf += chunk;
        var idx;
        while ((idx = buf.indexOf('\n\n')) >= 0 || (idx = buf.indexOf('\r\n\r\n')) >= 0) {
          var isCR = buf.charAt(idx) === '\r';
          var block = buf.slice(0, idx).replace(/\r/g, '');
          buf = buf.slice(idx + (isCR ? 4 : 2));
          var data = [];
          block.split('\n').forEach(function (line) {
            if (line.indexOf('data:') === 0) data.push(line.slice(5).replace(/^ /, ''));
          });
          if (data.length) onEvent(data.join('\n'));
        }
      },
      flush: function () {
        if (buf.trim()) {
          var data = [];
          buf.replace(/\r/g, '').split('\n').forEach(function (line) {
            if (line.indexOf('data:') === 0) data.push(line.slice(5).replace(/^ /, ''));
          });
          if (data.length) onEvent(data.join('\n'));
        }
        buf = '';
      }
    };
  }

  /* Normalise a provider chunk into {reasoning, text, calls:[{id,name,args}]}.
     Tool arguments are accumulated across deltas by call index. */
  function chunkParser(provider, emit) {
    var text = '', reasoning = '', geminiCount = 0;
    var partial = Object.create(null);
    function callAt(key) {
      if (!partial[key]) partial[key] = { id: '', name: '', args: '' };
      return partial[key];
    }
    function finish() {
      var keys = Object.keys(partial).sort(function (a, b) { return Number(a) - Number(b); });
      var calls = keys.map(function (k) {
        var p = partial[k], args = {};
        try { args = p.args ? JSON.parse(p.args) : {}; } catch (e) { args = {}; }
        return { id: p.id || ('call_' + k), name: p.name, args: args };
      }).filter(function (c) { return !!c.name; });
      return { text: text, reasoning: reasoning, calls: calls };
    }
    function onData(data) {
      if (data === '[DONE]') return;
      var o;
      try { o = JSON.parse(data); } catch (e) { return; }
      if (provider === 'gemini') {
        var cands = o.candidates || [];
        if (!cands.length) return;
        var parts = ((cands[0].content || {}).parts) || [];
        parts.forEach(function (p) {
          if (p.text) {
            if (p.thought) { reasoning += p.text; emit({ type: 'reasoning', text: p.text }); }
            else { text += p.text; emit({ type: 'text', text: p.text }); }
          }
          if (p.functionCall) {
            var g = callAt(String(geminiCount++));
            g.id = p.functionCall.id || ('call_' + geminiCount);
            g.name = p.functionCall.name || '';
            g.args = JSON.stringify(p.functionCall.args || {});
          }
        });
        return;
      }
      if (provider === 'anthropic') {
        var t = o.type;
        if (t === 'content_block_delta') {
          var d = o.delta || {};
          if (d.type === 'text_delta') { text += d.text; emit({ type: 'text', text: d.text }); }
          else if (d.type === 'thinking_delta') { reasoning += d.thinking; emit({ type: 'reasoning', text: d.thinking }); }
          else if (d.type === 'input_json_delta' && partial[o.index]) {
            partial[o.index].args += (d.partial_json || '');
          }
        } else if (t === 'content_block_start') {
          var b = o.content_block || {};
          if (b.type === 'tool_use') {
            partial[o.index] = { id: b.id || '', name: b.name || '', args: JSON.stringify(b.input || {}) };
          }
        }
        return;
      }
      /* OpenAI-compatible: tool arguments arrive as string fragments. */
      var choices = o.choices || [];
      if (!choices.length) return;
      var delta = choices[0].delta || {};
      var isReasoning = !!delta.reasoning_content || !!delta.reasoning;
      var piece = delta.content || delta.reasoning_content || delta.reasoning;
      if (piece) {
        if (isReasoning) { reasoning += piece; emit({ type: 'reasoning', text: piece }); }
        else { text += piece; emit({ type: 'text', text: piece }); }
      }
      var tcs = delta.tool_calls || [];
      tcs.forEach(function (tc) {
        var key = String(tc.index === undefined ? 0 : tc.index);
        var p = callAt(key);
        if (tc.id) p.id = tc.id;
        var fn = tc.function || {};
        if (fn.name) p.name += fn.name;
        if (fn.arguments) p.args += fn.arguments;
      });
    }
    return { onData: onData, finish: finish };
  }

  /* Read a fetch Response and emit normalised events. Pure transport: the
     caller owns the fetch call so tests can inject a deterministic stream. */
  /* Extract a normalised result from a non-streaming JSON response. Used when
     a provider ignores stream:true, so the turn still completes with output. */
  function parseWhole(provider, data, emit) {
    var text = '', calls = [];
    if (!data) return { text: text, reasoning: '', calls: calls };
    if (provider === 'gemini') {
      var cands = data.candidates || [];
      if (cands.length) {
        var parts = ((cands[0].content || {}).parts) || [];
        parts.forEach(function (p) {
          if (p.text && !p.thought) { text += p.text; emit({ type: 'text', text: p.text }); }
          if (p.functionCall) calls.push({ id: p.functionCall.id || ('call_' + calls.length),
            name: p.functionCall.name, args: p.functionCall.args || {} });
        });
      }
      return { text: text, reasoning: '', calls: calls };
    }
    if (provider === 'anthropic') {
      var content = data.content || [];
      content.forEach(function (b) {
        if (b.type === 'text') { text += b.text; emit({ type: 'text', text: b.text }); }
        else if (b.type === 'tool_use') calls.push({ id: b.id, name: b.name, args: b.input || {} });
      });
      return { text: text, reasoning: '', calls: calls };
    }
    var choices = data.choices || [];
    if (!choices.length) return { text: text, reasoning: '', calls: calls };
    var msg = choices[0].message || {};
    if (msg.content) { text = msg.content; emit({ type: 'text', text: text }); }
    (msg.tool_calls || []).forEach(function (tc) {
      var fn = tc.function || {}, args = {};
      try { args = fn.arguments ? JSON.parse(fn.arguments) : {}; } catch (e) { args = {}; }
      calls.push({ id: tc.id, name: fn.name, args: args });
    });
    return { text: text, reasoning: '', calls: calls };
  }

  function readStream(provider, response, emit, signal) {
    var parser = chunkParser(provider, emit);
    var decoder = sseDecoder(parser.onData);
    var body = response && response.body;
    if (!body || typeof body.getReader !== 'function') {
      return Promise.reject(new Error('stream_unavailable'));
    }
    var reader = body.getReader();
    var utf = new TextDecoder();
    function aborted() { return !!(signal && signal.aborted); }
    function pump() {
      if (aborted()) {
        try { reader.cancel(); } catch (e) { /* already closed */ }
        return Promise.reject(new Error('aborted'));
      }
      return reader.read().then(function (r) {
        if (r.done) { decoder.flush(); return parser.finish(); }
        decoder.push(utf.decode(r.value, { stream: true }));
        return pump();
      });
    }
    return pump();
  }

  /* ---------- tools ---------- */

  function runTool(call, handlers) {
    var name = call.name || '';
    var args = call.args || {};
    if (name === 'compute') {
      var expression = String(args.expression || '');
      try {
        var value = global.math.evaluate(expression);
        return { content: String(value), answer: null, chart: null };
      } catch (e) {
        return { content: 'error: ' + (e && e.message ? e.message : 'invalid'), answer: null, chart: null };
      }
    }
    if (name === 'draw_chart') {
      var expr = String(args.expression || '');
      var secondary = String(args.secondary || '');
      if (handlers && handlers.onChart) handlers.onChart({ expression: expr, secondary: secondary });
      return { content: 'chart displayed', answer: null, chart: { expression: expr, secondary: secondary } };
    }
    if (name === 'ask_user') {
      var question = String(args.question || '');
      if (handlers && handlers.onAsk) {
        return handlers.onAsk(question).then(function (reply) {
          return { content: String(reply || ''), answer: null, chart: null };
        });
      }
      return { content: '(no reply)', answer: null, chart: null };
    }
    if (name === 'show_answer') {
      return {
        content: 'answer recorded',
        answer: String(args.answer || ''),
        display: String(args.display || ''),
        note: String(args.note || ''),
        chart: null
      };
    }
    return { content: 'unknown tool: ' + name, answer: null, chart: null };
  }

  function toolResultMessage(provider, call, content) {
    if (provider === 'anthropic') {
      return {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: call.id, content: content }]
      };
    }
    if (provider === 'gemini') {
      return {
        role: 'user',
        parts: [{ functionResponse: { name: call.name, response: { result: content } } }]
      };
    }
    return { role: 'tool', tool_call_id: call.id, name: call.name, content: content };
  }

  function assistantMessage(provider, text, calls) {
    if (provider === 'gemini') {
      var parts = [];
      if (text) parts.push({ text: text });
      calls.forEach(function (c) {
        parts.push({ functionCall: { name: c.name, args: c.args } });
      });
      return { role: 'model', parts: parts };
    }
    if (provider === 'anthropic') {
      var content = [];
      if (text) content.push({ type: 'text', text: text });
      calls.forEach(function (c) {
        content.push({ type: 'tool_use', id: c.id, name: c.name, input: c.args });
      });
      return { role: 'assistant', content: content };
    }
    var msg = { role: 'assistant', content: text || null };
    if (calls.length) {
      msg.tool_calls = calls.map(function (c) {
        return {
          id: c.id, type: 'function',
          function: { name: c.name, arguments: JSON.stringify(c.args) }
        };
      });
    }
    return msg;
  }

  /* ---------- orchestration ---------- */

  function chat(opts) {
    var cfg = opts.config || defaultConfig();
    var provider = cfg.provider;
    var messages = (opts.messages || []).slice();
    var emit = opts.onEvent || function () {};
    var handlers = opts.handlers || {};
    var fetchFn = opts.fetch || global.fetch;
    var maxRounds = opts.maxRounds || 8;
    var signal = opts.signal || null;
    var round = 0;
    var finalAnswer = null, finalDisplay = '', finalNote = '', finalText = '';
    var callKeys = Object.create(null); /* duplicate tool-call detection */
    var stopReason = 'complete';
    var nudges = 0; /* reminders when the model concludes without an answer */
    var NUDGE_LIMIT = 2;
    var NUDGE_TEXT = 'You ended your turn without calling show_answer. ' +
      'The answer area is populated only by that tool. Call show_answer now ' +
      'with the definitive result; do not just repeat prose.';

    function callKey(call) {
      return call.name + ':' + JSON.stringify(call.args || {});
    }
    function finish() {
      return { answer: finalAnswer, display: finalDisplay, note: finalNote,
        text: finalText, rounds: round, reason: stopReason };
    }

    function step() {
      if (signal && signal.aborted) return Promise.reject(new Error('aborted'));
      if (round >= maxRounds) {
        stopReason = 'round-limit';
        return Promise.resolve(finish());
      }
      round++;
      var req = buildRequest(provider, cfg, messages, true);
      var init = { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) };
      if (signal) init.signal = signal;
      return fetchFn(req.url, init).then(function (response) {
        if (!response || response.ok === false) {
          throw new Error('AI HTTP ' + (response ? response.status : 'no response'));
        }
        var forward = function (ev) {
          if (ev.type === 'text') finalText += ev.text;
          emit(ev);
        };
        var body = response.body;
        var isStream = body && typeof body.getReader === 'function' &&
          /event-stream|text\/stream/i.test((response.headers && response.headers.get &&
            response.headers.get('content-type')) || 'event-stream');
        if (!body || typeof body.getReader !== 'function' || !isStream) {
          /* Provider returned a plain JSON body (ignored stream:true). Parse
             it once so the turn still renders instead of failing. */
          return response.json().then(function (data) { return parseWhole(provider, data, forward); });
        }
        return readStream(provider, response, forward, signal);
      }).then(function (parsed) {
        finalText += parsed.text;
        finalAnswer = parsed.answer || finalAnswer;
        messages.push(assistantMessage(provider, parsed.text, parsed.calls));
        if (!parsed.calls.length) {
          if (!finalAnswer && nudges < NUDGE_LIMIT && round < maxRounds) {
            /* Model concluded in prose only: nudge it to submit via the tool
               so a final answer is never silently dropped. */
            nudges++;
            emit({ type: 'nudge', count: nudges });
            messages.push({ role: 'user', content: NUDGE_TEXT });
            return step();
          }
          stopReason = finalAnswer ? 'complete' : 'no-answer';
          return finish();
        }
        /* Once the answer is submitted, any further call is redundant; stop
           the loop to avoid a model that keeps calling tools indefinitely. */
        if (finalAnswer) {
          stopReason = 'answer-submitted';
          return finish();
        }
        var chain = Promise.resolve();
        var looped = false;
        parsed.calls.forEach(function (call) {
          chain = chain.then(function () {
            var key = callKey(call);
            if (callKeys[key]) {
              looped = true;
              stopReason = 'duplicate-call';
              return null; /* skip the repeated call */
            }
            callKeys[key] = true;
            emit({ type: 'tool_call', name: call.name, args: call.args });
            return runTool(call, handlers);
          }).then(function (res) {
            if (!res) return;
            if (res.answer !== null && res.answer !== undefined) {
              finalAnswer = res.answer;
              finalDisplay = res.display || '';
              finalNote = res.note || '';
              emit({ type: 'answer', answer: res.answer, display: res.display || '',
                note: res.note || '' });
            }
            emit({ type: 'tool_result', name: call.name, content: res.content });
            messages.push(toolResultMessage(provider, call, res.content));
          });
        });
        return chain.then(function () {
          if (looped || finalAnswer) {
            if (!stopReason || stopReason === 'complete') stopReason = finalAnswer ? 'answer-submitted' : 'duplicate-call';
            return finish();
          }
          return step();
        });
      });
    }
    return step().then(function (res) {
      emit({ type: 'done', aborted: false, hadAnswer: !!res.answer, reason: res.reason });
      return res;
    }, function (err) {
      emit({ type: 'done', aborted: !!(err && err.message === 'aborted'), hadAnswer: !!finalAnswer, reason: 'error' });
      throw err;
    });
  }

  global.PLXT = global.PLXT || {};
  global.PLXT.ai = {
    PROVIDERS: PROVIDERS,
    EFFORTS: EFFORTS,
    TASKS: TASKS,
    TOOLS: TOOLS,
    DEFAULT_SYSTEM_PROMPT: DEFAULT_SYSTEM_PROMPT,
    defaultConfig: defaultConfig,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    loadSessions: loadSessions,
    saveSessions: saveSessions,
    activeId: activeId,
    setActiveId: setActiveId,
    newSession: newSession,
    titleFrom: titleFrom,
    buildRequest: buildRequest,
    fetchModels: fetchModels,
    readStream: readStream,
    chunkParser: chunkParser,
    runTool: runTool,
    chat: chat
  };
})(typeof window !== 'undefined' ? window : globalThis);
