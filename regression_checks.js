
"use strict";

/* ------------------------------------------------------------------
   Feature contract (same rules as the low-code version)
   title    : required, 3-60 Unicode characters after trimming
              (invisible characters do not count; one emoji counts as 1)
   priority : Low | Medium | High
   deadline : required, YYYY-MM-DD, real date, not earlier than today
   duplicate: same title (case-insensitive, trimmed) + same deadline
------------------------------------------------------------------- */

var TITLE_MIN = 3;
var TITLE_MAX = 60;
var PRIORITIES = ["Low", "Medium", "High"];

/* ---------- 1. Input validation (pure, no DOM) ---------- */

function pad2(n) { return n < 10 ? "0" + n : String(n); }

function todayString(now) {
  var d = now || new Date();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

function isRealDate(value) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) { return false; }
  var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  var dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

/* Stored form of a title: Unicode NFC, control characters removed, trimmed.
   (Fix F3: "Café" typed in two different Unicode forms is now the same text.) */
function normalizeTitle(title) {
  return String(title).normalize("NFC").replace(/\p{Cc}/gu, "").trim();
}

/* Fix F1: characters that print nothing (zero-width spaces, format characters,
   blank-looking fillers) do not count as content. */
function hasVisibleCharacter(title) {
  return /[^\s\p{Cc}\p{Cf}\u3164\u2800\u115F\u1160]/u.test(title);
}

/* Fix F2: length in Unicode characters (code points), not UTF-16 units,
   so one emoji counts as 1. Invisible format characters are not counted. */
function titleLength(title) {
  return Array.from(title.replace(/\p{Cf}/gu, "")).length;
}

/* Duplicate rule: same title (ignoring case and invisible characters) + same deadline. */
function duplicateKey(title, deadline) {
  return normalizeTitle(title).replace(/\p{Cf}/gu, "").toLowerCase() + "|" + deadline;
}

/* Returns an array of error strings. Empty array means valid. */
function validateTask(input, existingTasks, today) {
  var errors = [];
  var title = normalizeTitle(input.title);
  var length = titleLength(title);

  if (!hasVisibleCharacter(title)) {
    errors.push("Title is required.");
  } else if (length < TITLE_MIN) {
    errors.push("Title must be at least " + TITLE_MIN + " characters.");
  } else if (length > TITLE_MAX) {
    errors.push("Title must be at most " + TITLE_MAX + " characters.");
  }

  if (PRIORITIES.indexOf(input.priority) === -1) {
    errors.push("Choose a priority: Low, Medium or High.");
  }

  if (!input.deadline) {
    errors.push("Deadline is required.");
  } else if (!isRealDate(input.deadline)) {
    errors.push("Deadline must be a real date in the format YYYY-MM-DD.");
  } else if (input.deadline < today) {
    errors.push("Deadline cannot be in the past.");
  }

  if (errors.length === 0) {
    var key = duplicateKey(title, input.deadline);
    for (var i = 0; i < existingTasks.length; i++) {
      if (duplicateKey(existingTasks[i].title, existingTasks[i].deadline) === key) {
        errors.push("This task already exists with the same deadline.");
        break;
      }
    }
  }
  return errors;
}

/* ---------- 2. Core logic (pure, no DOM) ---------- */

/* Returns { ok: true, tasks: newList } or { ok: false, errors: [...] }.
   The existing list is never modified when validation fails. */
function addTask(tasks, input, today) {
  var errors = validateTask(input, tasks, today);
  if (errors.length > 0) {
    return { ok: false, errors: errors };
  }
  var task = {
    title: normalizeTitle(input.title),
    priority: input.priority,
    deadline: input.deadline
  };
  return { ok: true, tasks: tasks.concat([task]) };
}


var today="2026-12-05", D1="2026-12-06", D0="2026-12-04";
var list=[];
function run(id,title,pri,dl,expectOk,fresh){
  if(fresh) list=[];
  var before=list.length;
  var r=addTask(list,{title:title,priority:pri,deadline:dl},today);
  if(r.ok) list=r.tasks;
  var pass=(r.ok===expectOk)&&(r.ok?list.length===before+1:list.length===before);
  console.log(id.padEnd(5),(r.ok?"added":"rejected").padEnd(9),("size="+list.length).padEnd(7),pass?"PASS":"FAIL", r.ok?"":"| "+r.errors.join(" | "));
}
console.log("-- original suite T1-T10 --");
run("T1","Write SE report","High",D1,true,true);
run("T2","abc","Low",today,true);
run("T3","ab","Low",D1,false);
run("T4","A".repeat(60),"Medium",D1,true);
run("T5","A".repeat(61),"Medium",D1,false);
run("T6","   ","High",D1,false);
run("T7","Old task","Low",D0,false);
run("T8","  WRITE se report  ","High",D1,false);
run("T9","<b>Hi</b>","Low",D1,true);
run("T10","No date task","Medium","",false);
console.log("-- regression tests from review --");
run("T11","\u200b\u200b\u200b","Low",D1,false,true);
run("T12a","\u{1F600}".repeat(31),"Low",D1,true,true);
run("T12b","\u{1F600}".repeat(60),"Low",D1,true,true);
run("T12c","\u{1F600}".repeat(61),"Low",D1,false,true);
run("T13a","Caf\u00e9","Low",D1,true,true);
run("T13b","Cafe\u0301","Low",D1,false);
run("T14a","Write SE report","Low",D1,true,true);
run("T14b","Write\u200b SE report","Low",D1,false);
console.log("-- behaviour that must NOT change --");
run("N1","a b","Low",D1,true,true);
run("N2","ab ","Low",D1,false,true);
run("N3","Hello \u{1F468}\u200D\u{1F469}\u200D\u{1F467} family","Low",D1,true,true);
