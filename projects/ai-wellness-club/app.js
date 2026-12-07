/* ===== AIウェルネスクラブ app.js =====
   画面はURLハッシュで管理。オンボーディングは localStorage にフラグを持つ。
   SQLite API（sentia-club.php）に接続。サーバー鍵は使わず、
   サーバー側の Origin 許可リスト（https://aialphabase.github.io）で認証する。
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
    lastNotify: "last_notification_date",
    userId: "awc_user_id",
    deviceToken: "awc_device_token"
  };

  // ---- 新API（SQLite / sentia-club.php）----
  // 固定URL。鍵は埋め込まない。ブラウザが GitHub Pages の Origin を自動送信し、
  // サーバー側の許可リストで認証される。
  var CLUB_API = {
    base: "https://aiwellness.biz/api/sentia-club.php"
  };

  // ---- 旧API（sentia-question.php）: 後方互換フォールバック用 ----
  // 新APIが使えないときだけ使う。鍵は静的PWAの制約上クライアント側に置く。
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
  // レベルをAPI語彙へ（beginner / intermediate / advanced）
  function levelToApi(v) {
    return v === "daily" ? "advanced" : v === "some" ? "intermediate" : "beginner";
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

  // ===== 新API 通信ヘルパ =====
  // 10秒タイムアウト・リダイレクト禁止。Authorization は device_token があれば付与。
  function clubFetch(action, opts) {
    opts = opts || {};
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    var headers = { "Content-Type": "application/json" };
    var token = localStorage.getItem(STORE.deviceToken);
    if (opts.auth !== false && token) {
      headers["Authorization"] = "Bearer " + token;
    }
    var init = {
      method: opts.method || "GET",
      headers: headers,
      redirect: "manual",
      signal: ctrl.signal
    };
    if (opts.body) init.body = JSON.stringify(opts.body);
    return fetch(CLUB_API.base + "?action=" + encodeURIComponent(action), init)
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { status: res.status, data: data };
        });
      })
      .finally(function () { clearTimeout(timer); });
  }

  // 32桁小文字hexの request_id を生成（submit の冪等キー）
  function newRequestId() {
    var b = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(b);
    } else {
      for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    }
    var s = "";
    for (var j = 0; j < 16; j++) s += ("0" + b[j].toString(16)).slice(-2);
    return s;
  }

  // register を呼び user_id / device_token を保存。成功で device_token を返す。
  function registerUser() {
    var body = {
      name: localStorage.getItem(STORE.name) || "",
      goal: goalLabel(localStorage.getItem(STORE.goal)),
      level: levelToApi(localStorage.getItem(STORE.level))
    };
    return clubFetch("register", { method: "POST", body: body, auth: false })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300 && r.data && r.data.status === "ok" && r.data.device_token) {
          localStorage.setItem(STORE.userId, r.data.user_id || "");
          localStorage.setItem(STORE.deviceToken, r.data.device_token);
          return r.data.device_token;
        }
        throw new Error("register_failed");
      });
  }

  // device_token があれば返し、無ければ register を再実行して確保する。
  function ensureToken() {
    var token = localStorage.getItem(STORE.deviceToken);
    if (token) return Promise.resolve(token);
    return registerUser();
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
    // streak はローカル値で即時表示し、APIが返れば上書き
    var streak = updateStreak();
    setStreakBadge(streak);
    renderReminderBtn();
    maybeNotify();
    loadLesson();
  }

  function setStreakBadge(n) {
    var badge = document.getElementById("streak-badge");
    if (badge) badge.textContent = "🔥 " + n + "日";
  }

  // 今日のレッスンをAPIから取得して反映。失敗時は「準備中」表示を維持。
  function loadLesson() {
    var textEl = document.getElementById("lesson-text");
    var answerBox = document.getElementById("lesson-answer");
    var answerText = document.getElementById("lesson-answer-text");
    var doBtn = document.getElementById("lesson-do");
    var doneBtn = document.getElementById("lesson-done");
    // 取得中は現状（準備中）を維持。回答・やった！は隠す
    if (answerBox) answerBox.hidden = true;
    if (doneBtn) doneBtn.hidden = true;

    ensureToken()
      .then(function () { return clubFetch("lesson", { method: "GET" }); })
      .then(function (r) {
        if (!(r.status >= 200 && r.status < 300 && r.data && r.data.status === "ok")) {
          throw new Error("lesson_failed");
        }
        var d = r.data;
        // streak / date を反映
        if (typeof d.streak === "number") setStreakBadge(d.streak);
        if (d.lesson) {
          if (textEl) textEl.textContent = d.lesson;
          if (doBtn) doBtn.hidden = false;
          // 回答があれば「やる」で開けるようにする
          if (answerText) answerText.textContent = d.answer || "";
          if (d.answer && answerBox) answerBox.dataset.hasanswer = "1";
          if (doneBtn) doneBtn.hidden = false;
        } else {
          // レッスン未設定 → 準備中表示
          if (textEl) textEl.textContent = "カリキュラム準備中。まもなく始められます。";
          if (doBtn) doBtn.hidden = false;
        }
      })
      .catch(function () {
        // オフライン / APIエラー → 準備中にフォールバック
        if (textEl) textEl.textContent = "カリキュラム準備中。まもなく始められます。";
        if (answerBox) answerBox.hidden = true;
        if (doneBtn) doneBtn.hidden = true;
      });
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

  // 今日を streak_dates に登録し、最長連続日数を返す（ローカルフォールバック）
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

  // ---- 「やった！」→ POST streak、streak をAPIから取得して反映 ----
  function markDone(btn) {
    var oldLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = "送信中…";
    ensureToken()
      .then(function () { return clubFetch("streak", { method: "POST", body: {} }); })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300 && r.data && r.data.status === "ok") {
          if (typeof r.data.streak === "number") setStreakBadge(r.data.streak);
          showToast("やった！連続 " + (typeof r.data.streak === "number" ? r.data.streak : "") + "日");
          btn.textContent = "やりとげました";
        } else {
          throw new Error("streak_failed");
        }
      })
      .catch(function () {
        // API失敗 → ローカルstreakで反映（既存データは消さない）
        var local = updateStreak();
        setStreakBadge(local);
        showToast("やった！");
        btn.textContent = oldLabel;
        btn.disabled = false;
      });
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

  // ---- 旧API（sentia-question.php）へのフォールバック送信 ----
  function submitLegacy(payload) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    return fetch(QUESTION_API.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + QUESTION_API.key
      },
      body: JSON.stringify(payload),
      redirect: "manual",
      signal: ctrl.signal
    }).finally(function () { clearTimeout(timer); });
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

    // 完了：ここで register を呼び user_id / device_token を保存する。
    // 失敗しても画面遷移は止めない（home で再試行＝ensureToken）。
    document.getElementById("ob-done").addEventListener("click", function () {
      localStorage.setItem(STORE.done, "true");
      registerUser().catch(function () { /* 未登録でも home で再試行 */ });
      location.hash = "#home";
    });

    // ホーム
    document.getElementById("lesson-do").addEventListener("click", function () {
      var answerBox = document.getElementById("lesson-answer");
      var answerText = document.getElementById("lesson-answer-text");
      var doneBtn = document.getElementById("lesson-done");
      if (answerBox && answerBox.dataset.hasanswer === "1" && answerText && answerText.textContent) {
        answerBox.hidden = false; // 回答を開く
        if (doneBtn) doneBtn.hidden = false;
      } else {
        showToast("準備中です");
      }
    });
    var doneBtn = document.getElementById("lesson-done");
    if (doneBtn) {
      doneBtn.addEventListener("click", function () { markDone(doneBtn); });
    }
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
      var oldLabel = sendBtn.textContent;
      sendBtn.disabled = true;
      sendBtn.textContent = "送信中…";

      // 旧APIペイロード（フォールバック用）
      var legacyPayload = {
        name: localStorage.getItem(STORE.name) || "",
        question: q,
        level: levelLabel(localStorage.getItem(STORE.level)),
        goal: goalLabel(localStorage.getItem(STORE.goal)),
        timestamp: new Date().toISOString()
      };

      function onOk() {
        input.value = "";
        showToast("受け取りました。明日届きます。");
        location.hash = "#home";
      }
      function onFail() {
        showToast("送信に失敗しました。後でもう一度お試しください。");
      }
      function restore() {
        sendBtn.disabled = false;
        sendBtn.textContent = oldLabel;
      }

      // 新API submit → 失敗時だけ旧APIへフォールバック
      ensureToken()
        .then(function () {
          return clubFetch("submit", {
            method: "POST",
            body: { question: q, request_id: newRequestId() }
          });
        })
        .then(function (r) {
          if (r.status >= 200 && r.status < 300 && r.data && r.data.status === "ok") {
            onOk();
          } else {
            // 新APIがエラー → 旧APIで再試行（後方互換）
            return submitLegacy(legacyPayload).then(function (res2) {
              if (res2.status >= 200 && res2.status < 300) onOk();
              else onFail();
            });
          }
        })
        .catch(function () {
          // 通信エラー → 旧APIで再試行（後方互換）
          submitLegacy(legacyPayload)
            .then(function (res2) {
              if (res2.status >= 200 && res2.status < 300) onOk();
              else onFail();
            })
            .catch(onFail);
        })
        .then(restore);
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
