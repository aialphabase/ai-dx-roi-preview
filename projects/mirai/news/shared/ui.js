/* 画面の切り替え（比較用 A・B・C 共通）。中身の描画は news.js、ここは「どれを見せるか」だけ */
(function(){
  var UI = document.body.getAttribute('data-ui');
  var VIEWS = [
    {id:'news',  s:'ニュース', t:'今日のニュース',     sub:'読み込み中…'},
    {id:'fanda', s:'指標',     t:'今週の指標',         sub:'カレンダー・深掘り・経済マンガ'},
    {id:'video', s:'動画',     t:'今週の動画',         sub:'無料版と完全版'},
    {id:'story', s:'見立て',   t:'見立てとアンケート', sub:'週間ストーリーボード'},
    {id:'map',   s:'マップ',   t:'強弱マップ',         sub:'株・金・暗号資産などの強弱を1枚で'},
    {id:'words', s:'言葉',     t:'言葉の意味',         sub:'分からない言葉は、7つの箱から'}
  ];
  var FIRST = UI === 'b' ? 'home' : 'news';
  function q(sel){ return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function btn(v, inner){ return '<button type="button" class="mn-btn" data-go="' + v.id + '">' + inner + '</button>'; }

  var side = document.querySelector('.side nav'), bottom = document.querySelector('.bottombar'),
      tabs = document.querySelector('.tabs'), home = document.querySelector('.home');
  if(side) side.innerHTML = VIEWS.map(function(v){ return btn(v, v.t); }).join('');
  var ICON = {"news": "<rect x=\"4\" y=\"5\" width=\"16\" height=\"14\" rx=\"2\"/><path d=\"M8 9h8M8 13h8M8 16h5\"/>", "fanda": "<rect x=\"4\" y=\"6\" width=\"16\" height=\"14\" rx=\"2\"/><path d=\"M4 10h16M8 4v4M16 4v4\"/>", "video": "<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M10 9.5v5l4.5-2.5z\"/>", "story": "<path d=\"M5 19V9M12 19V5M19 19v-7\"/>", "map": "<circle cx=\"7\" cy=\"8\" r=\"3\"/><circle cx=\"17\" cy=\"10\" r=\"2.2\"/><circle cx=\"11\" cy=\"17\" r=\"2.6\"/>", "words": "<path d=\"M5 5h6a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H5zM19 5h-2a3 3 0 0 0-3 3\"/><path d=\"M14 19a3 3 0 0 1 3-3h2V5\"/>"};
  if(bottom) bottom.innerHTML = VIEWS.map(function(v){ return btn(v, '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[v.id] + '</svg>' + v.s); }).join('');
  if(tabs) tabs.innerHTML = VIEWS.map(function(v){ return btn(v, v.s); }).join('');
  if(home) home.innerHTML = VIEWS.map(function(v){
    return btn(v, '<span><span class="t">' + v.t + '</span><span class="s" data-sub="' + v.id + '">' + v.sub + '</span></span><span class="go">›</span>'); }).join('');

  function valid(id){ return id === 'home' ? UI === 'b' : VIEWS.some(function(v){ return v.id === id; }); }
  function show(id, fromHash){
    if(!valid(id)) id = FIRST;
    document.body.setAttribute('data-view', id);
    q('.view').forEach(function(v){ v.hidden = v.getAttribute('data-view') !== id; });
    q('[data-go]').forEach(function(b){ b.setAttribute('aria-current', b.getAttribute('data-go') === id ? 'true' : 'false'); });
    if(!fromHash){
      if(id === FIRST) history.pushState(null, '', location.pathname + location.search);
      else location.hash = id;
    }
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('mn:view', {detail:id}));
  }
  window.MNshow = function(id){ show(id); };
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-go]') : null;
    if(b){ show(b.getAttribute('data-go')); }
  });
  addEventListener('hashchange', function(){ show(location.hash.slice(1), true); });
  addEventListener('popstate', function(){ show(location.hash.slice(1), true); });
  show(location.hash.slice(1) || FIRST, true);

  /* B の入口カードに、いまの中身を1行ずつ出す */
  function sub(id, text){ q('[data-sub="' + id + '"]').forEach(function(e){ e.textContent = text; }); }
  document.addEventListener('mn:data', function(e){
    var k = e.detail.kind, d = e.detail.data;
    if(k === 'day') sub('news', d.label + '｜' + d.headline);
    if(k === 'fanda') sub('fanda', (d.range ? d.range + '｜' : '') + (d.calendarLead || ''));
    if(k === 'weekly'){ sub('video', d.label); if(d.poll) sub('story', 'アンケート：' + d.poll.question); }
    if(k === 'map' && d.updated){ var m = /^\d+-(\d+)-(\d+)/.exec(d.updated); if(m) sub('map', (+m[1]) + '/' + (+m[2]) + ' の終値まで更新'); }
  });

  /* 見くらべ用のリンクに、会員キーを引き継ぐ */
  var key = new URLSearchParams(location.search).get('m');
  q('.compare a').forEach(function(a){
    var src = document.body.hasAttribute('data-theme') ? 'web-mock-t' : document.body.hasAttribute('data-motion') ? 'web-mock-m' : 'web-mock';
    a.href += (key ? '?m=' + encodeURIComponent(key) + '&' : '?') + 'src=' + src;
  });
})();
