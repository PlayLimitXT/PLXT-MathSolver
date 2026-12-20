/* End-to-end verification of the optional AI workspace. All network calls
   are replaced with deterministic SSE streams; no external request is made. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..');
const URL = process.env.PLXT_URL || pathToFileURL(path.join(ROOT, 'index.html')).href;
const CHROME = process.env.PLXT_CHROME ||
  (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [], external = [];
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  p.on('pageerror', e => errors.push('PAGE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file://')) external.push(r.url()); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => !!window.__PLXT_TEST__);

  const r = await p.evaluate(async () => {
    const T = window.__PLXT_TEST__;
    const AI = window.PLXT.ai;
    const out = { checks: [], errors: [] };

    function sse(lines) {
      const body = lines.map(l => 'data: ' + JSON.stringify(l) + '\n\n').join('') + 'data: [DONE]\n\n';
      return { ok: true, status: 200, body: { getReader() {
        let sent = false;
        return { read() {
          if (!sent) { sent = true; return Promise.resolve({ done: false, value: new TextEncoder().encode(body) }); }
          return Promise.resolve({ done: true });
        } };
      } } };
    }
    function ck(name, cond) { out.checks.push({ name, ok: !!cond }); }
    function waitIdle() {
      let n = 0;
      return new Promise(res => {
        const t = setInterval(() => {
          if (!T.ai.state().busy || ++n > 120) { clearInterval(t); res(); }
        }, 20);
      });
    }
    const chat = document.getElementById('aiChat');

    /* 1. Mode toggle, fixed brand, keypad availability. */
    const brand = document.getElementById('brandLogo').getAttribute('src');
    T.aiMode(true);
    ck('mode shows AI zone', !document.getElementById('aiZone').hidden);
    ck('mode hides keypad solver actions', document.getElementById('actions').hidden);
    ck('brand unchanged in AI mode', document.getElementById('brandLogo').getAttribute('src') === brand);
    ck('brand name present', !!document.querySelector('.brand-name'));
    T.aiMode(false);
    ck('mode returns to solver', document.getElementById('aiZone').hidden && !document.getElementById('actions').hidden);
    ck('advanced visible before AI mode', document.getElementById('advanced').hidden === false);
    T.aiMode(true);
    ck('advanced hidden in AI mode', document.getElementById('advanced').hidden === true);
    T.aiMode(false);
    ck('advanced restored after leaving AI', document.getElementById('advanced').hidden === false);

    /* 2. Config persistence. */
    const cfg = { provider: 'openai', baseUrl: 'http://local.test/v1', apiKey: 'sk-test',
      model: 'test-model', effort: 'high', systemPrompt: 'SYS-PROMPT', task: 'simplify', temperature: 0 };
    T.ai.saveConfig(cfg);
    const loaded = T.ai.loadConfig();
    ck('config provider persisted', loaded.provider === 'openai');
    ck('config apiKey persisted', loaded.apiKey === 'sk-test');
    ck('config prompt persisted', loaded.systemPrompt === 'SYS-PROMPT');
    ck('config effort persisted', loaded.effort === 'high');

    /* 3. Request shapes for all three protocols. */
    const msgs = [{ role: 'user', content: 'x^2' }];
    const oreq = AI.buildRequest('openai', cfg, msgs, true);
    ck('openai url', oreq.url === 'http://local.test/v1/chat/completions');
    ck('openai auth header', oreq.headers.authorization === 'Bearer sk-test');
    ck('openai tools include show_answer', oreq.body.tools.some(t => t.function.name === 'show_answer'));
    ck('openai effort', oreq.body.reasoning_effort === 'high');
    ck('openai stream', oreq.body.stream === true);
    const areq = AI.buildRequest('anthropic', Object.assign({}, cfg, { provider: 'anthropic' }), msgs, true);
    ck('anthropic url', areq.url === 'http://local.test/v1/messages');
    ck('anthropic api key header', areq.headers['x-api-key'] === 'sk-test');
    ck('anthropic tools use input_schema', areq.body.tools.every(t => !!t.input_schema));
    ck('anthropic stream', areq.body.stream === true);
    const greq = AI.buildRequest('gemini', Object.assign({}, cfg, { provider: 'gemini' }), msgs, true);
    ck('gemini url', greq.url.indexOf('/v1beta/models/test-model:streamGenerateContent') > 0);
    ck('gemini sse', /alt=sse/.test(greq.url));
    ck('gemini tools declarations', greq.body.tools[0].functionDeclarations.length === 4);

    /* 4. SSE parsing (split tool args, reasoning, gemini thought). */
    const ev = [];
    const parser = AI.chunkParser('openai', x => ev.push(x));
    parser.onData(JSON.stringify({ choices: [{ delta: { reasoning_content: 'r1' } }] }));
    parser.onData(JSON.stringify({ choices: [{ delta: { content: 'a1' } }] }));
    parser.onData(JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1',
      function: { name: 'show_', arguments: '{"ans' } }] } }] }));
    parser.onData(JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0,
      function: { name: 'answer', arguments: 'wer":"9"}' } }] } }] }));
    const parsed = parser.finish();
    ck('openai reasoning parsed', parsed.reasoning === 'r1');
    ck('openai text parsed', parsed.text === 'a1');
    ck('openai tool name merged', parsed.calls[0].name === 'show_answer');
    ck('openai tool args merged', parsed.calls[0].args.answer === '9');
    const gp = AI.chunkParser('gemini', () => {});
    gp.onData(JSON.stringify({ candidates: [{ content: { parts: [
      { text: 'thought!', thought: true }, { text: 'visible' },
      { functionCall: { name: 'compute', args: { expression: '1+1' } } }
    ] } }] }));
    const gparsed = gp.finish();
    ck('gemini thought parsed', gparsed.reasoning === 'thought!');
    ck('gemini functionCall parsed', gparsed.calls[0].name === 'compute');

    /* 5. Local tools. */
    ck('compute tool evaluates', AI.runTool({ name: 'compute', args: { expression: '2+3*4' } }, {}).content === '14');
    ck('compute tool reports error', /^error:/.test(AI.runTool({ name: 'compute', args: { expression: 'sqrt(-1)+' } }, {}).content));
    ck('show_answer tool captures answer', AI.runTool({ name: 'show_answer', args: { answer: 'pi/2' } }, {}).answer === 'pi/2');
    ck('show_answer tool captures display',
      AI.runTool({ name: 'show_answer', args: { answer: 'pi/2', display: '\\frac{\\pi}{2}' } }, {}).display === '\\frac{\\pi}{2}');
    const saTool = AI.TOOLS.filter(t => t.name === 'show_answer')[0];
    ck('show_answer schema has display field', !!saTool.parameters.properties.display);

    /* Chat structure: each assistant turn owns ordered trace + output. */
    T.aiMode(true);
    T.ai.saveConfig(cfg);
    let call = 0;
    T.ai.setFetch(async () => {
      call++;
      if (call === 1) return sse([
        { choices: [{ delta: { reasoning_content: 'verify ' } }] },
        { choices: [{ delta: { content: 'Compute first. ' } }] },
        { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function',
          function: { name: 'compute', arguments: '{"expression":"6*7"}' } }] } }] }
      ]);
      if (call === 2) return sse([
        { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c2', type: 'function',
          function: { name: 'show_answer', arguments: '{"answer":"42"}' } }] } }] },
        { choices: [{ delta: { content: 'Verified.' } }] }
      ]);
      return sse([{ choices: [{ delta: { content: 'Done.' } }] }]);
    });
    T.ai.askWithMessages([{ role: 'user', content: '6*7' }]);
    await waitIdle();
    ck('tool loop stops after answer', call === 2);
    ck('answer card visible after AI', !document.getElementById('answerCard').hidden);
    ck('show_answer rendered in answer area',
      document.getElementById('answerMath').innerText.replace(/\s+/g, '') === '42');
    const turns = chat.querySelectorAll('.ai-msg.bot');
    ck('assistant turn exists', turns.length >= 1);
    const last = turns[turns.length - 1];
    ck('turn has nested trace in order',
      !!last.querySelector('.ai-turn-trace') && last.querySelectorAll('.ai-trace-item').length >= 3);
    ck('trace order thinking->call->result',
      (() => { const ks = [...last.querySelectorAll('.ai-trace-k')].map(x => x.textContent);
        return ks.some(k => /思考|Thinking/.test(k)) && ks.some(k => /计算|compute/i.test(k)) &&
               ks.some(k => /结果|result/i.test(k)); })());
    ck('turn text is rich', /katex|Compute first/.test(last.querySelector('.ai-bubble-text').textContent));
    ck('no global trace panel', !document.getElementById('aiTrace'));
    ck('no global derivation panel', !document.getElementById('aiDerivation'));

    /* Second turn must not overwrite the first turn's trace. */
    T.ai.setFetch(async () => sse([{ choices: [{ delta: { content: 'Second answer.' } }] }]));
    T.ai.askWithMessages([{ role: 'user', content: 'next' }]);
    await waitIdle();
    ck('two turns coexist', chat.querySelectorAll('.ai-msg.bot').length === 2);
    ck('first turn trace preserved', chat.querySelectorAll('.ai-msg.bot')[0].querySelectorAll('.ai-trace-item').length >= 3);

    /* Session management. */
    T.ai.newSession();
    ck('new session clears chat', /尚未|No conversation/.test(chat.textContent));
    ck('sessions persisted', Array.isArray(AI.loadSessions()) && AI.loadSessions().length >= 1);
    T.ai.deleteSession();
    ck('delete keeps one session', AI.loadSessions().length >= 1);

    /* Rich text safety. */
    const rich = window.PLXT.richtext.render('**bold** $x^2$ $$\\frac{1}{2}$$ <script>');
    ck('richtext bold', /<strong>/.test(rich));
    ck('richtext inline/display math', /katex/.test(rich) && /katex-display/.test(rich));
    ck('richtext escapes script', !/<script>/.test(rich));

    /* No-answer handling: done clears progress, note shown, no stray canvas. */
    T.ai.saveConfig({ provider:'openai', baseUrl:'http://x/v1', apiKey:'k', model:'m',
      effort:'medium', systemPrompt:'s', task:'', temperature:0 });
    T.ai.setFetch(async () => sse([
      { choices: [{ delta: { reasoning_content: 'a ' } }] },
      { choices: [{ delta: { reasoning_content: 'b ' } }] },
      { choices: [{ delta: { content: '**R** $x^2=4$' } }] }
    ]));
    T.ai.askWithMessages([{ role:'user', content:'x^2=4' }]);
    await waitIdle();
    ck('reasoning tokens one block',
      (() => { const bs = chat.querySelectorAll('.ai-msg.bot'); const lastB = bs[bs.length-1];
        return lastB.querySelectorAll('.ai-trace-reasoning').length === 1; })());
    ck('no-answer note shown', /未提交答案|No answer/.test(chat.textContent));
    ck('progress cleared without answer', document.getElementById('aiProgress').hidden);
    ck('no stray chart canvas', !chat.querySelector('canvas'));

    /* Model fetch (not hardcoded). */
    const fetched = await AI.fetchModels('openai', { baseUrl:'http://x/v1', apiKey:'k' },
      async () => ({ ok:true, json: async () => ({ data:[{id:'model-a'},{id:'model-b'}] }) }));
    ck('models fetched from API', fetched.length === 2 && fetched[0] === 'model-a');
    ck('no hardcoded model options', ![...document.querySelectorAll('#aiModelList .ai-combo-option')]
      .some(o => /^(gpt|claude|gemini)/.test(o.textContent)));

    /* Effort is free text (more than four values). */
    T.aiMode(true);
    ck('effort is text input', document.getElementById('aiEffort').tagName === 'INPUT');
    document.getElementById('aiEffort').value = 'xhigh';
    ck('effort accepts custom value', document.getElementById('aiEffort').value === 'xhigh');
    T.aiMode(false);

    /* Model dropdown is positioned under its input and fills on click. */
    T.aiMode(true);
    if (document.getElementById('aiConfigPanel').hidden) document.getElementById('btnAiConfig').click();
    T.ai.state().models = ['gpt-4o', 'deepseek-chat'];
    T.ai.saveConfig(T.ai.config());
    const modelInput = document.getElementById('aiModel');
    modelInput.value = ''; /* clear so the filter shows all options */
    modelInput.focus();
    await new Promise(r => setTimeout(r, 30));
    const mList = document.getElementById('aiModelList');
    const ir = modelInput.getBoundingClientRect(), lr = mList.getBoundingClientRect();
    ck('model dropdown aligned to input', !mList.hidden &&
      Math.abs(lr.left - ir.left) <= 2 && Math.abs(lr.top - ir.bottom) <= 8);
    const opt = mList.querySelector('.ai-combo-option:nth-child(2)');
    if (opt) opt.dispatchEvent(new MouseEvent('mousedown', { bubbles:true }));
    ck('model dropdown fills input', modelInput.value === 'deepseek-chat');
    T.aiMode(false);

    /* Only LaTeX is sent (no separate plain expression). */
    let captured = null;
    T.ai.setFetch(async (url, init) => {
      const body = JSON.parse(init.body);
      if (!captured) captured = body; /* keep the first request, before any nudge */
      return sse([{ choices: [{ delta: { tool_calls:[{ index:0, id:'lc', type:'function',
        function:{ name:'show_answer', arguments:'{"answer":"4/3"}' } }] } }] }]);
    });
    T.load('x^2/3=1', 'solve', {});
    T.ai.ask('new');
    await waitIdle();
    const sentUser = captured && captured.messages.filter(m => m.role === 'user').pop();
    ck('only LaTeX sent', !!sentUser && /^\$\$[\s\S]+\$\$$/.test(sentUser.content.trim()) &&
      /\\frac/.test(sentUser.content) && !/算式|Expression:/.test(sentUser.content));

    /* ask_user reply deliverable while request open. */
    let askCall = 0;
    T.ai.setFetch(async () => {
      askCall++;
      if (askCall === 1) return sse([{ choices: [{ delta: { tool_calls: [{
        index:0, id:'ca', type:'function',
        function:{ name:'ask_user', arguments:'{"question":"Q?"}' } }] } }] }]);
      return sse([{ choices: [{ delta: { tool_calls:[{ index:0, id:'cb', type:'function',
        function:{ name:'show_answer', arguments:'{"answer":"4"}' } }] } }] }]);
    });
    T.ai.askWithMessages([{ role:'user', content:'go' }]);
    for (let i = 0; i < 60 && !T.ai.state().askResolve; i++) await new Promise(r => setTimeout(r, 20));
    ck('ask_user pending', !!T.ai.state().askResolve);
    ck('send enabled while waiting', document.getElementById('btnAiSend').disabled === false);
    document.getElementById('aiInput').value = 'answer';
    document.getElementById('btnAiSend').click();
    await waitIdle();
    ck('ask_user reply resolved', askCall === 2 && !T.ai.state().busy);

    /* Stop aborts even if provider ignores signal. */
    T.ai.setFetch(() => new Promise(() => {}));
    T.ai.askWithMessages([{ role:'user', content:'hang' }]);
    await new Promise(r => setTimeout(r, 40));
    ck('busy before stop', T.ai.state().busy === true);
    document.getElementById('btnAiStop').click();
    await new Promise(r => setTimeout(r, 40));
    ck('stop clears busy', T.ai.state().busy === false);
    ck('stop hides progress', document.getElementById('aiProgress').hidden === true);

    /* Tool loop guards: duplicate calls and round limit terminate. */
    let dup = 0;
    T.ai.setFetch(async () => { dup++;
      return sse([{ choices: [{ delta: { tool_calls: [{ index:0, id:'d'+dup, type:'function',
        function:{ name:'compute', arguments:'{"expression":"1+1"}' } }] } }] }]); });
    T.ai.askWithMessages([{ role:'user', content:'loop' }]);
    await waitIdle();
    ck('duplicate tool loop stops', dup <= 3 && !T.ai.state().busy);

    /* Keypad recall. */
    T.aiMode(true); T.aiMode(false);
    ck('keypad available after AI mode',
      !document.getElementById('app').classList.contains('keypad-hidden'));

    /* Streaming is incremental: tokens appear one by one, not dumped at end. */
    T.ai.saveConfig({ provider:'openai', baseUrl:'http://x/v1', apiKey:'k', model:'m',
      effort:'medium', systemPrompt:'s', task:'', temperature:0 });
    T.ai.setFetch(async function () {
      let i = 0; const toks = ['A','B','C','D','E'];
      const reader = { read: function () {
        if (i >= toks.length) return Promise.resolve({ done:true });
        const line = 'data: ' + JSON.stringify({ choices:[{ delta:{ content:toks[i++] } }] }) + '\n\n';
        return new Promise(function (res) { setTimeout(function () {
          res({ done:false, value:new TextEncoder().encode(line) }); }, 50); });
      } };
      return { ok:true, status:200, body:{ getReader:function(){ return reader; } } };
    });
    T.ai.askWithMessages([{ role:'user', content:'x' }]);
    const streamSamples = [];
    for (let j = 0; j < 8; j++) {
      await new Promise(r => setTimeout(r, 40));
      const bs = chat.querySelectorAll('.ai-msg.bot');
      streamSamples.push(bs.length ? bs[bs.length-1].querySelector('.ai-bubble-text').textContent.replace(/\s/g,'') : '');
    }
    await waitIdle();
    const distinct = [...new Set(streamSamples)];
    ck('streaming is incremental', distinct.length >= 3 && streamSamples[0] !== streamSamples[streamSamples.length-1]);

    /* A provider that ignores stream:true (plain JSON body) still renders. */
    T.ai.setFetch(async function () {
      const msg = { role:'assistant', content:'Plain JSON answer $x=2$',
        tool_calls: [{ id:'j1', type:'function',
          function: { name:'show_answer', arguments:'{"answer":"2"}' } }] };
      return { ok:true, status:200, headers:{ get:function(){ return 'application/json'; } },
        json: async function () { return { choices:[{ message:msg }] }; } };
    });
    T.ai.askWithMessages([{ role:'user', content:'json' }]);
    await waitIdle();
    ck('non-streaming JSON fallback renders',
      document.getElementById('answerMath').innerText.replace(/\s+/g,'') === '2');

    ck('disclaimer present', /AI/.test(document.querySelector('.ai-disclaimer').textContent));
    /* ===== Regressions for the seven reported defects ===== */

    /* (2) LaTeX display/inline delimiters \[ \] and \( \) render via KaTeX. */
    const rawTex = '\\[x=\\dfrac{6-y}{\\sqrt3}\\] and \\(z=\\sqrt{3}\\)';
    const texHTML = window.PLXT.richtext.render(rawTex);
    ck('bracket LaTeX renders', /katex/.test(texHTML) && !/\\\[/.test(texHTML) && !/\\dfrac/.test(texHTML));

    /* (1) Brand name shown in full (no ellipsis) at narrow width. */
    T.aiMode(true);
    const bn = document.querySelector('.brand-name');
    ck('brand name full text', bn && bn.textContent === 'PLXT MathSolver' &&
      bn.scrollWidth <= bn.clientWidth + 1);

    /* (3)(4) Tool content shown verbatim via KaTeX, labelled AI generated. */
    T.ai.saveConfig({ provider:'openai', baseUrl:'http://x/v1', apiKey:'k', model:'m',
      effort:'medium', systemPrompt:'s', task:'', temperature:0 });
    let seq = 0;
    T.ai.setFetch(async () => {
      seq++;
      if (seq === 1) return sse([
        { choices: [{ delta: { reasoning_content:'first think' } }] },
        { choices: [{ delta: { tool_calls:[{ index:0, id:'a', type:'function',
          function:{ name:'compute', arguments:'{"expression":"2+2"}' } }] } }] }
      ]);
      if (seq === 2) return sse([
        { choices: [{ delta: { reasoning_content:'second think' } }] },
        { choices: [{ delta: { tool_calls:[{ index:0, id:'b', type:'function',
          function:{ name:'show_answer', arguments:'{"answer":"(6*sqrt(3)/5, 12/5, 4*sqrt(3)/5)"}' } }] } }] }
      ]);
      return sse([{ choices: [{ delta: { content:' ' } }] }]);
    });
    T.ai.askWithMessages([{ role:'user', content:'solve' }]);
    await waitIdle();
    const bots = chat.querySelectorAll('.ai-msg.bot');
    const lastBot = bots[bots.length - 1];
    /* (6) trace strictly chronological, interleaved reasoning and tools. */
    const kinds = [...lastBot.querySelectorAll('.ai-trace-k')].map(x => x.textContent);
    ck('trace chronological interleaved',
      kinds.length >= 4 && /思考|Thinking/.test(kinds[0]) &&
      /计算|compute/i.test(kinds[1]) && /结果|result/i.test(kinds[2]) &&
      /思考|Thinking/.test(kinds[3]));
    /* (3) answer area shows the tool string verbatim, not the solver box tree. */
    const ansEl = document.getElementById('answerMath');
    ck('answer is verbatim tool content',
      ansEl.textContent === '(6*sqrt(3)/5, 12/5, 4*sqrt(3)/5)' &&
      ansEl.classList.contains('ai-answer') && !/katex/.test(ansEl.innerHTML) &&
      !ansEl.classList.contains('plain-answer'));
    /* (4) AI generated label, not verified. */
    ck('answer labelled AI generated', /AI\s*生成|AI\s*generated/i.test(
      document.getElementById('answerMeta').textContent));

    /* ===== Rendered answer area: display form and formatted note ===== */
    /* The screenshot scenario: the model submits a plain mathjs answer plus a
       human-readable labelled form. The answer area must show that labelled
       form, typeset with KaTeX — not the raw sqrt(*) string. */
    const rnd = T.ai.renderAnswer;
    rnd('[6*sqrt(3)/5, 12/5, 4*sqrt(3)/5]',
      '(x, y, z) = (6√3/5, 12/5, 4√3/5)', '');
    const fmt = document.getElementById('answerMath');
    ck('formatted note shown, not raw answer',
      /katex/.test(fmt.innerHTML) && /[xyz]/.test(fmt.textContent) &&
      !/sqrt\(3\)/.test(fmt.textContent));
    ck('formatted note marked rendered', fmt.classList.contains('ai-answer-rendered'));
    ck('answer still labelled AI generated after render', /AI\s*生成|AI\s*generated/i.test(
      document.getElementById('answerMeta').textContent));

    /* Explicit LaTeX display takes precedence and is typeset. */
    rnd('(6*sqrt(3)/5, 12/5, 4*sqrt(3)/5)', 'short qualifier',
      '(x,y,z)=\\left(\\frac{6\\sqrt3}{5},\\frac{12}{5},\\frac{4\\sqrt3}{5}\\right)');
    ck('display takes precedence over note and answer',
      /katex/.test(fmt.innerHTML) && /frac/.test(fmt.innerHTML) &&
      !/sqrt3\/5, 12\/5/.test(fmt.textContent));
    ck('display marked rendered', fmt.classList.contains('ai-answer-rendered'));
    /* Delimiters around a display string are stripped, not shown literally. */
    rnd('2', '', '$$\\frac{2}{1}$$');
    ck('display delimiters stripped', !/\$\$/.test(fmt.textContent) && /katex/.test(fmt.innerHTML));

    /* A short prose note is NOT promoted; the plain answer stays verbatim. */
    rnd('42', 'principal value', '');
    ck('prose note not promoted to answer',
      fmt.textContent === '42' && !/katex/.test(fmt.innerHTML) &&
      !fmt.classList.contains('ai-answer-rendered'));

    /* Full pipeline: display flows from the tool call into the answer area. */
    T.ai.saveConfig({ provider:'openai', baseUrl:'http://x/v1', apiKey:'k', model:'m',
      effort:'medium', systemPrompt:'s', task:'', temperature:0 });
    let dc = 0;
    T.ai.setFetch(async () => {
      dc++;
      return sse([{ choices: [{ delta: { tool_calls:[{ index:0, id:'d'+dc, type:'function',
        function:{ name:'show_answer', arguments: JSON.stringify({ answer:'x^2',
          display:'x=\\pm 2', note:'both roots' }) } }] } }] }]);
    });
    T.ai.askWithMessages([{ role:'user', content:'display flow' }]);
    await waitIdle();
    ck('display flows through tool loop', dc === 1 &&
      /katex/.test(fmt.innerHTML) && /±/.test(fmt.textContent) &&
      fmt.classList.contains('ai-answer-rendered'));

    /* (5) conclude without tool -> nudged -> answer submitted. */
    let nc = 0;
    T.ai.setFetch(async () => {
      nc++;
      if (nc === 1) return sse([{ choices: [{ delta: { content:'x=5 in prose only' } }] }]);
      return sse([{ choices: [{ delta: { tool_calls:[{ index:0, id:'n', type:'function',
        function:{ name:'show_answer', arguments:'{"answer":"5"}' } }] } }] }]);
    });
    T.ai.askWithMessages([{ role:'user', content:'solve2' }]);
    await waitIdle();
    ck('no-answer nudged to submit', nc === 2 &&
      document.getElementById('answerMath').innerText.replace(/\s+/g,'') === '5');

    ck('no page errors', out.errors.length === 0);
    return out;
  });

  /* Narrow-screen checks: top bar and AI content must not overflow. */
  for (const w of [320, 360, 375]) {
    await p.setViewportSize({ width: w, height: 740 });
    await p.waitForTimeout(60);
    const m = await p.evaluate(() => {
      const t = document.querySelector('.topbar');
      return { scroll: t.scrollWidth, client: t.clientWidth };
    });
    r.checks.push({ name: 'topbar no overflow @' + w, ok: m.scroll <= m.client + 1 });
  }
  /* Output overflow on mobile after a long streamed answer. */
  await p.setViewportSize({ width: 320, height: 740 });
  await p.waitForTimeout(60);
  const ov = await p.evaluate(() => {
    const res = document.querySelector('.result');
    return { rs: res.scrollWidth, rc: res.clientWidth,
      ds: document.documentElement.scrollWidth, dc: document.documentElement.clientWidth };
  });
  r.checks.push({ name: 'no output overflow on mobile', ok: ov.rs <= ov.rc + 1 && ov.ds <= ov.dc + 1 });
  await p.setViewportSize({ width: 1200, height: 900 });

  const failed = [];
  r.checks.forEach(c => { if (!c.ok) failed.push(c.name); });
  errors.forEach(e => failed.push('runtime: ' + e));
  external.forEach(u => failed.push('external: ' + u));
  console.log(JSON.stringify({ total: r.checks.length,
    passed: r.checks.length - failed.length, failed: failed,
    checks: r.checks, errors, external }, null, 1));
  await b.close();
  if (failed.length) {
    console.error('\nAI_TEST_FAILED (' + failed.length + ')');
    failed.forEach(f => console.error('  ! ' + f));
    process.exit(1);
  }
  console.log('\nAI_TEST_OK — ' + r.checks.length + ' AI checks passed');
})().catch(e => { console.error(e); process.exit(1); });
