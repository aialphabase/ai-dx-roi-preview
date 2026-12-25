/* 最新版（12/25 の画面構成）の切り替え：下のボタン5つ／ニュースの中にデイリーとウィークリー／市場モニターは流れる帯。
   中身の描画は news.js。今までの版（a・b・c・m・t）は ui.js のまま */
(function(){
  var VIEWS = [
    {id:'news',   s:'ニュース', t:'ニュース'},
    {id:'market', s:'市場',     t:'市場モニター'},
    {id:'fanda',  s:'指標',     t:'今週の指標'},
    {id:'map',    s:'マップ',   t:'強弱マップと見立て', badge:'poll'},
    {id:'words',  s:'言葉',     t:'言葉の意味'}
  ];
  var ICON = {
    news:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h8M8 16h5"/>',
    market:'<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
    fanda:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10h16M8 4v4M16 4v4"/>',
    map:'<circle cx="7" cy="8" r="3"/><circle cx="17" cy="10" r="2.2"/><circle cx="11" cy="17" r="2.6"/>',
    words:'<path d="M5 5h6a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H5zM19 5h-2a3 3 0 0 0-3 3"/><path d="M14 19a3 3 0 0 1 3-3h2V5"/>'
  };
  function q(sel){ return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function btn(v, inner){ return '<button type="button" class="mn-btn" data-go="' + v.id + '"' + (v.badge ? ' data-badge="' + v.badge + '"' : '') + '>' + inner + '</button>'; }
  var side = document.querySelector('.side nav'), bottom = document.querySelector('.bottombar');
  if(side) side.innerHTML = VIEWS.map(function(v){ return btn(v, v.t); }).join('');
  if(bottom) bottom.innerHTML = VIEWS.map(function(v){ return btn(v, '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[v.id] + '</svg>' + v.s); }).join('');

  /* ニュースの中の切り替え（デイリー／ウィークリー） */
  var sub = 'daily';
  function setSub(k){
    sub = k === 'weekly' ? 'weekly' : 'daily';
    q('[data-pane]').forEach(function(p){ p.hidden = p.getAttribute('data-pane') !== sub; });
    q('[data-sub-go]').forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-sub-go') === sub ? 'true' : 'false'); });
  }
  /* 行き先の名前 → 画面。今までの版の名前（video・story）も受ける */
  function resolve(id){
    if(id === 'weekly' || id === 'video') return {view:'news', sub:'weekly'};
    if(id === 'story') return {view:'map', scroll:'s-story'};
    if(VIEWS.some(function(v){ return v.id === id; })) return {view:id, sub:'daily'};
    return {view:'news', sub:'daily'};
  }
  function show(id, fromHash){
    var r = resolve(id);
    if(r.view === 'news') setSub(r.sub);
    document.body.setAttribute('data-view', r.view);
    q('.view').forEach(function(v){ v.hidden = v.getAttribute('data-view') !== r.view; });
    q('[data-go]').forEach(function(b){ b.setAttribute('aria-current', b.getAttribute('data-go') === r.view ? 'true' : 'false'); });
    if(!fromHash){
      var h = r.view === 'news' ? (r.sub === 'weekly' ? 'weekly' : '') : r.view;
      if(h) location.hash = h; else history.pushState(null, '', location.pathname + location.search);
    }
    var t = r.scroll && document.getElementById(r.scroll);
    if(t) t.scrollIntoView(); else window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('mn:view', {detail:r.view}));
  }
  window.MNshow = function(id){ show(id); };
  document.addEventListener('click', function(e){
    var c = e.target.closest ? e.target : null; if(!c) return;
    var s = c.closest('[data-sub-go]');
    if(s){ show(s.getAttribute('data-sub-go') === 'weekly' ? 'weekly' : 'news'); return; }
    var b = c.closest('[data-go]');
    if(b) show(b.getAttribute('data-go'));
  });
  addEventListener('hashchange', function(){ show(location.hash.slice(1), true); });
  addEventListener('popstate', function(){ show(location.hash.slice(1), true); });
  show(location.hash.slice(1), true);

  /* 市場モニターの帯：monitor.json の中身を横に流す。押すと「市場」へ */
  document.addEventListener('mn:data', function(e){
    if(e.detail.kind !== 'monitor') return;
    var track = document.getElementById('tkTrack'); if(!track) return;
    function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
    var one = (e.detail.data.items || []).map(function(it){
      var p = Number(it.pct) || 0, cls = p > 0 ? 'up' : (p < 0 ? 'down' : 'flat'), mark = p > 0 ? '▲' : (p < 0 ? '▼' : '―');
      return '<span class="tk-item"><span class="tk-name">' + esc(it.name) + '</span><span class="tk-val">' + esc(it.value) + '</span>'
        + '<span class="tk-pct ' + cls + '">' + mark + Math.abs(p).toFixed(2) + '%</span></span>';
    }).join('');
    /* 同じ並びを2回つなげて、切れ目なく回す */
    track.innerHTML = '<span class="tk-set">' + one + '</span><span class="tk-set" aria-hidden="true">' + one + '</span>';
    track.classList.add('on');
  });

  /* 見くらべ用のリンクに、会員キーを引き継ぐ */
  var key = new URLSearchParams(location.search).get('m');
  q('.compare a').forEach(function(a){
    a.href += (key ? '?m=' + encodeURIComponent(key) + '&' : '?') + 'src=' + (a.getAttribute('data-src') || 'web-mock2');
  });
})();
