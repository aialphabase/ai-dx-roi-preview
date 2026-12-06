/* ===== AIウェルネスクラブ app.js =====
   画面はURLハッシュで管理。オンボーディングは localStorage にフラグを持つ。
   ============================== */
(function () {
  "use strict";

  var STORE = {
    done: "awc_onboarding_done",
    name: "awc_name",
    goal: "awc_goal",
    level: "awc_level",
    optin: "notification_optin",
    streak: "streak_dates",
    lastNotify: "last_notification_date"
  };

  // ---- 質問送信エンドポイント ----
  // 鍵はクライアント側に埋め込まれる（静的PWAの制約）。サーバ側で
  // リダイレクト禁止・レート制限・origin チェックを併用すること。
  var QUESTION_API = {
    url: "https://aiwellness.biz/api/sentia-question.php",
    key: "T3Ml1ihTAehI60NKvxucFkWnmqEkWLbgtlMTh3BV8YE"
  };

  // オンボーディングの保存値を設計書のラベルへ変換する
  function levelLabel(v) {
    return v === "daily" ? "上級" : v === "some" ? "中級" : "初級";
  }
  function goalLabel(v) {
    return v === "20" ? "20分" : v === "10" ? "10分" : "5分";
  }

  var screens = {};
  document.querySelectorAll("[data-screen]").forEach(function (el) {
    screens[el.id] = el;
  });

  var toastTimer = null;

  function showToast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("is-show");
    }, 1800);
  }

  function show(id) {
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle("is-active", k === id);
    });
    window.scrollTo(0, 0);
  }

  function getHash() {
    return (location.hash || "").replace(/^#/, "");
  }

  function onboardingDone() {
    return localStorage.getItem(STORE.done) === "true";
  }

  // ---- 選択カード（Step2 / Step3 共通） ----
  function bindChoiceList(listId, storeKey, nextBtnId) {
    var list = document.getElementById(listId);
    var nextBtn = document.getElementById(nextBtnId);
    if (!list || !nextBtn) return;
    list.addEventListener("click", function (e) {
      var card = e.target.closest(".choice");
      if (!card) return;
      list.querySelectorAll(".choice").forEach(function (c) {
        c.classList.remove("is-selected");
        c.setAttribute("aria-checked", "false");
      });
      card.classList.add("is-selected");
      card.setAttribute("aria-checked", "true");
      if (storeKey) localStorage.setItem(storeKey, card.dataset.value);
      nextBtn.disabled = false;
    });
  }

  // ---- ルーティング ----
  function route() {
    // オンボーディング中はハッシュで画面を切り替えない（ステップは直接 show() で進む）
    if (!onboardingDone()) return;
    var h = getHash();
    switch (h) {
      case "home":
        renderHome();
        show("screen-home");
        break;
      case "question":
        show("screen-question");
        break;
      default:
        location.hash = "#home";
    }
  }

  // 名前がすでに敬称で終わっていれば重ねない
  function honorific(name) {
    if (!name) return "";
    if (/(さん|様|さま|ちゃん|くん|君)$/.test(name)) return name;
    return name + "さん";
  }

  function renderHome() {
    var name = localStorage.getItem(STORE.name) || "";
    var g = document.getElementById("home-greeting");
    g.textContent = name ? "こんにちは、" + honorific(name) : "こんにちは";
    var streak = updateStreak();
    var badge = document.getElementById("streak-badge");
    if (badge) badge.textContent = "🔥 " + streak + "日";
    renderReminderBtn();
    maybeNotify();
  }

  // ---- 今日の日付（YYYY-MM-DD、ローカル基準） ----
  function todayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return (
      d.getFullYear() +
      "-" + (m < 10 ? "0" + m : m) +
      "-" + (day < 10 ? "0" + day : day)
    );
  }

  // 2つの YYYY-MM-DD が連続日か
  function isConsecutive(a, b) {
    var da = new Date(a + "T00:00:00");
    var db = new Date(b + "T00:00:00");
    return (db - da) / 86400000 === 1;
  }

  // 最長連続日数
  function longestRun(dates) {
    if (!dates.length) return 0;
    var best = 1, cur = 1;
    for (var i = 1; i < dates.length; i++) {
      if (isConsecutive(dates[i - 1], dates[i])) {
        cur++;
        if (cur > best) best = cur;
      } else {
        cur = 1;
      }
    }
    return best;
  }

  // 今日を streak_dates に登録し、最長連続日数を返す
  function updateStreak() {
    var dates;
    try {
      dates = JSON.parse(localStorage.getItem(STORE.streak)) || [];
    } catch (e) {
      dates = [];
    }
    if (!Array.isArray(dates)) dates = [];
    var today = todayStr();
    if (dates.indexOf(today) === -1) {
      dates.push(today);
      dates.sort();
      localStorage.setItem(STORE.streak, JSON.stringify(dates));
    }
    return longestRun(dates);
  }

  // ---- リマインドオプトインボタン ----
  function renderReminderBtn() {
    var btn = document.getElementById("reminder-toggle");
    if (!btn) return;
    var on = localStorage.getItem(STORE.optin) === "true";
    btn.classList.toggle("is-on", on);
    btn.textContent = on ? "リマインド: ON" : "リマインドをONにする";
  }

  // ---- 通知トリガー（ホーム表示時・1日1回） ----
  function maybeNotify() {
    if (localStorage.getItem(STORE.optin) !== "true") return;
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    var today = todayStr();
    if (localStorage.getItem(STORE.lastNotify) === today) return;
    try {
      new Notification("今日のAIレッスン、やりましたか？");
      localStorage.setItem(STORE.lastNotify, today);
    } catch (e) {}
  }

  // ---- 初期化 ----
  function init() {
    // Step1: 名前
    var nameInput = document.getElementById("name-input");
    var ob1 = document.getElementById("ob1-next");
    nameInput.addEventListener("input", function () {
      ob1.disabled = nameInput.value.trim() === "";
    });
    ob1.addEventListener("click", function () {
      var v = nameInput.value.trim();
      if (!v) return;
      localStorage.setItem(STORE.name, v);
      show("screen-onboarding-2");
    });

    // Step2 / Step3
    bindChoiceList("goal-list", STORE.goal, "ob2-next");
    bindChoiceList("level-list", STORE.level, "ob3-next");

    document.getElementById("ob2-next").addEventListener("click", function () {
      show("screen-onboarding-3");
    });
    document.getElementById("ob3-next").addEventListener("click", function () {
      var name = localStorage.getItem(STORE.name) || "";
      document.getElementById("welcome-title").textContent =
        name ? "ようこそ、" + honorific(name) + "！" : "ようこそ！";
      show("screen-onboarding-done");
    });

    // 完了
    document.getElementById("ob-done").addEventListener("click", function () {
      localStorage.setItem(STORE.done, "true");
      location.hash = "#home";
    });

    // ホーム
    document.getElementById("lesson-do").addEventListener("click", function () {
      showToast("準備中です");
    });
    document.getElementById("go-question").addEventListener("click", function () {
      location.hash = "#question";
    });

    // リマインドオプトイン
    var reminderBtn = document.getElementById("reminder-toggle");
    if (reminderBtn) {
      reminderBtn.addEventListener("click", function () {
        if (localStorage.getItem(STORE.optin) === "true") {
          renderReminderBtn();
          return;
        }
        if (typeof Notification === "undefined") {
          showToast("この端末では通知を使えません");
          return;
        }
        Notification.requestPermission().then(function (perm) {
          if (perm === "granted") {
            localStorage.setItem(STORE.optin, "true");
            renderReminderBtn();
            showToast("リマインドをONにしました");
          } else {
            showToast("通知が許可されませんでした");
          }
        });
      });
    }


    // A receipt belongs to this browser, not to a name or a guessable user number.
    var receiptStore = "awc_question_receipts_v1";
    var pendingReceipt = null, pendingQuestion = null;
    function receipts() {
      try { return JSON.parse(localStorage.getItem(receiptStore) || "[]").filter(function (v) { return /^[a-f0-9]{64}$/.test(v); }); }
      catch (_) { return []; }
    }
    function questionFetch(data, signal) {
      return fetch(QUESTION_API.url, {
        method: "POST",
        headers: {"Content-Type": "application/json", "Authorization": "Bearer " + QUESTION_API.key},
        body: JSON.stringify(data), redirect: "error", signal: signal, cache: "no-store"
      }).then(function (res) {
        if (!res.ok) throw new Error("question-request-failed");
        return res.json();
      });
    }
    var answersButton = document.createElement("button");
    answersButton.type = "button";
    answersButton.className = "btn btn-outline btn-block";
    answersButton.textContent = "質問への回答を見る";
    var answerPanel = document.createElement("div");
    answerPanel.className = "card";
    answerPanel.hidden = true;
    answerPanel.setAttribute("aria-live", "polite");
    answerPanel.style.overflowWrap = "anywhere";
    document.getElementById("go-question").after(answersButton, answerPanel);
    answersButton.addEventListener("click", function () {
      answerPanel.hidden = false;
      var codes = receipts();
      if (!codes.length) {
        answerPanel.textContent = "この端末から送った質問はまだありません。";
        return;
      }
      answersButton.disabled = true;
      answerPanel.textContent = "回答を確認しています…";
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      questionFetch({receipts: codes.slice(0, 20)}, ctrl.signal)
        .then(function (result) {
          if (result.status !== "ok" || !Array.isArray(result.items)) throw new Error("bad-response");
          answerPanel.textContent = "";
          if (!result.items.length) answerPanel.textContent = "受付済みの質問はまだありません。";
          result.items.forEach(function (item) {
            var block = document.createElement("article");
            var title = document.createElement("h3"), body = document.createElement("p");
            title.textContent = item.question;
            body.textContent = item.answer === null ? "受付済み。回答は翌日以降にこちらで確認できます。" : item.answer;
            body.style.whiteSpace = "pre-wrap";
            block.append(title, body);
            answerPanel.append(block);
          });
          if (codes.length > 20) {
            var note = document.createElement("small");
            note.textContent = "最近の20件を表示しています。";
            answerPanel.append(note);
          }
        }).catch(function () {
          answerPanel.textContent = "回答を確認できませんでした。しばらくしてから、もう一度お試しください。";
        }).finally(function () { clearTimeout(timer); answersButton.disabled = false; });
    });

    // 質問
    document.getElementById("back-home").addEventListener("click", function () {
      location.hash = "#home";
    });
    var sendBtn = document.getElementById("question-send");
    sendBtn.addEventListener("click", function () {
      var input = document.getElementById("question-input");
      var q = (input.value || "").trim();
      if (!q) {
        showToast("質問を入力してください");
        return;
      }
      try {
        if (!pendingReceipt || pendingQuestion !== q) {
          pendingReceipt = Array.from(crypto.getRandomValues(new Uint8Array(32)), function (v) {
            return v.toString(16).padStart(2, "0");
          }).join("");
          pendingQuestion = q;
        }
        localStorage.setItem(receiptStore, JSON.stringify([pendingReceipt].concat(receipts().filter(function (v) { return v !== pendingReceipt; }))));
      } catch (_) {
        showToast("この端末に受付情報を保存できません。ブラウザーの設定をご確認ください。");
        return;
      }
      var payload = {
        receipt: pendingReceipt,
        name: localStorage.getItem(STORE.name) || "",
        question: q,
        level: levelLabel(localStorage.getItem(STORE.level)),
        goal: goalLabel(localStorage.getItem(STORE.goal)),
        timestamp: new Date().toISOString()
      };
      var oldLabel = sendBtn.textContent;
      sendBtn.disabled = true;
      sendBtn.textContent = "送信中…";
      var ctrl = new AbortController();
      var timer = setTimeout(function () {
        ctrl.abort();
      }, 10000);
      questionFetch(payload, ctrl.signal)
        .then(function (result) {
          if (result.status !== "ok" || !result.id) throw new Error("not accepted");
          pendingReceipt = null;
          pendingQuestion = null;
          input.value = "";
          answerPanel.hidden = true;
          showToast("リクエストを受け付けました。回答は翌日以降にアプリで確認できます。");
          location.hash = "#home";
        })
        .catch(function () {
          showToast("送信に失敗しました。後でもう一度お試しください。");
        })
        .then(function () {
          clearTimeout(timer);
          sendBtn.disabled = false;
          sendBtn.textContent = oldLabel;
        });
    });

    window.addEventListener("hashchange", route);

    // 起動時
    if (!onboardingDone()) {
      show("screen-onboarding-1");
    } else {
      route();
    }

    // Service Worker
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
