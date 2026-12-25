/* ミライニュース 共通の読み込みと描画（初版 index.html の中身を、置き場所を変えられる形にしたもの） */
(function(){
  var qs = new URLSearchParams(location.search);
  var mkey = qs.get('m') || '';
  var N = document.body.getAttribute('data-base') || '';   /* news/ までの道 */
  var M = N + '../';                                        /* mirai/ までの道 */
  function fire(kind, data){ try{ document.dispatchEvent(new CustomEvent('mn:data', {detail:{kind:kind, data:data}})); }catch(e){} }
  var hasKey = false;
  var INDEX = null, LATEST = null;

  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  /* 本文: 「米10年債利回り」のように数字をはさむ言葉が途中で折れないようにする */
  function tx(s){ return esc(s).replace(/米\d+年債(?:利回り)?|[A-Z]&amp;P\d+|\d+万[\d,]+(?:ドル|円)?(?:台)?|年\d+回/g, function(m){ return '<span class="nb">' + m + '</span>'; }); }
  /* 見出しを意味の切れ目(、。——)でまとめ、語の途中で折れないようにする */
  function ph(s){
    return String(s==null?'':s).split(/(?<=[、。]|——|──)/).map(function(p){
      return '<span class="ph">' + esc(p) + '</span>'; }).join('');
  }
  function getJson(url){ return fetch(url + (url.indexOf('?')<0?'?':'&') + 'v=' + Date.now()).then(function(r){
    if(!r.ok) throw new Error(url); return r.json(); }); }
  function withKey(url){ return mkey ? url + (url.indexOf('?')<0?'?':'&') + 'm=' + encodeURIComponent(mkey) : url; }
  function dirCls(n){ return n>0 ? 'up' : (n<0 ? 'down' : 'flat'); }
  function md(iso){ var m = /^(\d+)-(\d+)-(\d+)/.exec(iso||''); return m ? (+m[2]) + '/' + (+m[3]) : ''; }

  if(mkey){ Array.prototype.forEach.call(document.querySelectorAll('[data-home]'), function(a){ a.href = withKey(M); }); }

  /* ① 市場モニター: monitor.json を読むだけ。見えている間だけ10分おきに読み直す */
  function loadMonitor(){
    getJson(N + 'data/monitor.json').then(function(m){
      el('monGrid').innerHTML = (m.items||[]).map(function(it){
        var p = Number(it.pct)||0, sign = p>0 ? '+' : (p<0 ? '−' : '±');
        return '<div class="mon-cell"><div class="mon-name">' + esc(it.name) + '</div>'
          + '<div class="mon-val">' + esc(it.value) + '<small>' + esc(it.unit||'') + '</small></div>'
          + '<div class="mon-pct ' + dirCls(p) + '">' + sign + Math.abs(p).toFixed(2) + '%</div></div>';
      }).join('');
      var t = new Date(m.updated);
      el('monTime').textContent = isNaN(t) ? '' :
        (t.getMonth()+1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0'+t.getMinutes()).slice(-2) + ' 時点';
      el('monSample').hidden = !m.sample;
      fire('monitor', m);
    }).catch(function(){ el('monTime').textContent = '読み込めませんでした'; });
  }
  loadMonitor();
  setInterval(function(){ if(!document.hidden) loadMonitor(); }, 10*60*1000);

  /* ② 今日のニュース */
  function dayHtml(d){
    var h = '';
    h += '<a class="figure" href="' + esc(N + d.image) + '" target="_blank" rel="noopener"><img src="' + esc(N + d.image) + '" alt="' + esc(d.label) + 'のまとめ画像" width="1600" height="893"></a>';
    h += '<p class="figcap">画像をタップすると大きく見られます</p>';
    h += '<h3 class="title">' + ph(d.headline) + '</h3>';
    h += '<p class="lead">' + tx(d.lead) + '</p>';
    h += '<div class="h4">' + esc(d.snapshotTitle || '現在地') + '</div><div class="snap">';
    (d.snapshot||[]).forEach(function(s){
      h += '<div class="snap-row"><span class="snap-name">' + tx(s.name) + '</span><span class="snap-val">' + esc(s.value) + '</span>'
        + (s.note ? '<span class="snap-note ' + dirCls(s.dir) + '">' + esc(s.note) + '</span>' : '') + '</div>';
    });
    h += '</div><div class="h4">テラ君の注目ポイント</div>';
    (d.points||[]).forEach(function(p){
      h += '<div class="card point"><h4>' + ph(p.title) + '</h4>'
        + '<span class="lbl g">概要</span><p>' + tx(p.gaiyo) + '</p>'
        + '<span class="lbl k">私たちへの関係</span><p>' + tx(p.kankei) + '</p></div>';
    });
    if(d.advice){
      h += '<div class="card advice" style="margin-top:12px"><div class="who">今日のおすすめアドバイス</div><p style="margin:0">' + tx(d.advice) + '</p></div>';
    }
    return h;
  }
  function renderDay(d, isLatest){
    el('todayBody').innerHTML = dayHtml(d);
    if(isLatest) fire('day', d);
    el('todayHead').textContent = isLatest ? '今日のニュース' : d.label + 'のニュース';
    el('todayWhen').textContent = d.label + ' 配信';
    el('backNow').style.display = isLatest ? 'none' : 'block';
    Array.prototype.forEach.call(document.querySelectorAll('#backList button'), function(b){
      b.setAttribute('aria-current', b.dataset.date === d.date ? 'true' : 'false'); });
  }
  function loadDay(date, scroll){
    return getJson(N + 'data/' + date + '.json').then(function(d){
      renderDay(d, date === LATEST);
      if(scroll){ if(window.MNshow) window.MNshow('news'); else el('s-today').scrollIntoView(); }
    }).catch(function(){ el('todayBody').innerHTML = '<p class="err">この日のニュースを読み込めませんでした。時間をおいて開き直してください。</p>'; });
  }
  el('backNowBtn').addEventListener('click', function(){ loadDay(LATEST, true); });

  /* ③ 今週の指標 */
  function stars(n){ return '★★★★★'.slice(0, n); }
  function renderFanda(f){
    var h = '';
    h += '<a class="figure" href="' + esc(N + f.infographic) + '" target="_blank" rel="noopener"><img loading="lazy" src="' + esc(N + f.infographic) + '" alt="今週の指標のまとめ画像" width="1600" height="893"></a>';
    h += '<p class="figcap">画像をタップすると大きく見られます</p>';
    h += '<div class="h4">指標カレンダー（日本時間）</div>';
    if(f.calendarLead) h += '<p>' + ph(f.calendarLead) + '</p>';
    h += '<div class="card">';
    var day = '';
    (f.calendar||[]).forEach(function(r){
      if(r.day !== day){ day = r.day; h += '<div class="cal-day">' + esc(r.day) + '</div>'; }
      h += '<div class="cal-row' + (r.stars>=5 ? ' big' : '') + '"><div class="cal-time">' + esc(r.time) + '</div><div>'
        + '<div class="cal-name">' + esc(r.name) + '</div>'
        + '<div class="cal-meta">' + esc(r.region) + '　<span class="stars">' + stars(r.stars) + '</span></div>'
        + (r.detail ? '<div class="cal-meta">' + esc(r.detail) + '</div>' : '') + '</div></div>';
    });
    h += '</div>';
    if((f.notes||[]).length){
      h += '<ul class="notes">' + f.notes.map(function(n){ return '<li>※' + tx(n) + '</li>'; }).join('') + '</ul>';
    }
    if((f.lastWeek||[]).length){
      h += '<details class="fold"><summary><span>先週の結果（今週の前提）</span></summary><div class="in"><ul class="kv">'
        + f.lastWeek.map(function(k){ return '<li><b>' + esc(k.name) + '</b>' + tx(k.text) + '</li>'; }).join('') + '</ul></div></details>';
    }
    var dp = f.deep || {};
    h += '<div class="h4">今週の深掘り</div><div class="card"><h3 class="title" style="margin-top:0">' + ph(dp.title) + '</h3>';
    var blocks = dp.blocks || [], first = true, rest = '';
    blocks.forEach(function(b){
      var s = '';
      if(b.t === 'q') s = '<div class="blk-q">' + ph(b.head) + '</div><p>' + tx(b.body) + '</p>';
      else if(b.t === 'item') s = '<div class="blk-item"><b>' + esc(b.head) + '</b>' + tx(b.body) + '</div>';
      else if(b.t === 'scenario') s = '<div class="scn ' + esc(b.abc) + '"><span class="abc">シナリオ' + esc(b.abc) + '</span><div class="if">' + esc(b.head) + '</div><p class="then">' + tx(b.body) + '</p></div>';
      else s = '<p' + (first ? '' : ' style="margin-top:16px"') + '>' + tx(b.body) + '</p>';
      if(first){ h += s; first = false; } else rest += s;
    });
    h += '</div>';
    if(rest) h += '<details class="fold"><summary><span>深掘りの続きを読む</span></summary><div class="in">' + rest + '</div></details>';
    if(f.advice){
      h += '<div class="card advice" style="margin-top:12px"><div class="who">テラ君のアドバイス</div><p style="margin:0">' + tx(f.advice) + '</p></div>';
    }
    if(f.manga && f.manga.image){
      h += '<div class="h4">今週の経済マンガ</div><div class="card"><h4 style="font-size:17px;line-height:1.6;margin:0 0 10px">' + ph(f.manga.title) + '</h4>'
        + '<a class="figure manga-fig" href="' + esc(N + f.manga.image) + '" target="_blank" rel="noopener"><img loading="lazy" src="' + esc(N + f.manga.image) + '" alt="今週の経済マンガ" width="1024" height="1536"></a>'
        + '<p class="figcap" style="text-align:center">画像をタップすると大きく見られます</p>'
        + '<p style="margin:10px 0 0;font-size:14.5px">' + tx(f.manga.text) + '</p></div>';
    }
    el('fandaBody').innerHTML = h;
    fire('fanda', f);
    el('fandaWhen').textContent = (f.range || f.label);
  }

  /* ④ 今週の動画 ＋ ⑤ アンケート */
  var FULL_ONLY = document.body.getAttribute('data-weekly') === 'full';   /* 最新版: 会員だけが見るので完全版だけ出す */
  var weeklyDone = false;
  function renderWeeklyFull(w){
    var go = M + 'go/?src=' + encodeURIComponent(w.full.goSrc);
    var img = '<img src="' + esc(N + w.free.poster) + '" alt="' + esc(w.label) + '" width="1280" height="720">';
    var h = '<div class="chip">' + esc(w.label) + '</div>';
    h += hasKey ? '<a class="wk-poster" href="' + go + '" target="_blank" rel="noopener" aria-label="完全版を見る">' + img + '<span class="play" aria-hidden="true"></span></a>'
                : '<div class="wk-poster">' + img + '</div>';
    h += '<p class="small" style="margin:6px 0 0">完全版・チャート解説（' + esc(w.full.length) + '）</p>';
    if(hasKey) h += '<a class="btn" href="' + go + '" target="_blank" rel="noopener">完全版を見る →</a>';
    else h += '<p class="small" style="margin:10px 0 0">完全版は会員限定です。会員向けの案内リンクからこのページを開くと、ここにボタンが出ます。</p>';
    h += '<p style="margin-top:14px">' + tx(w.full.note) + '</p>';
    h += '<div class="h4">この回の主なトピック</div><ul class="topics">' + (w.topics||[]).map(function(t){ return '<li>' + tx(t) + '</li>'; }).join('') + '</ul>';
    h += '<p>' + tx(w.summary) + '</p>';
    return h;
  }
  function renderWeekly(w){
    var h = '<div class="chip">' + esc(w.label) + '</div>';
    if(FULL_ONLY) h = renderWeeklyFull(w); else {
    h += '<video controls preload="none" playsinline poster="' + esc(N + w.free.poster) + '" src="' + esc(w.free.video) + '" style="margin-top:10px"></video>';
    h += '<p class="small" style="margin:6px 0 12px">無料版（' + esc(w.free.length) + '）</p>';
    h += '<ul class="topics">' + (w.topics||[]).map(function(t){ return '<li>' + tx(t) + '</li>'; }).join('') + '</ul>';
    h += '<p>' + tx(w.summary) + '</p>';
    h += '<div class="card"><div class="who" style="font-size:12.5px;color:var(--gold);font-weight:700">完全版（' + esc(w.full.length) + '）</div><p style="margin:4px 0 0;font-size:14.5px">' + tx(w.full.note) + '</p>';
    if(hasKey) h += '<a class="btn" href="' + M + 'go/?src=' + encodeURIComponent(w.full.goSrc) + '" target="_blank" rel="noopener">完全版を見る →</a>';
    else h += '<p class="small" style="margin:10px 0 0">完全版は会員限定です。会員向けの案内リンクからこのページを開くと、ここにボタンが出ます。</p>';
    h += '</div>';
    }
    el('videoBody').innerHTML = h; weeklyDone = true;
    fire('weekly', w);
    el('videoWhen').textContent = md(w.published) + ' 公開';

    var p = w.poll;
    if(!p) return;
    var KEY = 'mirai_poll_' + p.id, saved = null;
    try{ saved = localStorage.getItem(KEY); }catch(e){}
    var ph2 = '<div class="card" style="margin-top:12px"><div class="who" style="font-size:12.5px;color:var(--gold);font-weight:700;margin-bottom:6px">今週のアンケート</div>'
      + '<p class="poll-q">' + ph(p.question) + '</p><p class="small" style="margin:0">' + esc(p.deadline) + '</p><div class="poll-opts">';
    p.answers.forEach(function(a){
      ph2 += '<button type="button" class="opt" data-key="' + esc(a.key) + '" aria-pressed="false"><span class="k">' + esc(a.key) + '</span>'
        + '<span><span class="n">' + esc(a.name) + '</span><span class="t">' + tx(a.text) + '</span></span></button>';
    });
    ph2 += '</div><div class="poll-done" id="pollDone" role="status"></div>'
      + '<p class="small" style="margin:10px 0 0">' + esc(p.answerCheck) + '</p></div>';
    el('pollBody').innerHTML = ph2;
    function mark(k){
      var name = '';
      Array.prototype.forEach.call(document.querySelectorAll('#pollBody .opt'), function(b){
        var on = b.dataset.key === k; b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if(on) name = b.querySelector('.n').textContent;
      });
      var d = el('pollDone');
      d.style.display = 'block';
      d.innerHTML = '<b>' + esc(k) + '（' + esc(name) + '）を選びました。</b><br>締切までは、選び直せます。<br><span class="small">※ いまは見本のため、集計にはまだ入りません。</span>';
    }
    Array.prototype.forEach.call(document.querySelectorAll('#pollBody .opt'), function(b){
      b.addEventListener('click', function(){
        try{ localStorage.setItem(KEY, b.dataset.key); }catch(e){}
        mark(b.dataset.key);
      });
    });
    if(saved) mark(saved);
  }

  /* ⑤ ストーリーボード（最新号の見立て） */
  function renderStory(w, s){
    var href = withKey(M + 'brief/?week=' + encodeURIComponent(w.storyboard.week)) + '&src=web-news';
    var h = '<div class="chip">' + esc(s.issueLabel || s.issue || '') + '</div>'
      + '<h3 class="title">' + ((s.story && s.story.titleParts) ? s.story.titleParts.map(function(p){ return '<span class="ph">' + esc(p) + '</span>'; }).join('') : ph(s.story && s.story.title)) + '</h3>'
      + '<div class="card"><div class="who" style="font-size:12.5px;color:var(--gold);font-weight:700;margin-bottom:6px">来週の見立て</div><p style="margin:0;font-size:15px">' + tx((s.story && s.story.mitate) || s.mitate || '') + '</p></div>'
      + '<a class="btn ghost" href="' + esc(href) + '">' + esc(s.issue || '最新号') + 'を読む（答え合わせ・確認ポイント）→</a>';
    el('storyBody').innerHTML = h;
    fire('story', s);
  }

  /* ⑥ 強弱マップ: ハブと同じ切り抜き表示 */
  (function(){
    var SRC_W = 1100, OFFSET_Y = 506, SRC_H = 500;
    var frame = el('mmFrame'), ifr = el('mmIframe');
    ifr.src = M + 'map/?embed=mini';
    function size(){
      var scale = frame.clientWidth / SRC_W;
      frame.style.height = Math.round(SRC_H * scale) + 'px';
      ifr.style.width = SRC_W + 'px';
      ifr.style.height = (OFFSET_Y + SRC_H + 200) + 'px';
      ifr.style.transform = 'scale(' + scale + ') translateY(-' + OFFSET_Y + 'px)';
    }
    size(); addEventListener('resize', size); document.addEventListener('mn:view', size);
    getJson(M + '../../automation/out/asset-data.json').then(function(D){
      if(D.shapeRead){
        el('mapRead').hidden = false;
        el('mapRead').innerHTML = '<div class="who" style="font-size:12.5px;color:var(--gold);font-weight:700;margin-bottom:6px">今の形</div><p style="margin:0;font-size:14.5px">'
          + tx(String(D.shapeRead).replace(/^今の形[:：]\s*/, '')) + '</p>';
      }
      el('mapWhen').textContent = md(D.updated) + ' 終値まで';
      fire('map', D);
    }).catch(function(){});
  })();

  /* ⑦ 言葉の意味 */
  function renderGuide(g){
    el('wordsBody').innerHTML = (g.boxes||[]).map(function(b){
      return '<details class="fold"><summary><span>' + esc(b.no) + ' ' + esc(b.name) + '</span></summary><div class="in"><ul class="words">'
        + b.words.map(function(w){ return '<li><b>' + esc(w.w) + '</b><span>' + tx(w.d) + '</span></li>'; }).join('') + '</ul></div></details>';
    }).join('');
  }

  /* ⑧ バックナンバー */
  /* 最新版: これまでの日を1日ずつ積み、押すとその場で中身が開く */
  var STACK = document.body.hasAttribute('data-v2');
  function renderStack(idx){
    var days = (idx.days||[]).filter(function(d){ return d.date !== idx.latest; }).reverse();
    el('backList').innerHTML = days.map(function(d){
      return '<details class="fold day" data-date="' + esc(d.date) + '"><summary>'
        + '<img class="th" loading="lazy" src="' + esc(N + 'img/' + d.date + '-daily.jpg') + '" alt="" width="160" height="89">'
        + '<span class="tx"><span class="d">' + esc(d.label) + '</span><span class="h">' + esc(d.headline) + '</span></span></summary>'
        + '<div class="in"></div></details>';
    }).join('') || '<p class="small">まだありません。</p>';
    Array.prototype.forEach.call(document.querySelectorAll('#backList details.day'), function(dt){
      dt.addEventListener('toggle', function(){
        var box = dt.querySelector('.in');
        if(!dt.open || box.getAttribute('data-done')) return;
        box.setAttribute('data-done', '1');
        box.innerHTML = '<p class="err">読み込み中…</p>';
        getJson(N + 'data/' + dt.getAttribute('data-date') + '.json').then(function(d){ box.innerHTML = dayHtml(d); })
          .catch(function(){ box.removeAttribute('data-done'); box.innerHTML = '<p class="err">この日のニュースを読み込めませんでした。時間をおいて開き直してください。</p>'; });
      });
    });
  }
  function renderBack(idx){
    if(STACK) return renderStack(idx);
    el('backList').innerHTML = (idx.days||[]).slice().reverse().map(function(d){
      return '<button type="button" data-date="' + esc(d.date) + '"><span class="d">' + esc(d.label) + (d.date === idx.latest ? '　最新' : '') + '</span><span class="h">' + esc(d.headline) + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#backList button'), function(b){
      b.addEventListener('click', function(){ loadDay(b.dataset.date, true); });
    });
  }

  /* 読み込み */
  getJson(N + 'data/index.json').then(function(idx){
    INDEX = idx; LATEST = idx.latest;
    renderBack(idx);
    var want = qs.get('d');
    var ok = (idx.days||[]).some(function(d){ return d.date === want; });
    if(STACK){
      loadDay(LATEST, false);
      var dt = ok && want !== LATEST ? document.querySelector('#backList details.day[data-date="' + want + '"]') : null;
      if(dt){ dt.open = true; setTimeout(function(){ dt.scrollIntoView(); }, 300); }
    } else
    loadDay(ok ? want : LATEST, false);
    if(idx.fandaLatest) getJson(N + 'data/fanda-' + idx.fandaLatest + '.json').then(renderFanda)
      .catch(function(){ el('fandaBody').innerHTML = '<p class="err">読み込めませんでした。</p>'; });
    else el('fandaBody').innerHTML = '<p class="err">今週の指標は月曜に出ます。</p>';
  }).catch(function(){ el('todayBody').innerHTML = '<p class="err">読み込めませんでした。時間をおいて開き直してください。</p>'; });

  getJson(M + 'brief/data/index.json').catch(function(){ return {}; }).then(function(bidx){
    hasKey = !!mkey && mkey === (bidx.memberKey || '');
    return getJson(N + 'data/weekly.json');
  }).then(function(w){
    renderWeekly(w);
    return getJson(M + 'brief/data/' + w.storyboard.week + '.json').then(function(s){ renderStory(w, s); });
  }).catch(function(){
    if(!weeklyDone) el('videoBody').innerHTML = '<p class="err">読み込めませんでした。</p>';
    el('storyBody').innerHTML = '<p class="err">最新号を読み込めませんでした。</p>';
  });

  getJson(N + 'data/guide.json').then(renderGuide).catch(function(){ el('wordsBody').innerHTML = '<p class="err">読み込めませんでした。</p>'; });
})();
