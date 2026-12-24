/* ============================================================
   validate.js — فحص محتوى المنهج داخل المتصفح (بلا Node)
   ============================================================ */
(function () {
  'use strict';

  var units = (window.CURRICULUM || []).slice().sort(function (a, b) { return a.unit - b.unit; });
  var errors = [];
  var warnings = [];

  function err(msg) { errors.push(msg); }
  function warn(msg) { warnings.push(msg); }

  function isStr(x) { return typeof x === 'string' && x.trim().length > 0; }

  if (!units.length) {
    err('لم يُحمَّل أي محتوى: window.CURRICULUM فارغ. تحقّق من مسارات ملفات content/*.js.');
  }

  var ids = Object.create(null);
  var questions = Object.create(null);

  var perUnit = [];
  var totals = { units: 0, lessons: 0, theory: 0, drills: 0, mcq: 0, input: 0, minutes: 0 };

  units.forEach(function (u, ui) {
    var row = { unit: u.unit, title: u.title, lessons: 0, drills: 0, mcq: 0, input: 0, problems: 0, warnings: 0 };

    if (typeof u.unit !== 'number') err('وحدة بلا رقم صحيح (index ' + ui + ').');
    if (!isStr(u.title)) err('الوحدة ' + u.unit + ': title فارغ.');
    if (!isStr(u.subtitle)) warn('الوحدة ' + u.unit + ': subtitle فارغ.');
    if (typeof u.hours !== 'number' || u.hours <= 0) warn('الوحدة ' + u.unit + ': hours غير صالح.');
    if (!Array.isArray(u.lessons) || !u.lessons.length) {
      err('الوحدة ' + u.unit + ': لا توجد دروس.');
      perUnit.push(row);
      return;
    }

    if (u.unit !== ui) {
      err('ترتيب الوحدات غير متسلسل: المتوقع ' + ui + ' لكن الموجود ' + u.unit + '.');
    }

    u.lessons.forEach(function (l, li) {
      row.lessons++;
      var tag = 'الدرس ' + (l && l.id ? l.id : '(' + u.unit + '#' + li + ')');

      if (!isStr(l.id)) { err(tag + ': id فارغ.'); }
      else {
        if (ids[l.id]) err('معرّف مكرّر: ' + l.id + ' (يظهر أكثر من مرة).');
        ids[l.id] = true;
        if (String(l.id).indexOf(u.unit + '.') !== 0) {
          warn('الدرس ' + l.id + ': المعرّف لا يبدأ برقم وحدته (' + u.unit + '.).');
        }
      }

      if (!isStr(l.title)) err(tag + ': title فارغ.');
      if (!isStr(l.goal)) err(tag + ': goal فارغ.');
      if (typeof l.minutes !== 'number' || l.minutes <= 0) warn(tag + ': minutes غير صالح.');
      else totals.minutes += l.minutes;

      if (!Array.isArray(l.theory) || l.theory.length < 3) {
        err(tag + ': theory يجب أن تحتوي 3 عناصر على الأقل.');
      } else {
        l.theory.forEach(function (t, i) {
          if (!isStr(t)) err(tag + ': عنصر theory رقم ' + (i + 1) + ' فارغ.');
          if (typeof t === 'string' && t.indexOf('\n') !== -1) {
            err(tag + ': theory رقم ' + (i + 1) + ' يحتوي سطرًا مكسورًا (\\n داخل السلسلة).');
          }
        });
        totals.theory += l.theory.length;
      }

      if (!l.example || typeof l.example !== 'object') {
        err(tag + ': لا يوجد example.');
      } else {
        if (!isStr(l.example.given)) err(tag + ': example.given فارغ.');
        if (!Array.isArray(l.example.steps) || l.example.steps.length < 1) err(tag + ': example.steps فارغة.');
        else l.example.steps.forEach(function (s, i) {
          if (!isStr(s)) err(tag + ': example.steps رقم ' + (i + 1) + ' فارغ.');
        });
        if (!isStr(l.example.answer)) err(tag + ': example.answer فارغ.');
      }

      if (!Array.isArray(l.drills) || l.drills.length < 3) {
        err(tag + ': drills يجب أن تحتوي 3 تمارين على الأقل.');
      } else {
        var uInput = 0, uMcq = 0;
        l.drills.forEach(function (d, di) {
          row.drills++;
          totals.drills++;
          var dtag = tag + ' · تمرين ' + (di + 1);

          if (!d || typeof d !== 'object') { err(dtag + ': غير صالح.'); return; }
          if (!isStr(d.q)) err(dtag + ': السؤال (q) فارغ.');
          if (d.type !== 'mcq' && d.type !== 'input') err(dtag + ': type يجب أن يكون mcq أو input (الموجود: ' + d.type + ').');
          if (!isStr(d.explain)) warn(dtag + ': لا يوجد explain.');

          if (d.q && typeof d.q === 'string') {
            var key = String(d.q).trim();
            if (questions[key]) warn('سؤال مكرّر نصًا: «' + key.slice(0, 60) + '…»');
            questions[key] = true;
          }

          if (d.type === 'mcq') {
            uMcq++; row.mcq++; totals.mcq++;
            if (!Array.isArray(d.options) || d.options.length < 2) {
              err(dtag + ': options يجب أن تحتوي خيارين على الأقل.');
            } else {
              d.options.forEach(function (o, oi) {
                if (!isStr(o)) err(dtag + ': الخيار ' + (oi + 1) + ' فارغ.');
              });
              if (typeof d.answer !== 'number' || d.answer < 0 || d.answer >= d.options.length) {
                err(dtag + ': answer (index) خارج نطاق الخيارات.');
              }
              if (new Set(d.options).size !== d.options.length) warn(dtag + ': خيارات مكرّرة.');
            }
          } else if (d.type === 'input') {
            uInput++; row.input++; totals.input++;
            if (!isStr(d.answer)) err(dtag + ': answer فارغ.');
            if (d.accept && !Array.isArray(d.accept)) err(dtag + ': accept يجب أن يكون مصفوفة.');
            if (Array.isArray(d.accept)) {
              d.accept.forEach(function (a, ai) {
                if (!isStr(a)) err(dtag + ': accept رقم ' + (ai + 1) + ' فارغ.');
              });
            }
            if (isStr(d.answer) && /\s{2,}/.test(d.answer)) warn(dtag + ': answer يحتوي فراغات متعددة.');
          }

          if (isStr(d.explain) && /\bundefined\b|\bNaN\b/.test(d.explain)) {
            warn(dtag + ': explain يحتوي undefined/NaN.');
          }
        });

        if (uInput === 0) warn(tag + ': كل تمارينه اختيار من متعدد (بلا input) — يضعف الاسترجاع النشط.');
        if (uMcq === 0) warn(tag + ': كل تمارينه كتابية (بلا mcq) — أضف تمرينًا مفاهيميًا.');
      }
    });

    totals.units++;
    totals.lessons += row.lessons;
    perUnit.push(row);
  });

  // فحص الوحدات المفقودة 0..9
  for (var n = 0; n <= 9; n++) {
    if (!units.some(function (u) { return u.unit === n; })) err('الوحدة ' + n + ' مفقودة.');
  }

  // حساب المشاكل لكل وحدة (تقريبي من الرسائل)
  perUnit.forEach(function (r) {
    errors.forEach(function (m) {
      if (m.indexOf('الوحدة ' + r.unit) !== -1 || m.indexOf('الدرس ' + r.unit + '.') !== -1) r.problems++;
    });
    warnings.forEach(function (m) {
      if (m.indexOf('الوحدة ' + r.unit) !== -1 || m.indexOf('الدرس ' + r.unit + '.') !== -1) r.warnings++;
    });
  });

  /* ---------------- Einheit 0 auf Deutsch ---------------- */
  var deUnits = Array.isArray(window.CURRICULUM_DE)
    ? window.CURRICULUM_DE.slice().sort(function (a, b) {
      return (a && a.unit || 0) - (b && b.unit || 0);
    })
    : [];
  var de = { present: deUnits.length > 0, title: '', lessons: 0, drills: 0, mcq: 0, input: 0, problems: 0, warnings: 0 };
  var deErrBefore = errors.length;
  var deWarnBefore = warnings.length;

  function hasArabic(s) { return /[\u0600-\u06FF]/.test(String(s == null ? '' : s)); }

  if (!deUnits.length) {
    err('DE · Fehlende deutsche Übersetzung: content/unit0.de.js (Einheit 0) wurde nicht geladen.');
  } else {
    var de0 = null;
    deUnits.forEach(function (u) { if (u && u.unit === 0) de0 = u; });
    if (!de0) err('DE · Einheit 0 fehlt in window.CURRICULUM_DE.');
    if (deUnits.length !== 1) warn('DE · CURRICULUM_DE sollte derzeit nur Einheit 0 enthalten (' + deUnits.length + ' Einträge gefunden).');

    var ar0 = null;
    units.forEach(function (u) { if (u.unit === 0) ar0 = u; });

    if (de0) {
      de.title = de0.title || '';
      if (!isStr(de0.title)) err('DE · Einheit 0: title fehlt.');
      else if (hasArabic(de0.title)) err('DE · Einheit 0: title enthält arabischen Text.');
      if (!isStr(de0.subtitle)) err('DE · Einheit 0: subtitle fehlt.');
      else if (hasArabic(de0.subtitle)) err('DE · Einheit 0: subtitle enthält arabischen Text.');
      if (typeof de0.hours !== 'number' || de0.hours <= 0) err('DE · Einheit 0: hours ungültig.');
      if (!Array.isArray(de0.lessons) || !de0.lessons.length) {
        err('DE · Einheit 0: keine Lektionen.');
      } else if (ar0) {
        if (de0.lessons.length !== ar0.lessons.length) {
          err('DE · Einheit 0: Lektionsanzahl (' + de0.lessons.length + ') ≠ Original (' + ar0.lessons.length + ').');
        }
        var deQuestions = Object.create(null);
        de0.lessons.forEach(function (l, li) {
          de.lessons++;
          var als = (ar0.lessons || [])[li] || null;
          var tag = 'DE · Lektion ' + (l && l.id ? l.id : '#' + (li + 1));
          if (!l || typeof l !== 'object') { err(tag + ': ungültig.'); return; }
          if (!isStr(l.id)) err(tag + ': id fehlt.');
          else if (als && l.id !== als.id) err(tag + ': id ≠ Original (' + als.id + ').');
          ['title', 'goal'].forEach(function (f) {
            if (!isStr(l[f])) err(tag + ': ' + f + ' fehlt.');
            else if (hasArabic(l[f])) err(tag + ': ' + f + ' enthält arabischen Text.');
          });
          if (typeof l.minutes !== 'number' || l.minutes <= 0) err(tag + ': minutes ungültig.');
          else if (als && typeof als.minutes === 'number' && l.minutes !== als.minutes) warn(tag + ': minutes ≠ Original.');

          if (!Array.isArray(l.theory) || l.theory.length < 3) {
            err(tag + ': theory braucht mindestens 3 Punkte.');
          } else {
            l.theory.forEach(function (t, ti) {
              if (!isStr(t)) err(tag + ': theory ' + (ti + 1) + ' ist leer.');
              else {
                if (t.indexOf('\n') !== -1) err(tag + ': theory ' + (ti + 1) + ' enthält einen Zeilenumbruch.');
                if (hasArabic(t)) err(tag + ': theory ' + (ti + 1) + ' enthält arabischen Text.');
              }
            });
            if (als && Array.isArray(als.theory) && l.theory.length !== als.theory.length) {
              warn(tag + ': Anzahl theory-Punkte (' + l.theory.length + ') ≠ Original (' + als.theory.length + ').');
            }
          }

          if (!l.example || typeof l.example !== 'object') {
            err(tag + ': example fehlt.');
          } else {
            if (!isStr(l.example.given)) err(tag + ': example.given fehlt.');
            else if (hasArabic(l.example.given)) err(tag + ': example.given enthält arabischen Text.');
            if (!Array.isArray(l.example.steps) || !l.example.steps.length) {
              err(tag + ': example.steps fehlen.');
            } else {
              l.example.steps.forEach(function (st, si) {
                if (!isStr(st)) err(tag + ': example.steps ' + (si + 1) + ' ist leer.');
                else if (hasArabic(st)) err(tag + ': example.steps ' + (si + 1) + ' enthält arabischen Text.');
              });
              if (als && als.example && Array.isArray(als.example.steps) && l.example.steps.length !== als.example.steps.length) {
                warn(tag + ': Anzahl example.steps (' + l.example.steps.length + ') ≠ Original (' + als.example.steps.length + ').');
              }
            }
            if (!isStr(l.example.answer)) err(tag + ': example.answer fehlt.');
            else if (hasArabic(l.example.answer)) err(tag + ': example.answer enthält arabischen Text.');
          }

          if (!Array.isArray(l.drills) || l.drills.length < 3) {
            err(tag + ': drills brauchen mindestens 3 Übungen.');
          } else {
            if (als && Array.isArray(als.drills) && l.drills.length !== als.drills.length) {
              err(tag + ': Übungsanzahl (' + l.drills.length + ') ≠ Original (' + als.drills.length + ').');
            }
            l.drills.forEach(function (d, di) {
              de.drills++;
              var dtag = tag + ' · Übung ' + (di + 1);
              var ad = (als && Array.isArray(als.drills)) ? als.drills[di] : null;
              if (!d || typeof d !== 'object') { err(dtag + ': ungültig.'); return; }
              ['q', 'explain'].forEach(function (f) {
                if (!isStr(d[f])) err(dtag + ': ' + f + ' fehlt.');
                else if (hasArabic(d[f])) err(dtag + ': ' + f + ' enthält arabischen Text.');
              });
              if (d.type !== 'mcq' && d.type !== 'input') err(dtag + ': type muss mcq oder input sein.');
              if (ad && ad.type !== d.type) err(dtag + ': type ≠ Original (' + ad.type + ').');
              if (isStr(d.q)) {
                var qkey = String(d.q).trim();
                if (deQuestions[qkey]) warn('DE · Frage doppelt: «' + qkey.slice(0, 60) + '…»');
                deQuestions[qkey] = true;
              }
              if (d.type === 'mcq') {
                de.mcq++;
                if (!Array.isArray(d.options) || d.options.length < 2) {
                  err(dtag + ': options brauchen mindestens 2 Einträge.');
                } else {
                  d.options.forEach(function (o, oi) {
                    if (!isStr(o)) err(dtag + ': Option ' + (oi + 1) + ' ist leer.');
                    else if (hasArabic(o)) err(dtag + ': Option ' + (oi + 1) + ' enthält arabischen Text.');
                  });
                  if (new Set(d.options).size !== d.options.length) err(dtag + ': Optionen doppelt.');
                  if (ad && Array.isArray(ad.options) && d.options.length !== ad.options.length) {
                    err(dtag + ': Optionsanzahl (' + d.options.length + ') ≠ Original (' + ad.options.length + ').');
                  }
                }
                if (typeof d.answer !== 'number' || d.answer < 0 || (Array.isArray(d.options) && d.answer >= d.options.length)) {
                  err(dtag + ': answer (Index) ungültig.');
                } else if (ad && typeof ad.answer === 'number' && ad.answer !== d.answer) {
                  err(dtag + ': answer-Index ≠ Original (' + ad.answer + ' → ' + d.answer + ').');
                }
              } else if (d.type === 'input') {
                de.input++;
                if (!isStr(d.answer)) err(dtag + ': answer fehlt.');
                else {
                  if (hasArabic(d.answer)) err(dtag + ': answer enthält arabischen Text.');
                  if (ad && d.answer !== ad.answer) err(dtag + ': answer ≠ Original (' + ad.answer + ' → ' + d.answer + ').');
                }
                if (d.accept && !Array.isArray(d.accept)) err(dtag + ': accept muss ein Array sein.');
                if (Array.isArray(d.accept)) {
                  d.accept.forEach(function (a, ai) {
                    if (!isStr(a)) err(dtag + ': accept ' + (ai + 1) + ' ist leer.');
                    else if (hasArabic(a)) err(dtag + ': accept ' + (ai + 1) + ' enthält arabischen Text.');
                  });
                  if (ad && Array.isArray(ad.accept) && JSON.stringify(ad.accept) !== JSON.stringify(d.accept)) {
                    err(dtag + ': accept ≠ Original.');
                  }
                }
              }
            });
          }
        });
      }
    }
  }
  de.problems = errors.length - deErrBefore;
  de.warnings = warnings.length - deWarnBefore;

  /* ---------------- العرض ---------------- */

  var verdict = document.getElementById('verdict');
  var okAll = errors.length === 0;
  verdict.className = 'verdict ' + (okAll ? 'pass' : 'fail');
  verdict.innerHTML = (okAll
    ? '✓ المحتوى سليم — ' + totals.lessons + ' درسًا · ' + totals.drills + ' تمرينًا'
    : '✕ وُجد ' + errors.length + ' خطأ يجب إصلاحه') +
    '<small>' + (warnings.length ? warnings.length + ' تحذير (لا يمنع التشغيل) · ' : '') +
    'Deutsch (Einheit 0): ' + (de.present
      ? de.lessons + ' Lektionen · ' + de.drills + ' Übungen · ' + de.problems + ' Fehler · ' + de.warnings + ' Warnungen'
      : 'nicht geladen') +
    ' · آخر فحص: ' + new Date().toLocaleString('ar') + '</small>';

  document.getElementById('summary').innerHTML =
    '<div class="stat-grid" style="margin-bottom:20px">' +
    '<div class="stat"><div class="k">الوحدات</div><div class="v">' + totals.units + '</div></div>' +
    '<div class="stat"><div class="k">الدروس</div><div class="v">' + totals.lessons + '</div></div>' +
    '<div class="stat"><div class="k">التمارين</div><div class="v">' + totals.drills + '</div></div>' +
    '<div class="stat"><div class="k">اختيار / كتابة</div><div class="v">' + totals.mcq + ' / ' + totals.input + '</div></div>' +
    '<div class="stat"><div class="k">وقت المحتوى</div><div class="v">' + totals.minutes + '<small> د</small></div></div>' +
    '</div>';

  var rows = perUnit.map(function (r) {
    return '<tr>' +
      '<td class="num">' + r.unit + '</td>' +
      '<td>' + (r.title || '—') + '</td>' +
      '<td class="num">' + r.lessons + '</td>' +
      '<td class="num">' + r.drills + '</td>' +
      '<td class="num">' + r.mcq + '</td>' +
      '<td class="num">' + r.input + '</td>' +
      '<td class="num ' + (r.problems ? 'bad' : 'ok') + '">' + (r.problems ? r.problems : '✓') + '</td>' +
      '<td class="num ' + (r.warnings ? 'warn' : 'ok') + '">' + (r.warnings ? r.warnings : '✓') + '</td>' +
      '</tr>';
  }).join('');

  document.getElementById('table').innerHTML =
    '<div class="card" style="margin-bottom:18px">' +
    '<h2>التفصيل حسب الوحدة</h2>' +
    '<p class="muted scroll-hint">اسحب الجدول أفقيًا لعرض بقية الأعمدة ↔</p>' +
    '<div class="table-scroll"><table><thead><tr>' +
    '<th class="num">#</th><th>العنوان</th><th class="num">دروس</th><th class="num">تمارين</th>' +
    '<th class="num">MCQ</th><th class="num">Input</th><th class="num">أخطاء</th><th class="num">تحذيرات</th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>' +
    '<div class="card" style="margin-top:18px">' +
    '<h2>النسخة الألمانية · الوحدة 0 (DE)</h2>' +
    (de.present
      ? '<div class="table-scroll"><table><thead><tr>' +
        '<th class="num">#</th><th>Titel</th><th class="num">Lektionen</th><th class="num">Übungen</th>' +
        '<th class="num">MCQ</th><th class="num">Input</th><th class="num">Fehler</th><th class="num">Warnungen</th>' +
        '</tr></thead><tbody><tr>' +
        '<td class="num">0</td>' +
        '<td>' + esc(de.title || '—') + '</td>' +
        '<td class="num">' + de.lessons + '</td>' +
        '<td class="num">' + de.drills + '</td>' +
        '<td class="num">' + de.mcq + '</td>' +
        '<td class="num">' + de.input + '</td>' +
        '<td class="num ' + (de.problems ? 'bad' : 'ok') + '">' + (de.problems ? de.problems : '✓') + '</td>' +
        '<td class="num ' + (de.warnings ? 'warn' : 'ok') + '">' + (de.warnings ? de.warnings : '✓') + '</td>' +
        '</tr></tbody></table></div>' +
        '<p class="muted" style="margin:10px 0 0;font-size:12.5px">Geprüft: gleiche Lektions-IDs und -Reihenfolge, gleiche Aufgabentypen, gleiche Antworten und Options-Indizes, keine arabischen Resttexte.</p>'
      : '<p class="muted" style="margin:0">Datei <code>content/unit0.de.js</code> wurde nicht geladen.</p>') +
    '</div>';

  var issuesHtml = '';
  if (errors.length) {
    issuesHtml += '<div class="card" style="border-color:var(--danger)"><h2 class="bad">أخطاء (' + errors.length + ')</h2>' +
      '<div class="issues">' + errors.map(function (m) { return '<div class="issue err">✕ ' + esc(m) + '</div>'; }).join('') + '</div></div>';
  }
  if (warnings.length) {
    issuesHtml += '<div class="card"><h2 class="warn">تحذيرات (' + warnings.length + ')</h2>' +
      '<div class="issues">' + warnings.slice(0, 80).map(function (m) { return '<div class="issue wrn">⚠ ' + esc(m) + '</div>'; }).join('') +
      (warnings.length > 80 ? '<div class="issue wrn">… و' + (warnings.length - 80) + ' تحذيرًا آخر.</div>' : '') +
      '</div></div>';
  }
  if (!errors.length && !warnings.length) {
    issuesHtml = '<div class="card"><h2 class="ok">لا مشاكل</h2><p class="muted" style="margin:0">كل الدروس تحتوي هدفًا وشرحًا ومثالًا و3 تمارين صالحة على الأقل، وكل التمارين فيها جواب وشرح.</p></div>';
  }
  document.getElementById('issues').innerHTML = issuesHtml;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
})();
