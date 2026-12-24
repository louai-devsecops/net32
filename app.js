/* ============================================================
   أكاديمية IPv4
   app.js — التوجيه، المؤقّت الرملي، محرّك التمارين، التخزين
   يعمل محليًا على file:// بلا أي مكتبات خارجية.
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- ثوابت ---------------- */

  const KEY = 'netacademy.v1';
  const LANG_KEY = 'net32_lang';
  const MASTERY = 80; // نسبة النجاح في الدرس
  const SUBJECT_DE = 'Netzwerkinfrastruktur';

  function loadLang() {
    try {
      return localStorage.getItem(LANG_KEY) === 'de' ? 'de' : 'ar';
    } catch (e) {
      return 'ar';
    }
  }

  var lang = loadLang();

  /* الترجمة المصغّرة: L('عربي', 'Deutsch') */
  function L(ar, de) { return lang === 'de' ? de : ar; }

  function dirAttr(contentLang) {
    return contentLang === 'ar' ? ' dir="rtl" lang="ar"' : '';
  }

  function getDeUnit(num) {
    var list = window.CURRICULUM_DE || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].unit === num) return list[i];
    }
    return null;
  }

  function isUnitTranslated(num) {
    return !!getDeUnit(num);
  }

  /* أسماء الوحدات بالألمانية (الوحدات 1–9 غير مترجمة بعد) */
  var UNIT_DE = {
    0: { title: 'Rechenwerkzeuge', subtitle: 'Bit · Binär · Zweierpotenzen · AND' },
    1: { title: 'Grundlagen der Netzwerke', subtitle: 'Adressen · Unicast/Broadcast/Multicast · Geräte' },
    2: { title: 'OSI-Modell', subtitle: 'Die sieben Schichten · PDU · Encapsulation' },
    3: { title: 'TCP/IP-Modell', subtitle: '4 Schichten · Vergleich mit OSI · Der Weg der Daten' },
    4: { title: 'IPv4: Aufbau und Klassen', subtitle: '32 Bit · Network-/Host-Teil · A/B/C/D/E' },
    5: { title: 'Subnetzmaske und CIDR', subtitle: 'Maske · Prefix /n · Anzahl der Hosts' },
    6: { title: 'Netzwerk- und Broadcast-Adresse', subtitle: 'AND · Network · Broadcast · Range · Gateway' },
    7: { title: 'Private und besondere Adressen', subtitle: 'RFC1918 · APIPA · Loopback · Multicast · Broadcast' },
    8: { title: 'FLSM — gleichmäßige Aufteilung', subtitle: 'Geliehene Bits · aus Netzanzahl · aus Hostanzahl' },
    9: { title: 'VLSM und Design', subtitle: 'Unterschiedliche Größen · wann man es nutzt · Adressplan' }
  };

  /* ---------------- البصمة (branding.js) ---------------- */

  const BRAND = (window.BRANDING && typeof window.BRANDING === 'object') ? window.BRANDING : {};
  const APP_NAME = {
    ar: (BRAND.app && BRAND.app.ar) || 'شبكة',
    en: (BRAND.app && BRAND.app.en) || ''
  };
  const SUBJECT = {
    ar: (BRAND.subject && BRAND.subject.ar) || 'البنية التحتية للشبكات',
    fr: (BRAND.subject && BRAND.subject.fr) || 'Infrastructure Réseau'
  };
  const APP_TITLE = APP_NAME.ar + ' — ' + SUBJECT.ar + (SUBJECT.fr ? ' · ' + SUBJECT.fr : '');
  const APP_TITLE_DE = APP_NAME.ar + ' — ' + SUBJECT_DE + (SUBJECT.fr ? ' · ' + SUBJECT.fr : '');

  function appTitle() { return lang === 'de' ? APP_TITLE_DE : APP_TITLE; }
  function subjectName() { return lang === 'de' ? SUBJECT_DE : SUBJECT.ar; }

  function brandValue(x) {
    if (!x) return '';
    if (lang === 'de') {
      if (typeof x === 'string') return x.trim();
      return String(x.en || x.ar || x.fr || '').trim();
    }
    return label(x);
  }

  function label(x) {
    if (!x) return '';
    if (typeof x === 'string') return x.trim();
    var parts = [];
    [x.ar, x.en, x.fr].forEach(function (v) {
      if (v && String(v).trim()) parts.push(String(v).trim());
    });
    return parts.join(' — ');
  }

  const UNITS = (window.CURRICULUM || []).slice().sort((a, b) => a.unit - b.unit);
  const ALL = [];
  UNITS.forEach(function (u) {
    u.lessons.forEach(function (l) { ALL.push({ unit: u, lesson: l }); });
  });
  const TOTAL = ALL.length;

  const DEFAULT_STATE = {
    version: 1,
    theme: 'dark',
    settings: { lessonMinutes: 15, pomodoroWork: 25, pomodoroBreak: 5, sound: true },
    progress: { lessons: {}, drillsTotal: 0, drillsCorrect: 0 },
    notebook: [],
    stats: { seconds: 0, days: {}, sessions: 0 },
    timer: null
  };

  /* ---------------- أدوات ---------------- */

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Markdown مصغّر: **عريض** · `كود` · *مائل* */
  function md(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return (h > 0 ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function fmtDur(sec) {
    sec = Math.round(sec || 0);
    var h = Math.floor(sec / 3600);
    var m = Math.round((sec % 3600) / 60);
    if (lang === 'de') {
      if (h && m) return h + ' Std. ' + m + ' Min.';
      if (h) return h + ' Std.';
      if (m) return m + ' Min.';
      return sec + ' Sek.';
    }
    if (h && m) return h + ' س ' + m + ' د';
    if (h) return h + ' س';
    if (m) return m + ' د';
    return sec + ' ث';
  }

  function dayKey(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dd;
  }

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function norm(v) {
    var s = String(v == null ? '' : v);
    s = s.replace(/[٠-٩]/g, function (d) { return String(AR_DIGITS.indexOf(d)); });
    s = s.replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
    s = s.trim().toLowerCase();
    s = s.replace(/[،,؛;]+$/, '');
    s = s.replace(/\.$/, '');
    s = s.replace(/\s+/g, ' ');
    return s;
  }

  /* ---------------- الحالة ---------------- */

  function loadState() {
    var base = JSON.parse(JSON.stringify(DEFAULT_STATE));
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var s = JSON.parse(raw) || {};
      return {
        version: 1,
        theme: s.theme === 'light' ? 'light' : 'dark',
        settings: Object.assign(base.settings, s.settings || {}),
        progress: {
          lessons: (s.progress && s.progress.lessons) || {},
          drillsTotal: (s.progress && s.progress.drillsTotal) || 0,
          drillsCorrect: (s.progress && s.progress.drillsCorrect) || 0
        },
        notebook: Array.isArray(s.notebook) ? s.notebook : [],
        stats: {
          seconds: (s.stats && s.stats.seconds) || 0,
          days: (s.stats && s.stats.days) || {},
          sessions: (s.stats && s.stats.sessions) || 0
        },
        timer: s.timer || null
      };
    } catch (e) {
      return base;
    }
  }

  var state = loadState();
  var saveWarned = false;

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      if (!saveWarned) {
        saveWarned = true;
        toast(L('⚠️ تعذّر حفظ التقدّم في المتصفح — استعمل «تصدير» للاحتياط',
          '⚠️ Fortschritt konnte nicht im Browser gespeichert werden – nutze „Exportieren“ als Sicherung'));
      }
    }
  }

  function isDone(id) {
    var p = state.progress.lessons[id];
    return !!(p && p.done);
  }

  function doneCount() {
    return ALL.filter(function (x) { return isDone(x.lesson.id); }).length;
  }

  function localizedLesson(unitNum, l) {
    if (lang === 'de') {
      var du = getDeUnit(unitNum);
      if (du && Array.isArray(du.lessons)) {
        for (var i = 0; i < du.lessons.length; i++) {
          if (du.lessons[i] && du.lessons[i].id === l.id) {
            return { lesson: du.lessons[i], contentLang: 'de', translated: true };
          }
        }
      }
    }
    return { lesson: l, contentLang: 'ar', translated: false };
  }

  function findLesson(id) {
    for (var i = 0; i < ALL.length; i++) {
      if (ALL[i].lesson.id === id) {
        var loc = localizedLesson(ALL[i].unit.unit, ALL[i].lesson);
        return {
          unit: ALL[i].unit,
          lesson: loc.lesson,
          original: ALL[i].lesson,
          contentLang: loc.contentLang,
          translated: loc.translated
        };
      }
    }
    return null;
  }

  function unitTitle(u) {
    if (lang === 'de') {
      var du = getDeUnit(u.unit);
      if (du && du.title) return du.title;
      if (UNIT_DE[u.unit] && UNIT_DE[u.unit].title) return UNIT_DE[u.unit].title;
    }
    return u.title;
  }

  function unitSubtitle(u) {
    if (lang === 'de') {
      var du = getDeUnit(u.unit);
      if (du && du.subtitle) return du.subtitle;
      if (UNIT_DE[u.unit] && UNIT_DE[u.unit].subtitle) return UNIT_DE[u.unit].subtitle;
    }
    return u.subtitle;
  }

  function nextIncompleteId() {
    for (var i = 0; i < ALL.length; i++) if (!isDone(ALL[i].lesson.id)) return ALL[i].lesson.id;
    return ALL.length ? ALL[0].lesson.id : null;
  }

  function nextLessonId(from) {
    var idx = -1;
    for (var i = 0; i < ALL.length; i++) if (ALL[i].lesson.id === from) { idx = i; break; }
    for (var j = idx + 1; j < ALL.length; j++) if (!isDone(ALL[j].lesson.id)) return ALL[j].lesson.id;
    for (var k = idx + 1; k < ALL.length; k++) return ALL[k].lesson.id;
    return null;
  }

  /* ---------------- التوست ---------------- */

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3600);
  }

  /* ---------------- الصوت ---------------- */

  var audioCtx = null;
  function beep() {
    if (!state.settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime;
      [0, 0.18, 0.36].forEach(function (off, i) {
        var o = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.value = i === 2 ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t + off);
        g.gain.exponentialRampToValueAtTime(0.22, t + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.18);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(t + off);
        o.stop(t + off + 0.22);
      });
    } catch (e) { /* الصوت اختياري */ }
  }

  /* ---------------- المؤقّت الرملي ---------------- */

  var Timer = {
    st: null,
    lastSave: 0,

    init: function () {
      if (state.timer && typeof state.timer.remaining === 'number' && typeof state.timer.total === 'number') {
        this.st = state.timer;
      } else {
        this.st = this.fresh('lesson');
      }
      state.timer = this.st;

      if (this.st.running && this.st.endAt) {
        var rem = Math.round((this.st.endAt - Date.now()) / 1000);
        if (rem <= 0) { this.st.remaining = 0; this.st.running = false; }
        else this.st.remaining = rem;
      }

      var self = this;
      setInterval(function () { self.tick(); }, 1000);
      this.paint();
    },

    fresh: function (mode) {
      var mins = mode === 'pomodoro' ? state.settings.pomodoroWork : state.settings.lessonMinutes;
      return { mode: mode, phase: 'work', total: mins * 60, remaining: mins * 60, endAt: 0, running: false };
    },

    toggle: function () {
      var st = this.st;
      if (st.running) { this.pause(); return; }
      if (st.remaining <= 0) st.remaining = st.total;
      st.endAt = Date.now() + st.remaining * 1000;
      st.running = true;
      save();
      this.paint();
    },

    pause: function () {
      var st = this.st;
      if (!st.running) return;
      st.remaining = Math.max(0, Math.round((st.endAt - Date.now()) / 1000));
      st.running = false;
      save();
      this.paint();
    },

    reset: function () {
      var st = this.st;
      st.running = false;
      st.remaining = st.total;
      st.endAt = 0;
      save();
      this.paint();
    },

    setMode: function (mode) {
      this.st = state.timer = this.fresh(mode);
      save();
      this.paint();
    },

    tick: function () {
      var st = this.st;
      if (st.running) {
        var rem = Math.max(0, Math.round((st.endAt - Date.now()) / 1000));
        if (rem < st.remaining) {
          this.addSeconds(st.remaining - rem);
          st.remaining = rem;
        }
        if (rem <= 0) this.complete();
        else if (Date.now() - this.lastSave > 10000) { this.lastSave = Date.now(); save(); }
      }
      this.paint();
    },

    addSeconds: function (n) {
      if (!n || n < 0) return;
      state.stats.seconds += n;
      var k = dayKey(new Date());
      state.stats.days[k] = (state.stats.days[k] || 0) + n;
    },

    complete: function () {
      var st = this.st;
      st.running = false;
      st.remaining = 0;
      state.stats.sessions = (state.stats.sessions || 0) + 1;
      save();
      beep();

      if (st.mode === 'pomodoro') {
        var nextPhase = st.phase === 'work' ? 'break' : 'work';
        toast(nextPhase === 'break'
          ? L('✅ انتهت جلسة العمل — خذ راحة قصيرة', '✅ Arbeitseinheit beendet – gönn dir eine kurze Pause')
          : L('☕ انتهت الراحة — ابدأ جلسة عمل جديدة', '☕ Pause beendet – starte eine neue Arbeitseinheit'));
        st.phase = nextPhase;
        st.total = (nextPhase === 'work' ? state.settings.pomodoroWork : state.settings.pomodoroBreak) * 60;
        st.remaining = st.total;
        st.endAt = 0;
      } else {
        toast(L('⏳ انتهى وقت الدرس — انتقل إلى التمارين', '⏳ Lernzeit beendet – gehe zu den Übungen'));
      }
      save();
      this.paint();
    },

    label: function () {
      var st = this.st;
      if (st.mode === 'pomodoro') {
        return st.phase === 'work'
          ? L('جلسة عمل — ' + state.settings.pomodoroWork + ' دقيقة', 'Arbeitseinheit – ' + state.settings.pomodoroWork + ' Minuten')
          : L('راحة — ' + state.settings.pomodoroBreak + ' دقائق', 'Pause – ' + state.settings.pomodoroBreak + ' Minuten');
      }
      return L('مؤقّت الدرس — ' + state.settings.lessonMinutes + ' دقيقة', 'Lerntimer – ' + state.settings.lessonMinutes + ' Minuten');
    },

    paint: function () {
      var st = this.st;
      if (!st) return;

      $$('[data-t="time"]').forEach(function (e) { e.textContent = fmtTime(st.remaining); });
      $$('[data-t="phase"]').forEach(function (e) { e.textContent = Timer.label(); });
      $$('[data-t="start"]').forEach(function (b) { b.textContent = st.running ? L('إيقاف مؤقت', 'Pausieren') : L('تشغيل', 'Starten'); });
      $$('.timer-panel [data-mode]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.mode === st.mode);
      });

      var frac = st.total > 0 ? clamp(st.remaining / st.total, 0, 1) : 0;
      var el = 1 - frac;
      $$('[data-t="sandTop"]').forEach(function (r) {
        r.setAttribute('y', String(10 + 86 * (1 - frac)));
        r.setAttribute('height', String(86 * frac));
      });
      $$('[data-t="sandBottom"]').forEach(function (r) {
        r.setAttribute('y', String(190 - 86 * el));
        r.setAttribute('height', String(86 * el));
      });
      $$('[data-t="stream"]').forEach(function (l) {
        l.style.opacity = st.running && st.remaining > 0 ? '1' : '0';
      });

      var chip = $('#timerChip');
      if (chip) {
        var active = st.running || st.remaining !== st.total || st.remaining === 0;
        chip.hidden = !active;
        chip.classList.toggle('running', st.running);
      }

      if (st.running) document.title = fmtTime(st.remaining) + ' · ' + APP_NAME.ar;
      else document.title = appTitle();
    }
  };

  function hourglass() {
    return '' +
      '<svg class="hg" viewBox="0 0 120 200" aria-hidden="true">' +
      '<defs>' +
      '<clipPath id="hgTop"><polygon points="16,10 104,10 60,96"/></clipPath>' +
      '<clipPath id="hgBottom"><polygon points="60,104 104,190 16,190"/></clipPath>' +
      '</defs>' +
      '<line class="hg-cap" x1="8" y1="10" x2="112" y2="10"/>' +
      '<line class="hg-cap" x1="8" y1="190" x2="112" y2="190"/>' +
      '<polygon class="hg-outline" points="16,10 104,10 60,96"/>' +
      '<polygon class="hg-outline" points="60,104 104,190 16,190"/>' +
      '<rect class="hg-sand" data-t="sandTop" x="0" y="10" width="120" height="86" clip-path="url(#hgTop)"/>' +
      '<rect class="hg-sand" data-t="sandBottom" x="0" y="190" width="120" height="0" clip-path="url(#hgBottom)"/>' +
      '<line class="hg-stream" data-t="stream" x1="60" y1="96" x2="60" y2="104"/>' +
      '</svg>';
  }

  function timerPanel(small) {
    var st = Timer.st;
    return '' +
      '<div class="timer-panel' + (small ? ' small' : '') + '">' +
      hourglass() +
      '<div class="timer-body">' +
      '<div class="timer-mode">' +
      '<button type="button" data-mode="lesson" class="' + (st.mode === 'lesson' ? 'on' : '') + '">' +
      L('درس ' + state.settings.lessonMinutes + ' د', 'Lektion ' + state.settings.lessonMinutes + ' Min.') + '</button>' +
      '<button type="button" data-mode="pomodoro" class="' + (st.mode === 'pomodoro' ? 'on' : '') + '">Pomodoro ' + state.settings.pomodoroWork + '/' + state.settings.pomodoroBreak + '</button>' +
      '</div>' +
      '<div class="timer-time" data-t="time">' + fmtTime(st.remaining) + '</div>' +
      '<div class="timer-sub" data-t="phase">' + esc(Timer.label()) + '</div>' +
      '<div class="timer-btns">' +
      '<button type="button" class="btn btn-primary btn-sm" data-t="start" id="tStart">' + (st.running ? L('إيقاف مؤقت', 'Pausieren') : L('تشغيل', 'Starten')) + '</button>' +
      '<button type="button" class="btn btn-sm" id="tReset">' + L('تصفير', 'Zurücksetzen') + '</button>' +
      (small ? '<a class="btn btn-sm btn-ghost" href="#/timer">' + L('المؤقّت الكامل', 'Zum vollständigen Timer') + '</a>' : '') +
      '</div>' +
      '</div>' +
      '</div>';
  }

  /* ---------------- التنقل ---------------- */

  function parseRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (!h) return { name: 'home', arg: '' };
    var parts = h.split('/');
    return { name: parts[0], arg: parts.slice(1).join('/') };
  }

  function setNav(name) {
    var active = null;
    $$('#nav a').forEach(function (a) {
      var on = a.dataset.nav === name;
      a.classList.toggle('active', on);
      if (on) active = a;
    });
    if (active && active.scrollIntoView) {
      try { active.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* تجاهل */ }
    }
  }

  function renderNavBadges() {
    var n = state.notebook.length;
    var b = $('#nbCount');
    if (!b) return;
    b.hidden = n === 0;
    b.textContent = n > 99 ? '99+' : String(n);
  }

  /* ---------------- الصفحة الرئيسية ---------------- */

  function unitStatusChip(num) {
    if (lang !== 'de') return '';
    var ok = isUnitTranslated(num);
    return '<span class="chip ' + (ok ? 'ok' : 'warn') + ' status-chip">' +
      (ok ? 'Auf Deutsch verfügbar' : 'Auf Deutsch in Arbeit') + '</span>';
  }

  function unitCard(u) {
    var done = u.lessons.filter(function (l) { return isDone(l.id); }).length;
    var pct = u.lessons.length ? Math.round(done / u.lessons.length * 100) : 0;
    return '' +
      '<a class="unit-card' + (done === u.lessons.length ? ' is-done' : '') + '" href="#/unit/' + u.unit + '">' +
      '<span class="unit-num">' + u.unit + '</span>' +
      '<span class="unit-main">' +
      '<b>' + esc(unitTitle(u)) + '</b>' +
      '<small>' + esc(unitSubtitle(u)) + ' · ' + u.hours + L(' ساعات', ' Stunden') + '</small>' +
      unitStatusChip(u.unit) +
      '</span>' +
      '<span class="unit-side">' +
      '<span class="count"><b>' + done + '</b> / ' + u.lessons.length + L(' دروس', ' Lektionen') + '</span>' +
      '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
      '</span>' +
      '</a>';
  }

  function viewHome() {
    var done = doneCount();
    var pct = TOTAL ? Math.round(done / TOTAL * 100) : 0;
    var nid = nextIncompleteId();
    var nl = nid ? findLesson(nid) : null;
    return '' +
      '<section class="hero">' +
      '<div>' +
      '<div class="hero-kicker"><span>' + esc(subjectName()) + '</span><span class="sep">·</span><bdi dir="ltr">' + esc(SUBJECT.fr) + '</bdi></div>' +
      '<h1>' + L('أتقن <em>IPv4</em> خطوة بخطوة', 'Meistere <em>IPv4</em> Schritt für Schritt') + '</h1>' +
      '<p>' + L('منهج كامل بالعربية: من البت والثنائي إلى حساب الشبكات والبث وVLSM — دروس قصيرة، مؤقّت 15 دقيقة، وتمارين تُصحّح لك فورًا.',
        'Interaktiver IPv4-Kurs: von Bits und Binärzahlen bis zur Netzwerk- und Broadcast-Berechnung und VLSM – kurze Lektionen, 15-Minuten-Timer und Übungen mit sofortiger Korrektur. Die Oberfläche und Einheit 0 sind auf Deutsch verfügbar, die übrigen Einheiten sind in Arbeit.') + '</p>' +
      '<div class="hero-actions">' +
      '<a class="btn btn-primary" href="#/lesson/' + (nid || '0.1') + '">' + (done > 0 ? L('متابعة التعلّم', 'Weiterlernen') : L('ابدأ من الدرس الأول', 'Mit der ersten Lektion beginnen')) + '</a>' +
      '<a class="btn" href="#/generator">' + L('مولّد تمارين عشوائي', 'Zufälliger Übungsgenerator') + '</a>' +
      '</div>' +
      '</div>' +
      '<div class="hero-progress">' +
      '<div class="ring" style="--p:' + pct + '"><div><b>' + pct + '%</b><small>' + done + ' / ' + TOTAL + L(' درسًا', ' Lektionen') + '</small></div></div>' +
      '<span class="cap">' + (pct === 100 ? L('أكملت المنهج 🎉', 'Lehrgang abgeschlossen 🎉') : L('تقدّمك الكلي', 'Dein Gesamtfortschritt')) + '</span>' +
      '</div>' +
      '</section>' +

      '<div class="quick">' +
      '<a href="#/lesson/' + (nid || '0.1') + '"><span class="q-ico">▶</span><span><b>' + L('الدرس التالي', 'Nächste Lektion') + '</b><small>' + (nl ? '<bdi' + dirAttr(nl.contentLang) + '>' + esc(nl.lesson.title) + '</bdi>' : '—') + '</small></span></a>' +
      '<a href="#/timer"><span class="q-ico">⏳</span><span><b>' + L('مؤقّت الدراسة', 'Lerntimer') + '</b><small>' + state.settings.lessonMinutes + L(' دقيقة + بومودورو', ' Minuten + Pomodoro') + '</small></span></a>' +
      '<a href="#/notebook"><span class="q-ico">📕</span><span><b>' + L('دفتر الأخطاء', 'Fehlerheft') + '</b><small>' + (lang === 'de'
        ? (state.notebook.length === 1 ? '1 Eintrag zur Wiederholung' : state.notebook.length + ' Einträge zur Wiederholung')
        : state.notebook.length + ' عنصرًا للمراجعة') + '</small></span></a>' +
      '</div>' +

      '<div class="section-title"><h2>' + L('الوحدات', 'Einheiten') + '</h2><span>' + UNITS.length + L(' وحدات · ', ' Einheiten · ') + TOTAL + L(' درسًا', ' Lektionen') + '</span></div>' +
      '<div class="units">' + UNITS.map(unitCard).join('') + '</div>';
  }

  /* ---------------- صفحة الوحدة ---------------- */

  function viewUnit(num) {
    var u = null;
    for (var i = 0; i < UNITS.length; i++) if (UNITS[i].unit === num) u = UNITS[i];
    if (!u) return notFound(L('الوحدة غير موجودة', 'Einheit nicht gefunden'));

    var effLessons = u.lessons.map(function (l) {
      var loc = localizedLesson(u.unit, l);
      return { lesson: loc.lesson, contentLang: loc.contentLang };
    });

    var done = effLessons.filter(function (x) { return isDone(x.lesson.id); }).length;
    var firstOpen = null;
    for (var j = 0; j < effLessons.length; j++) if (!isDone(effLessons[j].lesson.id)) { firstOpen = effLessons[j].lesson.id; break; }

    var fallback = lang === 'de' && !isUnitTranslated(u.unit);
    var banner = fallback
      ? '<div class="lang-banner" role="note">Diese Einheit ist noch nicht auf Deutsch übersetzt – du siehst die arabische Originalversion.</div>'
      : '';
    var status = lang === 'de' ? unitStatusChip(u.unit) : '';

    return '' +
      '<div class="crumbs"><a href="#/">' + L('الرئيسية', 'Startseite') + '</a><span class="sep">/</span><span>' + L('الوحدة ', 'Einheit ') + u.unit + '</span></div>' +
      banner +
      '<div class="unit-head">' +
      '<span class="unit-num">' + u.unit + '</span>' +
      '<div><h1>' + esc(unitTitle(u)) + '</h1><p>' + esc(unitSubtitle(u)) + ' · ' + u.hours + L(' ساعات', ' Stunden') + ' · ' + effLessons.length + L(' دروس', ' Lektionen') + '</p>' + status + '</div>' +
      '<div class="spacer"></div>' +
      '<a class="btn btn-primary btn-sm" href="#/lesson/' + (firstOpen || u.lessons[0].id) + '">' +
      (firstOpen ? L('ابدأ من الدرس ' + firstOpen, 'Mit Lektion ' + firstOpen + ' beginnen') : L('مراجعة من البداية', 'Von Anfang an wiederholen')) +
      '</a>' +
      '</div>' +

      '<div class="section-title"><h2>' + L('الدروس', 'Lektionen') + '</h2><span>' + done + ' / ' + effLessons.length + L(' مكتمل', ' abgeschlossen') + '</span></div>' +
      '<div class="lesson-list">' +
      effLessons.map(function (x) {
        var l = x.lesson;
        var p = state.progress.lessons[l.id] || {};
        var d = !!p.done;
        var ca = dirAttr(x.contentLang);
        return '' +
          '<a class="lesson-row' + (d ? ' done' : '') + '" href="#/lesson/' + l.id + '">' +
          '<span class="st">' + (d ? '✓' : l.id) + '</span>' +
          '<span class="l-main"><b' + ca + '>' + esc(l.title) + '</b><small' + ca + '>' + esc(l.goal) + '</small></span>' +
          '<span class="l-meta">' +
          '<div>⏱ ' + l.minutes + L(' د · ', ' Min. · ') + l.drills.length + L(' تمارين', ' Übungen') + '</div>' +
          (p.best ? '<div class="score">' + L('أفضل نتيجة: ', 'Bestes Ergebnis: ') + p.best + '%</div>' : '<div>' + L('لم يبدأ', 'Nicht begonnen') + '</div>') +
          '</span>' +
          '</a>';
      }).join('') +
      '</div>';
  }

  function notFound(msg) {
    return '<div class="empty"><span class="big">🔎</span>' + esc(msg || L('الصفحة غير موجودة', 'Seite nicht gefunden')) +
      '<div class="cta-row" style="justify-content:center"><a class="btn" href="#/">' + L('العودة للرئيسية', 'Zur Startseite') + '</a></div></div>';
  }

  /* ---------------- الدرس ---------------- */

  var drillSession = null;

  function viewLesson(id) {
    var f = findLesson(id);
    if (!f) return notFound(L('الدرس غير موجود', 'Lektion nicht gefunden'));
    var u = f.unit, l = f.lesson;
    var cLang = f.contentLang;
    var ca = dirAttr(cLang);
    var p = state.progress.lessons[id] || {};
    var drilling = drillSession && drillSession.lessonId === id;
    var fallback = lang === 'de' && cLang === 'ar';

    var banner = fallback
      ? '<div class="lang-banner" role="note">Diese Einheit ist noch nicht auf Deutsch übersetzt – du siehst die arabische Originalversion.</div>'
      : '';

    var head = '' +
      '<div class="crumbs"><a href="#/">' + L('الرئيسية', 'Startseite') + '</a><span class="sep">/</span>' +
      '<a href="#/unit/' + u.unit + '">' + L('الوحدة ', 'Einheit ') + u.unit + '</a><span class="sep">/</span>' +
      '<span' + ca + '>' + esc(l.title) + '</span></div>' +
      banner +
      '<div class="lesson-head">' +
      '<h1' + ca + '>' + esc(l.title) + '</h1>' +
      '<div class="lesson-meta">' +
      '<span class="chip accent">' + esc(unitTitle(u)) + '</span>' +
      '<span class="chip">⏱ ' + l.minutes + L(' دقيقة', ' Minuten') + '</span>' +
      '<span class="chip">🎯 ' + l.drills.length + L(' تمارين', ' Übungen') + '</span>' +
      (p.done ? '<span class="chip ok">✓ ' + L('مكتمل', 'Abgeschlossen') + '</span>' : '') +
      (p.best ? '<span class="chip">' + L('أفضل نتيجة ', 'Bestes Ergebnis ') + p.best + '%</span>' : '') +
      '</div>' +
      '</div>' +
      '<div class="goal"><b>' + L('الهدف:', 'Ziel:') + '</b> <bdi' + ca + '>' + esc(l.goal) + '</bdi></div>';

    if (drilling) return head + '<div id="drillBox"></div>';

    var theory = l.theory.map(function (t) { return '<li>' + md(t) + '</li>'; }).join('');
    var steps = (l.example.steps || []).map(function (s) { return '<li>' + md(s) + '</li>'; }).join('');

    return head +
      timerPanel(true) +
      '<div class="card">' +
      '<h2><span class="ico">📘</span> ' + L('الشرح', 'Erklärung') + '</h2>' +
      '<ul class="theory"' + ca + '>' + theory + '</ul>' +
      '</div>' +
      '<div class="card example">' +
      '<h2><span class="ico">🧮</span> ' + L('مثال محلول', 'Gelöstes Beispiel') + '</h2>' +
      '<div class="given"' + ca + '>' + md(l.example.given) + '</div>' +
      '<ol' + ca + '>' + steps + '</ol>' +
      '<div class="answer"><span class="answer-label">' + L('النتيجة: ', 'Ergebnis: ') + '</span><bdi' + ca + '>' + esc(l.example.answer) + '</bdi></div>' +
      '</div>' +
      '<div class="cta-row">' +
      '<button type="button" class="btn btn-primary" id="startDrills">' + L('ابدأ التمارين (', 'Übungen starten (') + l.drills.length + ')</button>' +
      (p.done ? '<button type="button" class="btn" id="redoDrills">' + L('أعد التمارين', 'Übungen wiederholen') + '</button>' : '') +
      '<span class="cta-note">' + L('النجاح = ' + MASTERY + '% أو أكثر · الأخطاء تُحفظ في دفتر الأخطاء', 'Bestehen ab ' + MASTERY + ' % · Fehler werden im Fehlerheft gespeichert') + '</span>' +
      '</div>';
  }

  /* ---------------- محرّك التمارين ---------------- */

  function startDrills(id) {
    var f = findLesson(id);
    if (!f) return;
    drillSession = {
      lessonId: id,
      drills: f.lesson.drills.slice(),
      contentLang: f.contentLang,
      i: 0,
      correct: 0,
      answers: [],
      locked: false,
      finished: false
    };
    render();
  }

  function syncDrillLang() {
    if (!drillSession) return;
    var f = findLesson(drillSession.lessonId);
    if (!f) return;
    drillSession.drills = f.lesson.drills.slice();
    drillSession.contentLang = f.contentLang;
  }

  function checkInputAnswer(d, val) {
    var v = norm(val);
    if (!v) return false;
    var list = [d.answer].concat(d.accept || []);
    return list.some(function (a) { return norm(a) === v; });
  }

  function submitAnswer(raw) {
    var s = drillSession;
    if (!s || s.locked || s.finished) return;
    var d = s.drills[s.i];
    var ok = d.type === 'mcq' ? Number(raw) === Number(d.answer) : checkInputAnswer(d, raw);

    s.locked = true;
    s.answers[s.i] = { raw: raw, ok: ok };
    if (ok) s.correct++;
    else { recordMistake(s, d, raw); renderNavBadges(); }

    state.progress.drillsTotal++;
    if (ok) state.progress.drillsCorrect++;
    save();
    paintDrill();
  }

  function recordMistake(s, d, raw) {
    var entry = {
      lessonId: s.lessonId,
      q: d.q,
      type: d.type,
      your: d.type === 'mcq' ? (d.options[Number(raw)] || String(raw)) : String(raw),
      correct: d.type === 'mcq' ? d.options[Number(d.answer)] : d.answer,
      explain: d.explain || '',
      ts: Date.now(),
      count: 1
    };
    var arr = state.notebook;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].lessonId === entry.lessonId && arr[i].q === entry.q) {
        arr[i].ts = entry.ts;
        arr[i].your = entry.your;
        arr[i].count = (arr[i].count || 1) + 1;
        return;
      }
    }
    arr.unshift(entry);
    if (arr.length > 300) arr.length = 300;
  }

  function nextDrill() {
    var s = drillSession;
    if (!s) return;
    if (s.i + 1 >= s.drills.length) { finishLesson(); return; }
    s.i++;
    s.locked = false;
    paintDrill();
  }

  function finishLesson() {
    var s = drillSession;
    if (!s || s.finished) return;
    s.finished = true;

    var total = s.drills.length || 1;
    var score = Math.round(s.correct / total * 100);
    var p = state.progress.lessons[s.lessonId] || { attempts: 0, best: 0, done: false };
    p.attempts = (p.attempts || 0) + 1;
    p.best = Math.max(p.best || 0, score);
    p.done = !!(p.done || score >= MASTERY);
    p.last = Date.now();
    state.progress.lessons[s.lessonId] = p;
    save();
    paintDrill();
    renderNavBadges();
  }

  function drillFeedbackHtml(d, ans, contentLang) {
    var ok = ans && ans.ok;
    var correctText = d.type === 'mcq' ? d.options[Number(d.answer)] : d.answer;
    var ca = dirAttr(contentLang);
    return '' +
      '<div class="feedback ' + (ok ? 'ok' : 'bad') + '">' +
      '<div class="fb-head">' + (ok ? L('✓ صحيح', '✓ Richtig') : L('✕ خطأ', '✕ Falsch')) + '</div>' +
      (!ok ? '<div class="fb-correct">' + L('الصحيح: ', 'Richtig: ') + '<code dir="ltr">' + esc(correctText) + '</code></div>' : '') +
      '<div class="fb-explain"' + ca + '>' + md(d.explain || '') + '</div>' +
      '</div>';
  }

  function paintDrill() {
    var box = $('#drillBox');
    var s = drillSession;
    if (!box || !s) return;

    if (s.finished) { box.innerHTML = resultHtml(s); bindResult(s); return; }

    var d = s.drills[s.i];
    var ans = s.answers[s.i];
    var pct = Math.round((s.i) / s.drills.length * 100);
    var total = s.drills.length;
    var cLang = s.contentLang || 'ar';
    var ca = dirAttr(cLang);

    var body = '';
    if (d.type === 'mcq') {
      body = '<div class="options"' + ca + '>' + d.options.map(function (opt, idx) {
        var cls = 'option';
        if (ans) {
          if (idx === Number(d.answer)) cls += ' correct';
          else if (Number(ans.raw) === idx) cls += ' wrong';
          else cls += ' dim';
        }
        return '<button type="button" class="' + cls + '" data-opt="' + idx + '"' + (ans ? ' disabled' : '') + '>' +
          '<span class="k">' + (idx + 1) + '</span>' +
          '<span>' + md(opt) + '</span>' +
          '</button>';
      }).join('') + '</div>';
    } else {
      var val = ans ? esc(ans.raw) : '';
      var cls2 = ans ? (ans.ok ? 'correct' : 'wrong') : '';
      body = '' +
        '<div class="input-row">' +
        '<input type="text" id="drillInput" class="' + cls2 + '" value="' + val + '" placeholder="' + esc(L('اكتب الجواب…', 'Antwort eingeben…')) + '" autocomplete="off" spellcheck="false" dir="ltr"' + (ans ? ' disabled' : '') + '>' +
        (!ans ? '<button type="button" class="btn btn-primary" id="drillSubmit">' + L('تحقّق', 'Prüfen') + '</button>' : '') +
        '</div>';
    }

    box.innerHTML = '' +
      '<div class="drill-wrap">' +
      '<div class="drill-top">' +
      '<span class="idx">' + (s.i + 1) + ' / ' + total + '</span>' +
      '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
      '<span class="idx">' + s.correct + ' ✓</span>' +
      '</div>' +
      '<div class="drill-card">' +
      '<div class="drill-q"' + ca + '>' + md(d.q) + '</div>' +
      body +
      (ans ? drillFeedbackHtml(d, ans, cLang) : '') +
      '<div class="drill-foot">' +
      '<span class="hint">' + (d.type === 'mcq'
        ? L('اختر جوابًا (أو اضغط 1–4)', 'Antwort auswählen (oder 1–4 drücken)')
        : L('Enter للتحقق', 'Enter zum Prüfen')) + '</span>' +
      (ans ? '<button type="button" class="btn btn-primary" id="drillNext">' + ((s.i + 1 === total) ? L('النتيجة', 'Ergebnis') : L('التالي', 'Weiter')) + '</button>' : '') +
      '</div>' +
      '</div>' +
      '</div>';

    if (d.type === 'mcq') {
      $$('#drillBox .option').forEach(function (b) {
        b.addEventListener('click', function () { submitAnswer(Number(b.dataset.opt)); });
      });
    } else if (!ans) {
      var inp = $('#drillInput');
      var btn = $('#drillSubmit');
      if (inp) inp.focus();
      if (btn && inp) btn.addEventListener('click', function () { submitAnswer(inp.value); });
    }

    var nb = $('#drillNext');
    if (nb) nb.addEventListener('click', nextDrill);
  }

  function resultHtml(s) {
    var total = s.drills.length || 1;
    var score = Math.round(s.correct / total * 100);
    var passed = score >= MASTERY;
    var cLang = s.contentLang || 'ar';
    var ca = dirAttr(cLang);
    var wrong = [];
    s.answers.forEach(function (a, idx) {
      if (a && !a.ok) {
        var d = s.drills[idx];
        wrong.push('<div class="wrong-item"><b' + ca + '>' + md(d.q) + '</b><br>' + L('الصحيح: ', 'Richtig: ') + '<code dir="ltr">' +
          esc(d.type === 'mcq' ? d.options[Number(d.answer)] : d.answer) + '</code></div>');
      }
    });

    return '' +
      '<div class="result">' +
      '<div class="ring" style="--p:' + score + '"><div><b>' + score + '%</b><small>' + s.correct + ' / ' + total + '</small></div></div>' +
      '<h2>' + (passed ? L('🎉 أتقنت الدرس', '🎉 Lektion gemeistert') : L('لم تصل بعد إلى ' + MASTERY + '%', 'Noch nicht ' + MASTERY + ' % erreicht')) + '</h2>' +
      '<p>' + (passed
        ? L('سُجّل الدرس كمكتمل. راجع الأخطاء إن وُجدت ثم انتقل للدرس التالي.', 'Die Lektion wurde als abgeschlossen gespeichert. Prüfe gegebenenfalls die Fehler und gehe dann zur nächsten Lektion.')
        : L('أعد المحاولة — الهدف هو ' + MASTERY + '% على الأقل. الأخطاء محفوظة في دفتر الأخطاء.', 'Versuche es erneut – das Ziel sind mindestens ' + MASTERY + ' %. Fehler werden im Fehlerheft gespeichert.')) + '</p>' +
      '<div class="cta-row">' +
      '<button type="button" class="btn btn-primary" id="resRetry">' + L('أعد التمارين', 'Übungen wiederholen') + '</button>' +
      (passed && nextLessonId(s.lessonId) ? '<a class="btn" href="#/lesson/' + nextLessonId(s.lessonId) + '">' + L('الدرس التالي', 'Nächste Lektion') + '</a>' : '') +
      '<a class="btn btn-ghost" href="#/unit/' + findLesson(s.lessonId).unit.unit + '">' + L('رجوع للوحدة', 'Zurück zur Einheit') + '</a>' +
      '</div>' +
      (wrong.length ? '<div class="wrong-list">' + wrong.join('') + '</div>' : '') +
      '</div>';
  }

  function bindResult(s) {
    var b = $('#resRetry');
    if (b) b.addEventListener('click', function () { startDrills(s.lessonId); });
  }

  /* ---------------- مولّد التمارين ---------------- */

  var GEN_TYPES = [
    { id: 'random', ar: 'عشوائي — كل الأنواع', de: 'Zufällig – alle Typen' },
    { id: 'network', ar: 'عنوان الشبكة (Network)', de: 'Netzwerkadresse (Network)' },
    { id: 'broadcast', ar: 'عنوان البث (Broadcast)', de: 'Broadcast-Adresse (Broadcast)' },
    { id: 'hosts', ar: 'عدد الهوستس الصالحة', de: 'Anzahl nutzbarer Hosts' },
    { id: 'range', ar: 'أول/آخر عنوان صالح', de: 'Erste/letzte nutzbare Adresse' },
    { id: 'classify', ar: 'تصنيف: شبكة / بث / هوست', de: 'Klassifizierung: Netzwerk / Broadcast / Host' },
    { id: 'maskHosts', ar: 'الماسك من عدد الهوستس', de: 'Subnetzmaske aus Host-Anzahl' },
    { id: 'block', ar: 'Block Size', de: 'Blockgröße (Block Size)' },
    { id: 'sameNet', ar: 'نفس الشبكة أم لا؟', de: 'Gleiches Netz oder nicht?' }
  ];

  function genTypeLabel(t) { return lang === 'de' ? t.de : t.ar; }

  var genState = { item: null, checked: false, ok: false, streak: 0, total: 0, correct: 0, type: 'random' };

  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[randInt(0, arr.length - 1)]; }

  function randIp() {
    var kind = randInt(0, 3);
    if (kind === 0) return '10.' + randInt(0, 255) + '.' + randInt(0, 255) + '.' + randInt(1, 254);
    if (kind === 1) return '172.' + randInt(16, 31) + '.' + randInt(0, 255) + '.' + randInt(1, 254);
    if (kind === 2) return '192.168.' + randInt(0, 255) + '.' + randInt(1, 254);
    return randInt(1, 223) + '.' + randInt(0, 255) + '.' + randInt(0, 255) + '.' + randInt(1, 254);
  }

  function ip2int(ip) {
    return ip.split('.').reduce(function (a, o) { return ((a << 8) + (Number(o) & 255)) >>> 0; }, 0) >>> 0;
  }
  function int2ip(n) {
    n = n >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  function prefix2mask(p) { return p === 0 ? 0 : ((0xFFFFFFFF << (32 - p)) >>> 0); }

  function maskOctetAt(p) {
    var bits = p % 8;
    if (bits === 0) return 255;
    return (0xFF << (8 - bits)) & 0xFF;
  }

  function blockSize(p) {
    if (p % 8 === 0) return 256;
    return 256 - maskOctetAt(p);
  }

  /* رقم الأوكتيت (1-based) الذي يحتوي البلوك */
  function blockOctet(p) {
    return Math.floor(p / 8) + 1;
  }

  function usableHosts(p) {
    if (p >= 31) return Math.pow(2, 32 - p);
    return Math.pow(2, 32 - p) - 2;
  }

  function maskFromHosts(need) {
    for (var p = 30; p >= 8; p--) {
      if (usableHosts(p) >= need) return p;
    }
    return 8;
  }

  function makeGenItem(type) {
    if (type === 'random') type = pick(GEN_TYPES.filter(function (t) { return t.id !== 'random'; }).map(function (t) { return t.id; }));
    var p = pick([16, 17, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    var ip = randIp();
    var ipn = ip2int(ip);
    var mask = prefix2mask(p);
    var net = (ipn & mask) >>> 0;
    var bc = (net | (~mask >>> 0)) >>> 0;

    if (type === 'network') {
      return {
        kind: 'input', q: L('ما عنوان الشبكة (Network Address) للعنوان ' + ip + '/' + p + ' ؟', 'Was ist die Netzwerkadresse (Network Address) für ' + ip + '/' + p + '?'),
        answer: int2ip(net), accept: [int2ip(net)],
        steps: [
          L('الماسك = /' + p + ' → البلوك في الأوكتيت ' + blockOctet(p) + ' = ' + blockSize(p), 'Maske = /' + p + ' → Blockgröße im Octet ' + blockOctet(p) + ' = ' + blockSize(p)),
          L('نطبّق IP AND Mask', 'IP AND Maske anwenden'),
          L('النتيجة = ' + int2ip(net), 'Ergebnis = ' + int2ip(net))
        ],
        explain: L('Network = IP AND Mask = ' + int2ip(net), 'Netzwerkadresse = IP AND Maske = ' + int2ip(net))
      };
    }

    if (type === 'broadcast') {
      var totalAddrs = Math.pow(2, 32 - p);
      return {
        kind: 'input', q: L('ما عنوان البث (Broadcast) للشبكة ' + int2ip(net) + '/' + p + ' ؟', 'Was ist die Broadcast-Adresse für das Netz ' + int2ip(net) + '/' + p + '?'),
        answer: int2ip(bc), accept: [int2ip(bc)],
        steps: [
          L('عدد عناوين الشبكة = 2^' + (32 - p) + ' = ' + totalAddrs, 'Anzahl Adressen im Netz = 2^' + (32 - p) + ' = ' + totalAddrs),
          L('Broadcast = Network + ' + totalAddrs + ' − 1', 'Broadcast-Adresse = Netzwerkadresse + ' + totalAddrs + ' − 1'),
          int2ip(net) + ' + ' + totalAddrs + ' − 1 = ' + int2ip(bc)
        ],
        explain: L('آخر عنوان في الشبكة = ' + int2ip(bc), 'Letzte Adresse im Netz = ' + int2ip(bc))
      };
    }

    if (type === 'hosts') {
      return {
        kind: 'input', q: L('كم عدد الهوستس الصالحة في شبكة /' + p + ' ؟', 'Wie viele nutzbare Hosts gibt es im Netz /' + p + '?'),
        answer: String(usableHosts(p)), accept: [String(usableHosts(p))],
        steps: [
          L('عدد بتات الهوست = 32 − ' + p + ' = ' + (32 - p), 'Host-Bits = 32 − ' + p + ' = ' + (32 - p)),
          '2^' + (32 - p) + ' − 2 = ' + usableHosts(p)
        ],
        explain: '2^h − 2 = ' + usableHosts(p)
      };
    }

    if (type === 'range') {
      var askFirst = Math.random() < 0.5;
      var first = int2ip((net + 1) >>> 0);
      var last = int2ip((bc - 1) >>> 0);
      return {
        kind: 'input',
        q: askFirst
          ? L('ما أول عنوان صالح (First Usable) في ' + int2ip(net) + '/' + p + ' ؟', 'Was ist die erste nutzbare Adresse (First Usable) in ' + int2ip(net) + '/' + p + '?')
          : L('ما آخر عنوان صالح (Last Usable) في ' + int2ip(net) + '/' + p + ' ؟', 'Was ist die letzte nutzbare Adresse (Last Usable) in ' + int2ip(net) + '/' + p + '?'),
        answer: askFirst ? first : last,
        accept: [askFirst ? first : last],
        steps: [
          L('Network = ' + int2ip(net) + ' · Broadcast = ' + int2ip(bc), 'Netzwerkadresse = ' + int2ip(net) + ' · Broadcast-Adresse = ' + int2ip(bc)),
          askFirst
            ? L('أول صالح = Network + 1 = ' + first, 'Erste nutzbare = Netzwerkadresse + 1 = ' + first)
            : L('آخر صالح = Broadcast − 1 = ' + last, 'Letzte nutzbare = Broadcast-Adresse − 1 = ' + last)
        ],
        explain: askFirst
          ? L('أول عنوان بعد الشبكة.', 'Erste Adresse nach der Netzwerkadresse.')
          : L('آخر عنوان قبل البث.', 'Letzte Adresse vor der Broadcast-Adresse.')
      };
    }

    if (type === 'classify') {
      var mode = randInt(0, 2);
      var target = mode === 0 ? net : (mode === 1 ? bc : (net + randInt(1, Math.max(1, (bc - net) - 1))) >>> 0);
      var opts = L(
        ['عنوان شبكة (Network)', 'عنوان بث (Broadcast)', 'هوست صالح (Host)'],
        ['Netzwerkadresse (Network)', 'Broadcast-Adresse (Broadcast)', 'Nutzbarer Host (Host)']
      );
      return {
        kind: 'mcq',
        q: L('صنّف العنوان ' + int2ip(target) + '/' + p + ' :', 'Klassifiziere die Adresse ' + int2ip(target) + '/' + p + ':'),
        options: opts,
        answerIndex: mode,
        answer: opts[mode],
        steps: [
          L('Network = ' + int2ip(net), 'Netzwerkadresse = ' + int2ip(net)),
          L('Broadcast = ' + int2ip(bc), 'Broadcast-Adresse = ' + int2ip(bc)),
          L('العنوان ' + int2ip(target) + (mode === 0 ? ' = Network' : mode === 1 ? ' = Broadcast' : ' بينهما = Host'),
            'Die Adresse ' + int2ip(target) + (mode === 0 ? ' = Netzwerkadresse' : mode === 1 ? ' = Broadcast-Adresse' : ' liegt dazwischen = Host'))
        ],
        explain: L('المقارنة مع حدود الشبكة تحدد النوع.', 'Der Vergleich mit den Netzgrenzen bestimmt den Typ.')
      };
    }

    if (type === 'maskHosts') {
      var need = pick([2, 6, 14, 25, 30, 50, 62, 100, 126, 200, 254, 500, 1000]);
      var np = maskFromHosts(need);
      return {
        kind: 'input', q: L('تحتاج ' + need + ' هوست صالح في شبكة فرعية. ما الماسك المناسب (/n) ؟', 'Du brauchst ' + need + ' nutzbare Hosts in einem Subnetz. Welche Subnetzmaske passt (/n)?'),
        answer: '/' + np, accept: ['/' + np, String(np)],
        steps: [
          L('نبحث عن أصغر 2^h − 2 ≥ ' + need, 'Gesucht: kleinste 2^h − 2 ≥ ' + need),
          L('h = ' + (32 - np) + ' → ' + usableHosts(np) + ' هوست', 'h = ' + (32 - np) + ' → ' + usableHosts(np) + ' Hosts'),
          L('الماسك = /' + np, 'Subnetzmaske = /' + np)
        ],
        explain: L('أصغر ماسك يكفي: /' + np + ' (' + usableHosts(np) + ' هوست)', 'Kleinste ausreichende Maske: /' + np + ' (' + usableHosts(np) + ' Hosts)')
      };
    }

    if (type === 'block') {
      var bp = pick([25, 26, 27, 28, 29, 30]);
      return {
        kind: 'input', q: L('ما Block Size للماسك /' + bp + ' ؟', 'Wie groß ist die Blockgröße (Block Size) für die Maske /' + bp + '?'),
        answer: String(blockSize(bp)), accept: [String(blockSize(bp))],
        steps: [
          L('قيمة الأوكتيت الأخير في الماسك = ' + maskOctetAt(bp), 'Wert des letzten Octets der Maske = ' + maskOctetAt(bp)),
          L('block = 256 − ' + maskOctetAt(bp) + ' = ' + blockSize(bp), 'Blockgröße = 256 − ' + maskOctetAt(bp) + ' = ' + blockSize(bp))
        ],
        explain: L('Block Size = 256 − قيمة الأوكتيت في الماسك.', 'Blockgröße = 256 − Wert des Masken-Octets.')
      };
    }

    // sameNet
    var p2 = pick([16, 20, 22, 23, 24, 25, 26, 27, 28]);
    var a = randIp();
    var m2 = prefix2mask(p2);
    var an = (ip2int(a) & m2) >>> 0;
    var same = Math.random() < 0.5;
    var b;
    if (same) {
      var off = randInt(1, Math.max(1, Math.min(250, Math.pow(2, 32 - p2) - 2)));
      b = int2ip((an + off) >>> 0);
      if (ip2int(b) > (an | (~m2 >>> 0))) b = int2ip((an + 1) >>> 0);
    } else {
      b = randIp();
      if (((ip2int(b) & m2) >>> 0) === an) b = int2ip((an + (Math.pow(2, 32 - p2) | 0)) >>> 0);
    }
    var bn = (ip2int(b) & m2) >>> 0;
    var isSame = an === bn;
    var sameOpts = L(
      ['نعم — نفس الشبكة', 'لا — شبكتان مختلفتان'],
      ['Ja – im selben Netz', 'Nein – verschiedene Netze']
    );
    return {
      kind: 'mcq',
      q: L('هل ' + a + '/' + p2 + ' و ' + b + '/' + p2 + ' في نفس الشبكة ؟', 'Sind ' + a + '/' + p2 + ' und ' + b + '/' + p2 + ' im selben Netz?'),
      options: sameOpts,
      answerIndex: isSame ? 0 : 1,
      answer: sameOpts[isSame ? 0 : 1],
      steps: [
        a + ' → ' + int2ip(an) + '/' + p2,
        b + ' → ' + int2ip(bn) + '/' + p2,
        isSame ? L('متساويتان ✅', 'Gleich ✅') : L('مختلفتان ❌', 'Verschieden ❌')
      ],
      explain: isSame ? L('نفس عنوان الشبكة.', 'Gleiche Netzwerkadresse.') : L('عنوانا الشبكة مختلفان.', 'Die Netzwerkadressen sind verschieden.')
    };
  }

  function newGen() {
    genState.item = makeGenItem(genState.type);
    genState.checked = false;
    genState.ok = false;
    paintGen();
  }

  function genCheck(raw) {
    var it = genState.item;
    if (!it || genState.checked) return;
    var ok = it.kind === 'mcq' ? Number(raw) === Number(it.answerIndex) : checkInputAnswer(it, raw);
    genState.checked = true;
    genState.ok = ok;
    genState.total++;
    if (ok) { genState.correct++; genState.streak++; }
    else genState.streak = 0;
    paintGen();
  }

  function paintGen() {
    var box = $('#genBox');
    if (!box) return;
    var it = genState.item;
    if (!it) { newGen(); return; }

    var body = '';
    if (it.kind === 'mcq') {
      body = '<div class="options">' + it.options.map(function (opt, idx) {
        var cls = 'option';
        if (genState.checked) {
          if (idx === Number(it.answerIndex)) cls += ' correct';
          else if (idx === Number(genState.raw)) cls += ' wrong';
          else cls += ' dim';
        }
        return '<button type="button" class="' + cls + '" data-gopt="' + idx + '"' + (genState.checked ? ' disabled' : '') + '>' +
          '<span class="k">' + (idx + 1) + '</span><span>' + md(opt) + '</span></button>';
      }).join('') + '</div>';
    } else {
      body = '<div class="input-row">' +
        '<input type="text" id="genInput" placeholder="' + esc(L('اكتب الجواب…', 'Antwort eingeben…')) + '" autocomplete="off" spellcheck="false" dir="ltr"' + (genState.checked ? ' disabled' : '') + '>' +
        (!genState.checked ? '<button type="button" class="btn btn-primary" id="genCheck">' + L('تحقّق', 'Prüfen') + '</button>' : '') +
        '</div>';
    }

    var sol = '';
    if (genState.checked) {
      sol = '<div class="solution">' +
        '<b>' + (genState.ok ? L('✓ صحيح', '✓ Richtig') : L('✕ خطأ', '✕ Falsch')) + '</b>' +
        (!genState.ok ? L(' — الصحيح: ', ' – Richtig: ') + '<code>' + esc(it.answer) + '</code>' : '') +
        '<ol>' + it.steps.map(function (s) { return '<li>' + md(s) + '</li>'; }).join('') + '</ol>' +
        '<div class="res">' + esc(it.explain) + '</div>' +
        '</div>';
    }

    box.innerHTML = '' +
      '<div class="drill-card">' +
      '<div class="drill-q">' + md(it.q) + '</div>' +
      body + sol +
      '<div class="drill-foot">' +
      '<span class="hint">' + (it.kind === 'mcq' ? L('اختر جوابًا', 'Antwort auswählen') : L('Enter للتحقق', 'Enter zum Prüfen')) + '</span>' +
      '<div style="display:flex;gap:8px">' +
      (genState.checked ? '<button type="button" class="btn btn-primary" id="genNew">' + L('تمرين جديد', 'Neue Übung') + '</button>' : '') +
      '<button type="button" class="btn btn-ghost" id="genSkip">' + L('تخطّي', 'Überspringen') + '</button>' +
      '</div>' +
      '</div>' +
      '</div>';

    if (it.kind === 'mcq') {
      $$('#genBox .option').forEach(function (b) {
        b.addEventListener('click', function () { genState.raw = Number(b.dataset.gopt); genCheck(Number(b.dataset.gopt)); });
      });
    } else if (!genState.checked) {
      var inp = $('#genInput');
      var btn = $('#genCheck');
      if (inp) inp.focus();
      if (inp && btn) btn.addEventListener('click', function () { genCheck(inp.value); });
    }

    var nb = $('#genNew');
    if (nb) nb.addEventListener('click', newGen);
    var sk = $('#genSkip');
    if (sk) sk.addEventListener('click', newGen);
  }

  function viewGenerator() {
    return '' +
      '<div class="page-head">' +
      '<h1>' + L('مولّد تمارين عشوائي', 'Zufälliger Übungsgenerator') + '</h1>' +
      '<p>' + L('تمارين لا نهائية على الحساب — كل جواب يُشرح خطوة بخطوة.', 'Unbegrenzte Rechenübungen – jede Antwort wird Schritt für Schritt erklärt.') + '</p>' +
      '</div>' +
      '<div class="gen-bar" style="margin-bottom:14px">' +
      '<select id="genType" aria-label="' + esc(L('نوع التمرين', 'Übungstyp')) + '">' +
      GEN_TYPES.map(function (t) { return '<option value="' + t.id + '"' + (genState.type === t.id ? ' selected' : '') + '>' + esc(genTypeLabel(t)) + '</option>'; }).join('') +
      '</select>' +
      '<div class="gen-stats">' +
      '<span>' + L('السلسلة: ', 'Serie: ') + '<b id="genStreak">' + genState.streak + '</b></span>' +
      '<span>' + L('صحيح: ', 'Richtig: ') + '<b id="genCorrect">' + genState.correct + '</b> / ' + genState.total + '</span>' +
      '</div>' +
      '</div>' +
      '<div id="genBox"></div>';
  }

  /* ---------------- دفتر الأخطاء ---------------- */

  function viewNotebook() {
    if (!state.notebook.length) {
      return '<div class="page-head"><h1>' + L('دفتر الأخطاء', 'Fehlerheft') + '</h1><p>' + L('كل سؤال تخطئ فيه يُحفظ هنا للمراجعة.', 'Jede falsch beantwortete Frage wird hier zur Wiederholung gespeichert.') + '</p></div>' +
        '<div class="empty"><span class="big">📕</span>' + L('لا توجد أخطاء بعد — هذا خبر جيد.', 'Noch keine Fehler – gute Nachricht.') + '<br>' +
        '<div class="cta-row" style="justify-content:center"><a class="btn btn-primary" href="#/lesson/' + (nextIncompleteId() || '0.1') + '">' + L('ابدأ التعلّم', 'Lernen starten') + '</a></div></div>';
    }

    var n = state.notebook.length;
    return '' +
      '<div class="page-head"><h1>' + L('دفتر الأخطاء', 'Fehlerheft') + '</h1><p>' + L(n + ' سؤالًا بحاجة لمراجعة — أعد قراءة الشرح ثم جرّب تمرينًا مشابهًا.',
        (n === 1 ? '1 Frage' : n + ' Fragen') + ' zur Wiederholung – lies die Erklärung erneut und versuche dann eine ähnliche Übung.') + '</p></div>' +
      '<div class="cta-row" style="margin-bottom:16px">' +
      '<a class="btn btn-primary btn-sm" href="#/generator">' + L('تمرين عشوائي', 'Zufällige Übung') + '</a>' +
      '<button type="button" class="btn btn-sm btn-danger" id="nbClear">' + L('مسح الدفتر', 'Heft leeren') + '</button>' +
      '</div>' +
      '<div class="nb-list">' +
      state.notebook.map(function (e, i) {
        var f = findLesson(e.lessonId);
        var title = f ? (L('الوحدة ', 'Einheit ') + f.unit.unit + ' · ' + f.lesson.title) : e.lessonId;
        return '<div class="nb-item">' +
          '<div class="nb-top">' +
          '<span class="chip"><bdi dir="auto">' + esc(title) + '</bdi></span>' +
          (e.count > 1 ? '<span class="chip accent">' + L('تكرّر ' + e.count + '×', e.count + '× wiederholt') + '</span>' : '') +
          '<span class="nb-actions">' +
          (f ? '<a class="btn btn-sm btn-ghost" href="#/lesson/' + e.lessonId + '">' + L('الدرس', 'Lektion') + '</a>' : '') +
          '<button type="button" class="btn btn-sm btn-ghost" data-nb-del="' + i + '">' + L('حذف', 'Löschen') + '</button>' +
          '</span>' +
          '</div>' +
          '<div class="nb-q" dir="auto">' + md(e.q) + '</div>' +
          '<div class="nb-a"><span class="yours">' + L('جوابك: ', 'Deine Antwort: ') + '<bdi dir="auto">' + esc(e.your) + '</bdi></span>' +
          '<span class="right">' + L('الصحيح: ', 'Richtig: ') + '<bdi dir="auto">' + esc(e.correct) + '</bdi></span></div>' +
          (e.explain ? '<div class="nb-ex" dir="auto">' + md(e.explain) + '</div>' : '') +
          '</div>';
      }).join('') +
      '</div>';
  }

  /* ---------------- الإحصائيات ---------------- */

  function viewStats() {
    var done = doneCount();
    var pct = TOTAL ? Math.round(done / TOTAL * 100) : 0;
    var acc = state.progress.drillsTotal
      ? Math.round(state.progress.drillsCorrect / state.progress.drillsTotal * 100)
      : 0;

    var weekdays = lang === 'de'
      ? ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
      : ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      days.push({ key: dayKey(d), label: weekdays[d.getDay()], sec: state.stats.days[dayKey(d)] || 0 });
    }
    var maxSec = Math.max.apply(null, days.map(function (x) { return x.sec; }).concat([1]));

    var unitBars = UNITS.map(function (u) {
      var dn = u.lessons.filter(function (l) { return isDone(l.id); }).length;
      var p = u.lessons.length ? Math.round(dn / u.lessons.length * 100) : 0;
      return '<div class="unit-bar">' +
        '<span>' + L('الوحدة ', 'Einheit ') + u.unit + ' — ' + esc(unitTitle(u)) + '</span>' +
        '<span class="bar"><i style="width:' + p + '%"></i></span>' +
        '<span class="n">' + dn + '/' + u.lessons.length + '</span>' +
        '</div>';
    }).join('');

    var nbCount = state.notebook.length;
    return '' +
      '<div class="page-head"><h1>' + L('الإحصائيات', 'Statistiken') + '</h1><p>' + L('قياس التقدّم يحافظ على الاستمرارية.', 'Fortschritt sichtbar zu machen hält die Motivation aufrecht.') + '</p></div>' +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + L('التقدّم الكلي', 'Gesamtfortschritt') + '</div><div class="v">' + pct + '%<small> · ' + done + '/' + TOTAL + '</small></div></div>' +
      '<div class="stat"><div class="k">' + L('وقت الدراسة', 'Lernzeit') + '</div><div class="v">' + fmtDur(state.stats.seconds) + '</div></div>' +
      '<div class="stat"><div class="k">' + L('دقة التمارين', 'Übungsgenauigkeit') + '</div><div class="v">' + acc + '%<small> · ' + state.progress.drillsCorrect + '/' + state.progress.drillsTotal + '</small></div></div>' +
      '<div class="stat"><div class="k">' + L('جلسات المؤقّت', 'Timer-Sitzungen') + '</div><div class="v">' + state.stats.sessions + '</div></div>' +
      '</div>' +

      '<div class="card">' +
      '<h2><span class="ico">📊</span> ' + L('آخر 7 أيام (بالدقائق)', 'Letzte 7 Tage (in Minuten)') + '</h2>' +
      '<div class="chart">' +
      days.map(function (x) {
        var h = Math.max(3, Math.round(x.sec / maxSec * 100));
        return '<div class="col">' +
          '<b>' + (x.sec ? Math.round(x.sec / 60) : '') + '</b>' +
          '<i style="height:' + h + '%"></i>' +
          '<span>' + x.label + '</span>' +
          '</div>';
      }).join('') +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2><span class="ico">🗂️</span> ' + L('التقدّم حسب الوحدة', 'Fortschritt nach Einheit') + '</h2>' +
      '<div class="unit-bars">' + unitBars + '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2><span class="ico">📕</span> ' + L('المراجعة', 'Wiederholung') + '</h2>' +
      '<p style="margin:0;color:var(--muted);font-size:14px">' + (lang === 'de'
        ? 'Du hast <b style="color:var(--text)">' + nbCount + '</b> ' + (nbCount === 1 ? 'Frage' : 'Fragen') + ' im Fehlerheft. '
        : 'لديك <b style="color:var(--text)">' + nbCount + '</b> سؤالًا في دفتر الأخطاء. ') +
      '<a href="#/notebook" style="color:var(--accent)">' + L('راجعها الآن ←', 'Jetzt wiederholen →') + '</a></p>' +
      '</div>';
  }

  /* ---------------- الإعدادات ---------------- */

  function viewSettings() {
    return '' +
      '<div class="page-head"><h1>' + L('الإعدادات', 'Einstellungen') + '</h1><p>' + L('كل شيء محفوظ محليًا في متصفحك — لا حساب ولا إنترنت.', 'Alles wird lokal in deinem Browser gespeichert – kein Konto, kein Internet.') + '</p></div>' +

      '<div class="card settings-grid">' +
      '<h2><span class="ico">⚙️</span> ' + L('التعلّم والمؤقّت', 'Lernen und Timer') + '</h2>' +

      '<div class="field">' +
      '<span class="f-label"><b>' + L('مدة مؤقّت الدرس', 'Dauer des Lerntimers') + '</b><small>' + L('المدة الافتراضية لجلسة الدرس (بالدقائق)', 'Standarddauer einer Lerneinheit (in Minuten)') + '</small></span>' +
      '<input type="number" id="setLessonMinutes" min="5" max="90" step="5" value="' + state.settings.lessonMinutes + '">' +
      '</div>' +

      '<div class="field">' +
      '<span class="f-label"><b>' + L('مدة جلسة بومودورو', 'Dauer einer Pomodoro-Arbeitseinheit') + '</b><small>' + L('جلسة العمل (بالدقائق)', 'Arbeitszeit (in Minuten)') + '</small></span>' +
      '<input type="number" id="setPomoWork" min="5" max="60" step="5" value="' + state.settings.pomodoroWork + '">' +
      '</div>' +

      '<div class="field">' +
      '<span class="f-label"><b>' + L('مدة الراحة', 'Dauer der Pause') + '</b><small>' + L('راحة بومودورو (بالدقائق)', 'Pomodoro-Pause (in Minuten)') + '</small></span>' +
      '<input type="number" id="setPomoBreak" min="1" max="30" step="1" value="' + state.settings.pomodoroBreak + '">' +
      '</div>' +

      '<div class="field">' +
      '<span class="f-label"><b>' + L('صوت نهاية المؤقّت', 'Timer-Ton am Ende') + '</b><small>' + L('تنبيه صوتي عند انتهاء الوقت', 'Akustisches Signal bei Ablauf der Zeit') + '</small></span>' +
      '<input type="checkbox" id="setSound"' + (state.settings.sound ? ' checked' : '') + '>' +
      '</div>' +

      '<div class="field">' +
      '<span class="f-label"><b>' + L('المظهر', 'Darstellung') + '</b><small>' + L('داكن أو فاتح', 'Dunkel oder hell') + '</small></span>' +
      '<select id="setTheme">' +
      '<option value="dark"' + (state.theme === 'dark' ? ' selected' : '') + '>' + L('داكن', 'Dunkel') + '</option>' +
      '<option value="light"' + (state.theme === 'light' ? ' selected' : '') + '>' + L('فاتح', 'Hell') + '</option>' +
      '</select>' +
      '</div>' +
      '</div>' +

      '<div class="card settings-grid">' +
      '<h2><span class="ico">💾</span> ' + L('البيانات', 'Daten') + '</h2>' +
      '<div class="field">' +
      '<span class="f-label"><b>' + L('تصدير التقدّم', 'Fortschritt exportieren') + '</b><small>' + L('ملف JSON يحتوي كل شيء (احتياط أو نقل لجهاز آخر)', 'JSON-Datei mit allen Daten (Sicherung oder Umzug auf ein anderes Gerät)') + '</small></span>' +
      '<button type="button" class="btn btn-sm" id="btnExport">' + L('تصدير', 'Exportieren') + '</button>' +
      '</div>' +
      '<div class="field">' +
      '<span class="f-label"><b>' + L('استيراد التقدّم', 'Fortschritt importieren') + '</b><small>' + L('يستبدل البيانات الحالية بالملف المختار', 'Ersetzt die aktuellen Daten durch die gewählte Datei') + '</small></span>' +
      '<span><input type="file" id="fileImport" accept=".json,application/json" hidden>' +
      '<button type="button" class="btn btn-sm" id="btnImport">' + L('اختيار ملف', 'Datei wählen') + '</button></span>' +
      '</div>' +
      '</div>' +

      '<div class="card settings-grid danger-zone">' +
      '<h2><span class="ico">⚠️</span> ' + L('منطقة الخطر', 'Gefahrenbereich') + '</h2>' +
      '<div class="field">' +
      '<span class="f-label"><b>' + L('تصفير كل التقدّم', 'Gesamten Fortschritt zurücksetzen') + '</b><small>' + L('يحذف الدروس المكتملة، الإحصائيات، ودفتر الأخطاء', 'Löscht abgeschlossene Lektionen, Statistiken und das Fehlerheft') + '</small></span>' +
      '<button type="button" class="btn btn-sm btn-danger" id="btnReset">' + L('تصفير', 'Zurücksetzen') + '</button>' +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2><span class="ico">ℹ️</span> ' + L('عن التطبيق', 'Über die App') + '</h2>' +
      '<p style="margin:0;color:var(--muted);font-size:13.5px;line-height:1.9">' +
      esc(APP_NAME.ar) + L(' — أكاديمية IPv4 · نسخة 1.0', ' – IPv4-Akademie · Version 1.0') + '<br>' +
      UNITS.length + L(' وحدات · ', ' Einheiten · ') + TOTAL + L(' درسًا · يعمل بلا سيرفر.', ' Lektionen · läuft ohne Server.') + '<br>' +
      L('المحتوى يغطي IPv4 فقط: OSI/TCP-IP، التقسيم، VLSM، العناوين الخاصة — بلا VLAN أو توجيه أو IPv6 (حاليًا).',
        'Der Inhalt behandelt ausschließlich IPv4: OSI/TCP-IP, Subnetting, VLSM, private Adressen – derzeit ohne VLAN, Routing oder IPv6.') +
      (lang === 'de' ? '<br>Deutsch: Oberfläche und Einheit 0 vollständig übersetzt; die Einheiten 1–9 sind in Arbeit.' : '') +
      '</p>' +
      '<div class="about-brand">' +
      (BRAND.logo ? '<div class="about-logo"><img src="' + esc(BRAND.logo) + '" alt="' + esc(brandValue(BRAND.institute) || L('شعار المعهد', 'Logo des Instituts')) + '" onerror="this.parentNode.remove()"></div>' : '') +
      '<div><span class="k">' + L('المادة', 'Fach') + '</span><b>' + esc(subjectName()) + '</b> <span dir="ltr" class="fr">(' + esc(SUBJECT.fr) + ')</span></div>' +
      (BRAND.student ? '<div><span class="k">' + L('من إعداد', 'Erstellt von') + '</span><b>' + esc(brandValue(BRAND.student)) + '</b></div>' : '') +
      (BRAND.institute ? '<div><span class="k">' + L('المعهد', 'Institut') + '</span><b>' + esc(brandValue(BRAND.institute)) + '</b></div>' : '') +
      (BRAND.year ? '<div><span class="k">' + L('السنة', 'Jahr') + '</span><b><bdi dir="ltr">' + esc(BRAND.year) + '</bdi></b></div>' : '') +
      '</div>' +
      '</div>';
  }

  function bindSettings() {
    var lm = $('#setLessonMinutes');
    if (lm) lm.addEventListener('change', function () {
      var v = clamp(Number(lm.value) || 15, 5, 90);
      lm.value = v;
      state.settings.lessonMinutes = v;
      if (Timer.st.mode === 'lesson' && !Timer.st.running) {
        Timer.st.total = v * 60;
        Timer.st.remaining = v * 60;
      }
      save(); Timer.paint(); toast(L('تم الحفظ', 'Gespeichert'));
    });

    var pw = $('#setPomoWork');
    if (pw) pw.addEventListener('change', function () {
      var v = clamp(Number(pw.value) || 25, 5, 60);
      pw.value = v; state.settings.pomodoroWork = v; save(); toast(L('تم الحفظ', 'Gespeichert'));
    });

    var pb = $('#setPomoBreak');
    if (pb) pb.addEventListener('change', function () {
      var v = clamp(Number(pb.value) || 5, 1, 30);
      pb.value = v; state.settings.pomodoroBreak = v; save(); toast(L('تم الحفظ', 'Gespeichert'));
    });

    var snd = $('#setSound');
    if (snd) snd.addEventListener('change', function () {
      state.settings.sound = snd.checked; save();
      if (snd.checked) beep();
    });

    var th = $('#setTheme');
    if (th) th.addEventListener('change', function () {
      state.theme = th.value === 'light' ? 'light' : 'dark';
      applyTheme(); save();
    });

    var ex = $('#btnExport');
    if (ex) ex.addEventListener('click', function () {
      try {
        var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'netacademy-progress.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        toast(L('تم تصدير الملف', 'Datei exportiert'));
      } catch (e) { toast(L('تعذّر التصدير', 'Export fehlgeschlagen')); }
    });

    var imp = $('#btnImport');
    var file = $('#fileImport');
    if (imp && file) {
      imp.addEventListener('click', function () { file.click(); });
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          try {
            var data = JSON.parse(String(fr.result));
            if (!data || typeof data !== 'object') throw new Error('bad');
            localStorage.setItem(KEY, JSON.stringify(data));
            toast(L('تم الاستيراد — إعادة تحميل…', 'Importiert – Seite wird neu geladen…'));
            setTimeout(function () { location.reload(); }, 600);
          } catch (e) { toast(L('ملف غير صالح', 'Ungültige Datei')); }
        };
        fr.readAsText(f);
      });
    }

    var rs = $('#btnReset');
    if (rs) rs.addEventListener('click', function () {
      if (!confirm(L('هل تريد تصفير كل التقدّم؟ لا يمكن التراجع.', 'Gesamten Fortschritt zurücksetzen? Dies kann nicht rückgängig gemacht werden.'))) return;
      if (!confirm(L('تأكيد أخير: سيُحذف كل شيء بما فيه دفتر الأخطاء والإحصائيات.', 'Letzte Bestätigung: Alles wird gelöscht, einschließlich Fehlerheft und Statistiken.'))) return;
      try { localStorage.removeItem(KEY); } catch (e) {}
      state = JSON.parse(JSON.stringify(DEFAULT_STATE));
      drillSession = null;
      genState = { item: null, checked: false, ok: false, streak: 0, total: 0, correct: 0, type: 'random' };
      Timer.st = state.timer = Timer.fresh('lesson');
      applyTheme();
      save();
      render();
      renderNavBadges();
      toast(L('تم التصفير', 'Zurückgesetzt'));
    });
  }

  /* ---------------- المؤقّت (صفحة) ---------------- */

  function viewTimerPage() {
    var today = state.stats.days[dayKey(new Date())] || 0;
    return '' +
      '<div class="page-head"><h1>' + L('المؤقّت', 'Timer') + '</h1><p>' + L(
        'جلسة تركيز واحدة = 15 دقيقة. الهاتف بعيد، والهدف واحد.',
        'Eine Fokus-Sitzung = ' + state.settings.lessonMinutes + ' Minuten. Das Handy bleibt weg, das Ziel ist klar.'
      ) + '</p></div>' +
      '<div class="timer-page">' +
      timerPanel(false) +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + L('جلسات اليوم', 'Heutige Sitzungen') + '</div><div class="v">' + Math.floor(today / 60) + '<small>' + L(' دقيقة', ' Minuten') + '</small></div></div>' +
      '<div class="stat"><div class="k">' + L('وقت الدراسة الكلي', 'Gesamte Lernzeit') + '</div><div class="v">' + fmtDur(state.stats.seconds) + '</div></div>' +
      '<div class="stat"><div class="k">' + L('جلسات مكتملة', 'Abgeschlossene Sitzungen') + '</div><div class="v">' + state.stats.sessions + '</div></div>' +
      '</div>' +
      '<div class="tips">' +
      '<div class="tip"><b>' + L('لماذا 15 دقيقة؟', 'Warum 15 Minuten?') + '</b>' + L(
        'مدة قصيرة تكسر مقاومة البدء، وطويلة بما يكفي لتعلّم فكرة كاملة.',
        'Kurz genug, um den inneren Widerstand zu überwinden, und lang genug, um eine ganze Idee zu lernen.'
      ) + '</div>' +
      '<div class="tip"><b>Pomodoro</b>' + L(
        '25 دقيقة عمل + 5 راحة. فعّلها من الأزرار أعلاه عند الحاجة لجلسات أطول.',
        state.settings.pomodoroWork + ' Minuten Arbeit + ' + state.settings.pomodoroBreak + ' Minuten Pause. Aktiviere sie oben bei Bedarf für längere Sitzungen.'
      ) + '</div>' +
      '<div class="tip"><b>' + L('قاعدة واحدة', 'Eine Regel') + '</b>' + L(
        'لا تفتح شيئًا آخر أثناء العدّ. إذا انتهى الوقت، انتقل للتمارين فورًا.',
        'Öffne während des Countdowns nichts anderes. Wenn die Zeit abgelaufen ist, gehe direkt zu den Übungen.'
      ) + '</div>' +
      '</div>' +
      '</div>';
  }

  /* ---------------- الربط بعد العرض ---------------- */

  function afterRender(r) {
    if (r.name === 'lesson') {
      var id = r.arg;
      var b1 = $('#startDrills');
      var b2 = $('#redoDrills');
      if (b1) b1.addEventListener('click', function () { startDrills(id); });
      if (b2) b2.addEventListener('click', function () { startDrills(id); });
      if (drillSession && drillSession.lessonId === id) paintDrill();
    }
    if (r.name === 'generator') {
      var sel = $('#genType');
      if (sel) sel.addEventListener('change', function () {
        genState.type = sel.value;
        newGen();
      });
      if (!genState.item) newGen();
      else paintGen();
    }
    if (r.name === 'settings') bindSettings();
    if (r.name === 'notebook') {
      $$('[data-nb-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = Number(b.dataset.nbDel);
          state.notebook.splice(i, 1);
          save();
          render();
          renderNavBadges();
          toast(L('تم الحذف', 'Gelöscht'));
        });
      });
      var clr = $('#nbClear');
      if (clr) clr.addEventListener('click', function () {
        if (!confirm(L('مسح كل دفتر الأخطاء؟', 'Gesamtes Fehlerheft leeren?'))) return;
        state.notebook = [];
        save();
        render();
        renderNavBadges();
        toast(L('تم مسح الدفتر', 'Fehlerheft geleert'));
      });
    }
  }

  function render() {
    var r = parseRoute();
    setNav(r.name === '' ? 'home' : r.name);
    var view = $('#view');
    if (!view) return;

    if (r.name === 'home' || r.name === '') view.innerHTML = viewHome();
    else if (r.name === 'unit') view.innerHTML = viewUnit(Number(r.arg));
    else if (r.name === 'lesson') view.innerHTML = viewLesson(r.arg);
    else if (r.name === 'timer') view.innerHTML = viewTimerPage();
    else if (r.name === 'generator') view.innerHTML = viewGenerator();
    else if (r.name === 'notebook') view.innerHTML = viewNotebook();
    else if (r.name === 'stats') view.innerHTML = viewStats();
    else if (r.name === 'settings') view.innerHTML = viewSettings();
    else view.innerHTML = viewHome();

    afterRender(r);
    window.scrollTo(0, 0);
  }

  /* ---------------- التذييل: بصمة الطالب والمعهد ---------------- */

  function renderCredits() {
    var el = $('#footCredits');
    if (!el) return;

    var bits = [];
    bits.push('<span>' + L('المادة: ', 'Fach: ') + '<b>' + esc(subjectName()) + '</b> <span class="fr" dir="ltr">(' + esc(SUBJECT.fr) + ')</span></span>');
    if (BRAND.student) bits.push('<span>' + L('من إعداد: ', 'Erstellt von: ') + '<b>' + esc(brandValue(BRAND.student)) + '</b></span>');
    if (BRAND.institute) bits.push('<span>' + L('المعهد: ', 'Institut: ') + '<b>' + esc(brandValue(BRAND.institute)) + '</b></span>');
    if (BRAND.year) bits.push('<span>' + L('السنة: ', 'Jahr: ') + '<b><bdi dir="ltr">' + esc(BRAND.year) + '</bdi></b></span>');

    var media = '';
    if (BRAND.logo) {
      media += '<img class="credit-img logo" src="' + esc(BRAND.logo) + '" alt="' + L('شعار ', 'Logo: ') + esc(brandValue(BRAND.institute) || L('المعهد', 'Institut')) + '" onerror="this.remove()">';
    }
    if (BRAND.signature) {
      media += '<img class="credit-img sig" src="' + esc(BRAND.signature) + '" alt="' + esc(brandValue(BRAND.student) || L('التوقيع', 'Unterschrift')) + '" onerror="this.remove()">';
    }

    el.innerHTML = (media ? '<span class="credit-media">' + media + '</span>' : '') + bits.join('');

    var sub = $('#brandSub');
    if (sub && SUBJECT.fr) sub.textContent = SUBJECT.fr;

    var nm = $('#brandName');
    if (nm && APP_NAME.ar) nm.textContent = APP_NAME.ar;

    var fl = $('#footLine');
    if (fl) {
      fl.textContent = lang === 'de'
        ? APP_NAME.ar + ' — lokale App · ' + UNITS.length + ' Einheiten · nur IPv4'
        : APP_NAME.ar + ' — تطبيق محلي· ' + UNITS.length + ' وحدات · IPv4 فقط';
    }
  }

  /* ---------------- الأحداث العامة ---------------- */

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme === 'light' ? 'light' : 'dark';
    var b = $('#themeBtn');
    if (b) b.textContent = state.theme === 'light' ? '☀️' : '🌙';
  }

  var STATIC_I18N = {
    nav_home: ['الرئيسية', 'Startseite'],
    nav_timer: ['المؤقّت', 'Timer'],
    nav_generator: ['مولّد التمارين', 'Übungsgenerator'],
    nav_notebook: ['دفتر الأخطاء', 'Fehlerheft'],
    nav_stats: ['الإحصائيات', 'Statistiken'],
    nav_settings: ['الإعدادات', 'Einstellungen'],
    foot_saved: ['البيانات محفوظة في متصفحك', 'Daten werden im Browser gespeichert'],
    noscript: ['هذا التطبيق يحتاج تشغيل JavaScript في المتصفح.', 'Diese App benötigt JavaScript im Browser.']
  };

  function applyLangStatic() {
    var html = document.documentElement;
    html.lang = lang === 'de' ? 'de' : 'ar';
    html.dir = lang === 'de' ? 'ltr' : 'rtl';

    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (STATIC_I18N[k]) el.textContent = STATIC_I18N[k][lang === 'de' ? 1 : 0];
    });

    var nav = $('#nav');
    if (nav) nav.setAttribute('aria-label', L('التنقل', 'Navigation'));

    var tb = $('#themeBtn');
    if (tb) {
      tb.title = L('تبديل الوضع', 'Design wechseln');
      tb.setAttribute('aria-label', L('تبديل الوضع', 'Design wechseln'));
    }

    var lb = $('#langBtn');
    if (lb) {
      lb.title = L('تبديل اللغة', 'Sprache wechseln');
      lb.setAttribute('aria-label', L('تبديل اللغة بين العربية والألمانية (AR | DE)', 'Sprache wechseln: Arabisch / Deutsch (AR | DE)'));
      $$('[data-lang-opt]', lb).forEach(function (o) {
        o.classList.toggle('on', o.getAttribute('data-lang-opt') === lang);
      });
    }

    if (!(Timer && Timer.st && Timer.st.running)) document.title = appTitle();
  }

  function setLang(next) {
    lang = next === 'de' ? 'de' : 'ar';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    syncDrillLang();
    if (genState.item) genState.item = null;
    applyLangStatic();
    renderCredits();
    render();
    Timer.paint();
  }

  document.addEventListener('click', function (e) {
    var modeBtn = e.target.closest ? e.target.closest('[data-mode]') : null;
    if (modeBtn && modeBtn.closest('.timer-panel')) { Timer.setMode(modeBtn.dataset.mode); return; }

    if (e.target.closest && e.target.closest('#tStart')) { Timer.toggle(); return; }
    if (e.target.closest && e.target.closest('#tReset')) { Timer.reset(); return; }
  });

  document.addEventListener('keydown', function (e) {
    // مولّد التمارين
    if ($('#genBox')) {
      var it = genState.item;
      if (e.key === 'Enter') {
        var gi = $('#genInput');
        if (gi && it && !genState.checked) { genCheck(gi.value); e.preventDefault(); return; }
        if (genState.checked) { newGen(); e.preventDefault(); return; }
      }
      return;
    }

    // التمارين
    var s = drillSession;
    if (!s || !$('#drillBox') || s.finished) return;

    if (e.key === 'Enter') {
      if (!s.locked) {
        var inp = $('#drillInput');
        if (inp) { submitAnswer(inp.value); e.preventDefault(); }
      } else {
        var nb = $('#drillNext');
        if (nb) { nextDrill(); e.preventDefault(); }
      }
      return;
    }

    if (/^[1-9]$/.test(e.key) && !s.locked) {
      var d = s.drills[s.i];
      if (d && d.type === 'mcq') {
        var idx = Number(e.key) - 1;
        if (idx < d.options.length) { submitAnswer(idx); e.preventDefault(); }
      }
    }
  });

  var themeBtn = $('#themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    save();
  });

  var langBtn = $('#langBtn');
  if (langBtn) langBtn.addEventListener('click', function () {
    setLang(lang === 'de' ? 'ar' : 'de');
  });

  window.addEventListener('hashchange', render);

  /* ---------------- التشغيل ---------------- */

  applyTheme();
  applyLangStatic();
  Timer.init();
  renderCredits();
  renderNavBadges();
  render();
  Timer.paint();

  // فحص سريع: إن لم يوجد محتوى أصلًا
  if (!TOTAL) {
    var v = $('#view');
    if (v) v.innerHTML = '<div class="empty"><span class="big">⚠️</span>' + L(
      'لم يُحمَّل أي محتوى. تأكد من وجود ملفات <code>content/unit0.js … unit9.js</code> بجانب index.html.',
      'Es wurde kein Inhalt geladen. Prüfe, ob die Dateien <code>content/unit0.js … unit9.js</code> neben index.html liegen.'
    ) + '</div>';
  }
})();
