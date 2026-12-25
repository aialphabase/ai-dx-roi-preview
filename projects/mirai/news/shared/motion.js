/* 小さな動き（動きあり版だけ）。中身の描画には手を入れず、画面の上から足すだけ */
(function(){
  function q(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function closest(t, s){ return t && t.closest ? t.closest(s) : null; }

  /* 08 スケルトンスクリーン: 「読み込み中…」を骨組みに置き換える（中身が届くと自動で入れ替わる） */
  q('p.err').forEach(function(p){
    if(p.textContent.indexOf('読み込み中') < 0) return;
    var d = document.createElement('div'); d.className = 'sk'; d.setAttribute('aria-label', '読み込み中');
    d.innerHTML = '<i class="img"></i><i class="h"></i><i class="l"></i><i class="l"></i><i class="l s"></i>';
    p.parentNode.replaceChild(d, p);
  });

  /* 10 リップル */
  var RIP = '.mn-btn,.btn,.opt,.back button,.jump a,.backnow button,details.fold > summary';
  document.addEventListener('pointerdown', function(e){
    var h = closest(e.target, RIP); if(!h) return;
    h.classList.add('rip-host');
    var r = h.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    var s = document.createElement('span'); s.className = 'rip';
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left - size / 2) + 'px';
    s.style.top = (e.clientY - r.top - size / 2) + 'px';
    h.appendChild(s);
    setTimeout(function(){ if(s.parentNode) s.parentNode.removeChild(s); }, 600);
  }, {passive:true});

  /* 09 トースト通知 */
  var toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status');
  document.body.appendChild(toastEl);
  var toastT = 0;
  function toast(msg){
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function(){ toastEl.classList.remove('on'); }, 2200);
  }

  /* 13 通知バッジ: アンケートにまだ答えていない間、「見立て」に印を付ける */
  var pollKey = null;
  function badge(){
    var voted = true;
    try{ voted = !pollKey || !!localStorage.getItem(pollKey); }catch(e){}
    q('[data-go="story"], [data-badge="poll"], .jump a[href="#s-story"]').forEach(function(b){ b.classList.toggle('has-badge', !voted); });
  }
  document.addEventListener('mn:data', function(e){
    if(e.detail.kind === 'weekly' && e.detail.data.poll){
      pollKey = 'mirai_poll_' + e.detail.data.poll.id; badge();
      /* 05 チェックアニメ用の印を各選択肢に足す */
      setTimeout(function(){ q('#pollBody .opt').forEach(function(o){
        if(!o.querySelector('.ck')) o.insertAdjacentHTML('beforeend', '<svg class="ck" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 11.5l4 4 8-9"/></svg>');
      }); }, 0);
    }
  });

  document.addEventListener('click', function(e){
    var o = closest(e.target, '#pollBody .opt');
    if(o){ var n = o.querySelector('.n'); toast(o.getAttribute('data-key') + '（' + (n ? n.textContent : '') + '）を選びました'); setTimeout(badge, 0); return; }
    var b = closest(e.target, '#backList button');
    if(b){ var d = b.querySelector('.d'); toast((d ? d.textContent.replace(/\s*最新$/, '') : '') + 'のニュースを表示しました'); return; }
    if(closest(e.target, '#backNowBtn')){ toast('最新のニュースに戻りました'); return; }
    /* 15 ボトムシート: 画像を別の画面に飛ばさず、下からのシートで見る */
    var f = closest(e.target, 'a.figure');
    if(f){ e.preventDefault(); openSheet(f.getAttribute('href'), (f.querySelector('img') || {}).alt || ''); }
  });

  var sheet = null;
  function openSheet(src, title){
    if(!sheet){
      sheet = document.createElement('div');
      sheet.innerHTML = '<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>'
        + '<div class="bar"><b></b><button type="button">閉じる</button></div><div class="tip">指で動かすと、すみずみまで見られます</div><div class="pane"><img alt=""></div></div>';
      document.body.appendChild(sheet);
      sheet.querySelector('.sheet-bg').addEventListener('click', closeSheet);
      sheet.querySelector('button').addEventListener('click', closeSheet);
      document.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeSheet(); });
    }
    var img = sheet.querySelector('img'), pane = sheet.querySelector('.pane');
    sheet.querySelector('b').textContent = title;
    img.onload = function(){
      /* 横長の画像は文字が読める大きさまで広げ、横に動かして見る。縦長は幅いっぱい */
      var wide = img.naturalWidth > img.naturalHeight;
      img.style.width = wide ? Math.max(pane.clientWidth, Math.min(img.naturalWidth, pane.clientWidth * 2.4)) + 'px' : '100%';
      pane.scrollTop = 0; pane.scrollLeft = 0;
    };
    img.src = src;
    requestAnimationFrame(function(){ document.body.classList.add('sheet-on'); });
  }
  function closeSheet(){ document.body.classList.remove('sheet-on'); }
})();
