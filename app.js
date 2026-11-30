// ★ Apps Script 웹 앱 배포 후 받은 URL을 아래에 붙여넣으세요 (README 참고)
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwpr7TeGDeoHcyzKNgJ614XriTyIvdfOfMZ4oRsPC0Je6dpYQQHDd5vyqpEjSqT52b-5g/exec";

const $ = (selector) => document.querySelector(selector);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function isConfigured() {
  return SCRIPT_URL.startsWith("https://");
}

/* ---------- 시트에서 불러오기 (활용) ---------- */
async function loadRecords() {
  if (!isConfigured()) throw new Error("app.js의 SCRIPT_URL을 먼저 설정해 주세요.");
  const res = await fetch(SCRIPT_URL + "?action=list");
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "불러오기에 실패했어요.");
  return json.records;
}

/* ---------- 시트에 저장하기 ---------- */
async function saveRecord(data) {
  if (!isConfigured()) throw new Error("app.js의 SCRIPT_URL을 먼저 설정해 주세요.");
  await fetch(SCRIPT_URL, {
    method: "POST",
    mode: "no-cors", // Apps Script는 응답을 읽을 수 없어도 저장은 정상 처리됨
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(data),
  });
}

/* ---------- 홈 페이지 ---------- */
async function initHome() {
  const box = $("#summary");
  try {
    const records = await loadRecords();
    if (records.length === 0) {
      box.innerHTML = "아직 기록이 없어요. 첫 실험을 기록해 보세요.";
      return;
    }
    const latest = records[0];
    box.innerHTML =
      `지금까지 <strong>${records.length}개</strong>의 실험을 기록했어요.<br>` +
      `가장 최근 기록: <strong>${esc(latest.topic)}</strong>`;
  } catch (err) {
    box.textContent = "기록 요약을 불러오지 못했어요. (" + err.message + ")";
    box.classList.add("error");
  }
}

/* ---------- 기록 작성 페이지 ---------- */
function initWrite() {
  const form = $("#record-form");
  const status = $("#status");
  const submit = $("#submit");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const data = {
      topic: fd.get("topic").trim(),
      field: fd.get("field"),
      expected: fd.get("expected").trim(),
      result: fd.get("result").trim(),
      match: fd.get("match"),
      regret: fd.get("regret").trim(),
      impress: fd.get("impress").trim(),
    };

    if (!data.topic || !data.expected || !data.result) {
      status.className = "notice error";
      status.textContent = "실험 주제, 예상 결과, 실험 결과는 꼭 적어 주세요.";
      return;
    }

    submit.disabled = true;
    submit.textContent = "저장 중...";
    try {
      await saveRecord(data);
      status.className = "notice ok";
      status.textContent = "저장했어요. 기록 목록에서 확인해 보세요.";
      form.reset();
    } catch (err) {
      status.className = "notice error";
      status.textContent = "저장하지 못했어요. " + err.message;
    } finally {
      submit.disabled = false;
      submit.textContent = "기록 저장하기";
    }
  });
}

/* ---------- 기록 목록 / 통계 페이지 ---------- */
let allRecords = [];

function recordCard(r, index) {
  const bodyId = "body-" + index;
  return `
    <article class="record">
      <button class="record-head" aria-expanded="false" aria-controls="${bodyId}">
        <strong>${esc(r.topic)}</strong>
        <span class="meta">
          <span class="chip">${esc(r.field)}</span>
          <span class="chip match-${esc(r.match)}">예상과 ${esc(r.match)}</span>
          <span>${esc(r.time)}</span>
        </span>
      </button>
      <div class="record-body" id="${bodyId}" hidden>
        <h3>예상 결과</h3><p>${esc(r.expected)}</p>
        <h3>실험 결과</h3><p>${esc(r.result)}</p>
        <h3>아쉬웠던 점</h3><p>${esc(r.regret) || "적지 않았어요."}</p>
        <h3>인상 깊었던 점</h3><p>${esc(r.impress) || "적지 않았어요."}</p>
      </div>
    </article>`;
}

function renderList() {
  const keyword = $("#search").value.trim().toLowerCase();
  const field = $("#field-filter").value;
  const list = $("#list");

  const filtered = allRecords.filter((r) => {
    const text = (r.topic + " " + r.expected + " " + r.result).toLowerCase();
    return (!keyword || text.includes(keyword)) && (!field || r.field === field);
  });

  if (filtered.length === 0) {
    list.innerHTML = `<div class="notice">조건에 맞는 기록이 없어요.</div>`;
    return;
  }
  list.innerHTML = filtered.map(recordCard).join("");
}

function barRow(label, count, total) {
  const percent = total ? Math.round((count / total) * 100) : 0;
  return `
    <div class="bar-row">
      <div class="bar-label"><span>${esc(label)}</span><span>${count}개 (${percent}%)</span></div>
      <div class="bar"><span style="width:${percent}%"></span></div>
    </div>`;
}

function renderStats() {
  const total = allRecords.length;
  const stats = $("#stats");
  if (total === 0) {
    stats.innerHTML = `<div class="notice">통계를 보려면 먼저 기록을 저장해 주세요.</div>`;
    return;
  }

  const countBy = (key) => allRecords.reduce((acc, r) => {
    acc[r[key]] = (acc[r[key]] || 0) + 1;
    return acc;
  }, {});

  const byField = countBy("field");
  const byMatch = countBy("match");
  const matchRate = Math.round(((byMatch["일치"] || 0) / total) * 100);

  stats.innerHTML = `
    <div class="panel">
      <h2>예상이 그대로 맞은 비율</h2>
      <div class="big-number">${matchRate}%</div>
      <p class="sub">전체 ${total}개 중 ${byMatch["일치"] || 0}개</p>
    </div>
    <div class="panel">
      <h2>분야별 실험 수</h2>
      ${Object.entries(byField).map(([k, v]) => barRow(k, v, total)).join("")}
    </div>
    <div class="panel">
      <h2>예상과 결과 비교</h2>
      ${["일치", "부분일치", "불일치"].map((k) => barRow(k, byMatch[k] || 0, total)).join("")}
    </div>`;
}

async function initList() {
  const list = $("#list");
  const tabButtons = document.querySelectorAll(".tabs button");

  // 탭 전환 (상호작용 1)
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabButtons.forEach((b) => b.setAttribute("aria-selected", b === btn));
      $("#view-list").hidden = btn.dataset.view !== "list";
      $("#view-stats").hidden = btn.dataset.view !== "stats";
    });
  });

  // 카드 접기/펼치기 (상호작용 2)
  list.addEventListener("click", (event) => {
    const head = event.target.closest(".record-head");
    if (!head) return;
    const body = document.getElementById(head.getAttribute("aria-controls"));
    const open = head.getAttribute("aria-expanded") === "true";
    head.setAttribute("aria-expanded", String(!open));
    body.hidden = open;
  });

  $("#search").addEventListener("input", renderList);
  $("#field-filter").addEventListener("change", renderList);

  try {
    allRecords = await loadRecords();
    renderList();
    renderStats();
  } catch (err) {
    list.innerHTML = `<div class="notice error">기록을 불러오지 못했어요. ${esc(err.message)}</div>`;
  }
}

/* ---------- 페이지별 시작 ---------- */
const page = document.body.dataset.page;
if (page === "home") initHome();
if (page === "write") initWrite();
if (page === "list") initList();
