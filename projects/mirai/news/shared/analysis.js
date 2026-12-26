/* 市場分析（最新版だけ）。data/analysis.json を読んで、短期・中期・長期の向きを決まりどおりに出す。
   向きは画面の側で計算する（値と線の位置だけで決まる。人の判断は入らない）。 */
(function(){
  var box = document.getElementById('anBox');
  if(!box) return;
  var N = document.body.getAttribute('data-base') || '';
  var NEAR = 1;   /* 線との差がこの％以内なら「横ばい」 */
  var TERMS = [
    {k:'short', name:'短期', span:'数日〜数週間', lines:['d5','d20']},
    {k:'mid',   name:'中期', span:'1〜3か月',     lines:['d60']},
    {k:'long',  name:'長期', span:'半年以上',     lines:['d100','d300']}
  ];
  var LN = {d5:'5日線', d20:'20日線', d60:'60日線', d100:'100日線', d300:'300日線'};
  var DIR = {up:{t:'上向き', a:'↗'}, flat:{t:'横ばい', a:'→'}, down:{t:'下向き', a:'↘'}};
  var ST = {tail:'追い風', neutral:'中立', head:'逆風'};

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function gap(v, line){ return (v - line) / line * 100; }
  /* 決まり：線が1本なら、その線より1％を超えて上＝上向き、下＝下向き、間＝横ばい。
            線が2本なら、両方より上＝上向き、両方より下＝下向き、それ以外＝横ばい。 */
  function dirOf(a, term){
    var ls = term.lines.map(function(k){ return a.lines[k]; });
    if(ls.length === 1){ var g = gap(a.value, ls[0]); return g > NEAR ? 'up' : g < -NEAR ? 'down' : 'flat'; }
    var above = ls.every(function(l){ return a.value > l; }), below = ls.every(function(l){ return a.value < l; });
    return above ? 'up' : below ? 'down' : 'flat';
  }
  function num(n){ return n >= 1000 ? Math.round(n).toLocaleString('en-US') : String(n); }
  function pct(p){ return (p > 0 ? '+' : p < 0 ? '−' : '±') + Math.abs(p).toFixed(2) + '%'; }
  function cls(p){ return p > 0 ? 'up' : p < 0 ? 'down' : 'flat'; }

  function chip(term, d, was){
    var ch = was && was !== d;
    return '<span class="an-chip ' + d + (ch ? ' chg' : '') + '"><i>' + term.name + '</i><b>' + DIR[d].a + ' ' + DIR[d].t + '</b>'
      + (ch ? '<em>変わった</em>' : '') + '</span>';
  }
  function row(a){
    var dirs = {}; TERMS.forEach(function(t){ dirs[t.k] = dirOf(a, t); });
    var cnt = {tail:0, neutral:0, head:0}; (a.drivers||[]).forEach(function(d){ cnt[d.state]++; });
    var h = '<details class="fold an-row" data-key="' + esc(a.key) + '"><summary>'
      + '<span class="an-top"><b class="an-name">' + esc(a.name) + '</b>'
      + '<span class="an-val">' + esc(a.show) + '<small>' + esc(a.unit) + '</small> <span class="' + cls(a.pct) + '">' + pct(a.pct) + '</span></span></span>'
      + '<span class="an-chips">' + TERMS.map(function(t){ return chip(t, dirs[t.k], a.prev && a.prev[t.k]); }).join('') + '</span>'
      + '</summary><div class="in">';
    h += '<p class="an-word">' + esc(a.word || '') + '</p>';
    h += '<h4 class="an-h">線との位置</h4><ul class="an-lines">' + ['d5','d20','d60','d100','d300'].map(function(k){
      var g = gap(a.value, a.lines[k]);
      return '<li><span>' + LN[k] + '</span><span class="mono">' + num(a.lines[k]) + '</span><span class="' + cls(g) + '">'
        + (g >= 0 ? '上' : '下') + ' ' + Math.abs(g).toFixed(1) + '%</span></li>';
    }).join('') + '</ul>';
    if(a.drivers && a.drivers.length){
      h += '<h4 class="an-h">金利・ニュースとの関係<span class="an-cnt">追い風 ' + cnt.tail + '・中立 ' + cnt.neutral + '・逆風 ' + cnt.head + '</span></h4>';
      h += '<ul class="an-drv">' + a.drivers.map(function(d){
        return '<li class="' + d.state + '"><div class="an-drv-top"><b>' + esc(d.name) + '</b><span class="mono">' + esc(d.value) + '</span><em>' + ST[d.state] + '</em></div><p>' + esc(d.why) + '</p></li>';
      }).join('') + '</ul>';
    }
    if(a.events && a.events.length){
      h += '<h4 class="an-h">最近あったこと</h4><ul class="an-ev">' + a.events.map(function(e){
        return '<li><span class="mono">' + esc(e.d) + '</span><span>' + esc(e.t) + '</span></li>';
      }).join('') + '</ul>';
    }
    return {html: h + '</div></details>', dirs: dirs};
  }

  function render(D){
    var rows = D.assets.map(function(a){ var r = row(a); r.a = a; return r; });
    var chg = rows.filter(function(r){ return r.a.prev && r.a.prev.long && r.a.prev.long !== r.dirs.long; });
    var lead = '<div class="an-long"><b class="an-long-h">長く持つ人へ</b>';
    if(chg.length){
      lead += '<p>長期の向きが変わったのは<strong>' + chg.length + 'つ</strong>です。</p><ul>' + chg.map(function(r){
        return '<li><button type="button" data-open="' + esc(r.a.key) + '"><b>' + esc(r.a.name) + '</b>'
          + '<span>' + DIR[r.a.prev.long].t + ' → ' + DIR[r.dirs.long].t + '</span><i>見る ›</i></button></li>';
      }).join('') + '</ul><p class="an-sub">ほかの' + (rows.length - chg.length) + 'つは、長期の向きが変わっていません。</p>';
    } else {
      lead += '<p>長期の向きが変わったものはありません。</p>';
    }
    lead += '</div>';
    var t = new Date(D.updated), when = isNaN(t) ? '' : (t.getMonth()+1) + '/' + t.getDate() + ' ' + t.getHours() + '時の値';
    box.innerHTML = lead
      + '<div class="an-head"><b>短期・中期・長期の向き' + (D.sample ? '<span class="tag-sample">見本</span>' : '') + '</b><span class="mon-time">' + when + '</span></div>'
      + '<p class="an-hint">押すと、理由が開きます。</p>'
      + rows.map(function(r){ return r.html; }).join('')
      + '<details class="fold an-rule"><summary>向きの決め方</summary><div class="in">'
      + '<ul class="an-rules">' + TERMS.map(function(t){
          return '<li><b>' + t.name + '</b><span>' + t.span + '</span><p>' + (t.lines.length === 1
            ? LN[t.lines[0]] + 'より' + NEAR + '％を超えて上なら上向き、下なら下向き。その間は横ばい。'
            : LN[t.lines[0]] + 'と' + LN[t.lines[1]] + 'の両方より上なら上向き、両方より下なら下向き。それ以外は横ばい。') + '</p></li>';
        }).join('') + '</ul>'
      + '<p class="an-note">値と線の位置だけで、全員に同じ結果を出しています。売買をすすめるものではありません。判断はご自身でお願いします。</p>'
      + (D.sample ? '<p class="an-note">' + esc(D.note || '') + '</p>' : '')
      + '</div></details>';
    box.addEventListener('click', function(e){
      var b = e.target.closest('[data-open]'); if(!b) return;
      var d = box.querySelector('.an-row[data-key="' + b.getAttribute('data-open') + '"]'); if(!d) return;
      d.open = true; d.scrollIntoView({behavior:'smooth', block:'start'});
    });
  }

  fetch(N + 'data/analysis.json?v=' + Date.now()).then(function(r){ if(!r.ok) throw 0; return r.json(); })
    .then(render)
    .catch(function(){ box.innerHTML = '<p class="an-note">市場分析を読み込めませんでした。少し待って、読み込み直してください。</p>'; });
})();
