const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "tochka-rosta-v2";

const FIELD_IDS = [
  "avgCheck",
  "clientsDay",
  "workDays",
  "procMin",
  "masters",
  "salonShare",
  "materials",
  "rent",
  "other",
  "taxRate",
  "raise",
  "extraClients",
  "goal",
];

const els = Object.fromEntries(
  [
    ...FIELD_IDS,
    "taxLabel",
    "raiseLabel",
    "extraClientsLabel",
    "revenue",
    "expenses",
    "balance",
    "perHour",
    "netHour",
    "marginCheck",
    "revenueLabel",
    "balanceLabel",
    "rentLabel",
    "clientsHint",
    "extraClientsHint",
    "revCurrent",
    "revRaised",
    "barCurrent",
    "barRaised",
    "extraMonth",
    "extraYear",
    "scenarioPrice",
    "scenarioClients",
    "scenarioBoth",
    "betterHint",
    "neededCheck",
    "checkDiff",
    "neededClients",
    "clientsDiff",
    "beClients",
    "beCheck",
    "beBuffer",
    "fixedPerClient",
    "beHint",
    "breakdownBars",
    "breakdownNote",
    "copyBtn",
    "copyHint",
    "shareBtn",
    "shareBtn2",
    "resetBtn",
    "modeMaster",
    "modeSalon",
    "saveHint",
  ].map((id) => [id, $(id)])
);

let mode = "master"; // master | salon

function num(el) {
  const v = Number(el.value);
  return Number.isFinite(v) ? v : 0;
}

function formatRub(value, { signed = false } = {}) {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded).toLocaleString("ru-RU");
  if (signed) {
    const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
    return `${sign}${abs} ₽`;
  }
  return `${rounded < 0 ? "−" : ""}${abs} ₽`;
}

function formatNum(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("ru-RU", {
    maximumFractionDigits: digits,
    minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(1, digits),
  });
}

function balanceFrom({
  check,
  clientsDay,
  workDays,
  materials,
  rent,
  other,
  taxPct,
  masters,
  salonShare,
}) {
  const seats = mode === "salon" ? Math.max(masters, 0) : 1;
  const clientsMonth = clientsDay * workDays * seats;
  const grossRevenue = check * clientsMonth;
  const share = mode === "salon" ? Math.min(Math.max(salonShare, 0), 100) / 100 : 1;
  const revenue = grossRevenue * share;
  const materialsTotal = materials * clientsMonth;
  const tax = revenue * (taxPct / 100);
  const expenses = materialsTotal + rent + other + tax;
  const balance = revenue - expenses;
  return { seats, clientsMonth, grossRevenue, revenue, materialsTotal, tax, expenses, balance };
}

function setMode(next) {
  mode = next;
  els.modeMaster.classList.toggle("is-active", mode === "master");
  els.modeSalon.classList.toggle("is-active", mode === "salon");
  document.querySelectorAll(".salon-only").forEach((node) => {
    node.hidden = mode !== "salon";
  });
  els.clientsHint.textContent = mode === "salon" ? "(на одного мастера)" : "(на одного)";
  els.extraClientsHint.textContent = mode === "salon" ? "(на одного мастера)" : "(на одного)";
  els.rentLabel.textContent =
    mode === "salon" ? "Аренда / содержание салона за месяц, ₽" : "Аренда за месяц, ₽";
  els.revenueLabel.textContent =
    mode === "salon" ? "Выручка салона за месяц" : "Выручка за месяц";
  els.balanceLabel.textContent =
    mode === "salon" ? "Остаток салона" : "Расчётный остаток";
  calc();
  persist();
}

function calc() {
  const avgCheck = num(els.avgCheck);
  const clientsDay = num(els.clientsDay);
  const workDays = num(els.workDays);
  const procMin = num(els.procMin);
  const masters = num(els.masters);
  const salonShare = num(els.salonShare);
  const materials = num(els.materials);
  const rent = num(els.rent);
  const other = num(els.other);
  const taxPct = num(els.taxRate);
  const raise = num(els.raise);
  const extraClients = num(els.extraClients);
  const goal = num(els.goal);

  const base = balanceFrom({
    check: avgCheck,
    clientsDay,
    workDays,
    materials,
    rent,
    other,
    taxPct,
    masters,
    salonShare,
  });

  const hoursMonth =
    base.clientsMonth > 0 && procMin > 0 ? (base.clientsMonth * procMin) / 60 : 0;
  const perHour = procMin > 0 ? avgCheck / (procMin / 60) : 0;
  const netHour = hoursMonth > 0 ? base.balance / hoursMonth : 0;
  const marginCheck = avgCheck - materials - avgCheck * (taxPct / 100);

  els.taxLabel.textContent = `${taxPct}%`;
  els.raiseLabel.textContent = `+${raise.toLocaleString("ru-RU")} ₽`;
  els.extraClientsLabel.textContent = `+${formatNum(extraClients, 1)}`;

  els.revenue.textContent = formatRub(base.revenue);
  els.expenses.textContent = formatRub(base.expenses);
  els.balance.textContent = formatRub(base.balance);
  els.perHour.textContent = procMin > 0 ? formatRub(perHour) : "—";
  els.netHour.textContent = hoursMonth > 0 ? formatRub(netHour) : "—";
  els.marginCheck.textContent = avgCheck > 0 ? formatRub(marginCheck) : "—";

  renderBreakdown(base);

  // break-even
  const fixed = rent + other;
  const share = mode === "salon" ? Math.min(Math.max(salonShare, 0), 100) / 100 : 1;
  const seats = mode === "salon" ? Math.max(masters, 0) : 1;
  const unitMargin = avgCheck * share * (1 - taxPct / 100) - materials;
  let beClientsDay = null;
  let beCheck = null;

  if (unitMargin > 0 && workDays > 0 && seats > 0) {
    const beClientsMonth = fixed / unitMargin;
    beClientsDay = beClientsMonth / (workDays * seats);
  }

  if (base.clientsMonth > 0) {
    // 0 = check*clients*share*(1-t) - materials*clients - fixed
    // check = (fixed/clients + materials) / (share*(1-t))
    const taxFactor = 1 - taxPct / 100;
    const denom = share * taxFactor;
    if (denom > 0) {
      beCheck = (fixed / base.clientsMonth + materials) / denom;
    }
  }

  els.beClients.textContent =
    beClientsDay == null ? "—" : `${formatNum(beClientsDay, 2)} / день`;
  els.beCheck.textContent = beCheck == null ? "—" : formatRub(beCheck);

  if (beClientsDay != null && clientsDay > 0) {
    const bufferPct = ((clientsDay - beClientsDay) / beClientsDay) * 100;
    els.beBuffer.textContent = `${bufferPct >= 0 ? "+" : ""}${formatNum(bufferPct, 0)}%`;
  } else if (base.balance !== 0 && fixed > 0) {
    els.beBuffer.textContent = base.balance > 0 ? "в плюсе" : "в минусе";
  } else {
    els.beBuffer.textContent = "—";
  }

  els.fixedPerClient.textContent =
    base.clientsMonth > 0 ? formatRub(fixed / base.clientsMonth) : "—";

  if (unitMargin <= 0 && avgCheck > 0) {
    els.beHint.textContent =
      "Маржа с клиента ≤ 0: при таких материалах/налоге/доле салона объём не спасёт — сначала чек или доля.";
  } else if (beClientsDay != null) {
    els.beHint.textContent = `Окупаемость с ~${formatNum(beClientsDay, 1)} клиентов в день на ${
      mode === "salon" ? "мастера" : "человека"
    }. Всё выше — чистая прибыль.`;
  } else {
    els.beHint.textContent =
      "Введи чек, дни и расходы — посчитаем, с какого объёма работа окупается.";
  }

  // scenarios
  const onlyPrice = balanceFrom({
    check: avgCheck + raise,
    clientsDay,
    workDays,
    materials,
    rent,
    other,
    taxPct,
    masters,
    salonShare,
  });
  const onlyClients = balanceFrom({
    check: avgCheck,
    clientsDay: clientsDay + extraClients,
    workDays,
    materials,
    rent,
    other,
    taxPct,
    masters,
    salonShare,
  });
  const both = balanceFrom({
    check: avgCheck + raise,
    clientsDay: clientsDay + extraClients,
    workDays,
    materials,
    rent,
    other,
    taxPct,
    masters,
    salonShare,
  });

  const dPrice = onlyPrice.balance - base.balance;
  const dClients = onlyClients.balance - base.balance;
  const dBoth = both.balance - base.balance;

  els.scenarioPrice.textContent = formatRub(dPrice, { signed: true }) + "/мес";
  els.scenarioClients.textContent = formatRub(dClients, { signed: true }) + "/мес";
  els.scenarioBoth.textContent = formatRub(dBoth, { signed: true }) + "/мес";

  if (raise > 0 || extraClients > 0) {
    if (dPrice === dClients) {
      els.betterHint.textContent = "Оба рычага дают похожий эффект при текущих настройках.";
    } else if (dPrice > dClients) {
      els.betterHint.textContent = `Сейчас сильнее работает цена: на ${formatRub(
        dPrice - dClients
      )}/мес больше, чем рост только за счёт клиентов.`;
    } else {
      els.betterHint.textContent = `Сейчас сильнее работает поток клиентов: на ${formatRub(
        dClients - dPrice
      )}/мес больше, чем только повышение чека.`;
    }
  } else {
    els.betterHint.textContent = "Двинь слайдеры — увидишь, какой рычаг выгоднее.";
  }

  els.revCurrent.textContent = formatRub(base.revenue);
  els.revRaised.textContent = formatRub(both.revenue);
  const maxBar = Math.max(base.revenue, both.revenue, 1);
  els.barCurrent.style.width = `${(base.revenue / maxBar) * 100}%`;
  els.barRaised.style.width = `${(both.revenue / maxBar) * 100}%`;

  els.extraMonth.textContent = formatRub(dBoth, { signed: true });
  els.extraYear.textContent = formatRub(dBoth * 12);

  // goals
  const taxFactor = 1 - taxPct / 100;
  let neededCheck = 0;
  let neededClientsDay = 0;

  if (base.clientsMonth > 0 && taxFactor > 0 && share > 0) {
    // goal = check*clients*share*(1-t) - materials*clients - fixed
    // check = (goal + fixed + materials*clients) / (clients*share*(1-t))
    neededCheck =
      (goal + fixed + materials * base.clientsMonth) /
      (base.clientsMonth * share * taxFactor);
  }

  if (workDays > 0 && seats > 0 && unitMargin > 0) {
    // goal = clientsMonth * unitMargin - fixed
    // clientsMonth = (goal + fixed) / unitMargin
    const neededClientsMonth = (goal + fixed) / unitMargin;
    neededClientsDay = neededClientsMonth / (workDays * seats);
  }

  const checkDiff = neededCheck - avgCheck;
  const clientsDiff = neededClientsDay - clientsDay;

  els.neededCheck.textContent =
    base.clientsMonth > 0 && goal >= 0 ? formatRub(neededCheck) : "—";
  els.checkDiff.textContent =
    base.clientsMonth > 0
      ? `Разница с текущим чеком: ${formatRub(checkDiff)}`
      : "Сначала укажи клиентов и дни";

  els.neededClients.textContent =
    workDays > 0 && unitMargin > 0 ? formatNum(neededClientsDay, 2) : "—";
  els.clientsDiff.textContent =
    workDays > 0 && unitMargin > 0
      ? `Разница с текущей нагрузкой: ${formatNum(clientsDiff, 2)}`
      : "Нужны дни и положительная маржа с клиента";

  return {
    mode,
    avgCheck,
    clientsDay,
    workDays,
    procMin,
    masters,
    salonShare,
    materials,
    rent,
    other,
    taxPct,
    raise,
    extraClients,
    goal,
    revenue: base.revenue,
    expenses: base.expenses,
    balance: base.balance,
    perHour,
    netHour,
    marginCheck,
    dPrice,
    dClients,
    dBoth,
    neededCheck,
    checkDiff,
    neededClientsDay,
    clientsDiff,
    beClientsDay,
    beCheck,
  };
}

function renderBreakdown(base) {
  const parts = [
    { name: "Материалы", value: base.materialsTotal, color: "#0e6b6a" },
    { name: "Аренда / фикс.", value: num(els.rent), color: "#d4a84b" },
    { name: "Прочее", value: num(els.other), color: "#6b7c7c" },
    { name: "Налог", value: base.tax, color: "#c45c4a" },
  ];
  const total = parts.reduce((s, p) => s + Math.max(p.value, 0), 0);

  if (total <= 0) {
    els.breakdownBars.innerHTML = "";
    els.breakdownNote.textContent = "Появятся доли, когда заполняешь расходы.";
    return;
  }

  els.breakdownBars.innerHTML = parts
    .filter((p) => p.value > 0)
    .map((p) => {
      const pct = (p.value / total) * 100;
      return `<div class="bd-row">
        <div class="bd-meta"><span>${p.name}</span><strong>${formatRub(p.value)} · ${formatNum(pct, 0)}%</strong></div>
        <div class="bar track"><div class="bar fill" style="width:${pct}%;background:${p.color}"></div></div>
      </div>`;
    })
    .join("");
  els.breakdownNote.textContent = `Всего расходов: ${formatRub(total)}`;
}

function getState() {
  const state = { mode };
  FIELD_IDS.forEach((id) => {
    state[id] = els[id].value;
  });
  return state;
}

function applyState(state) {
  if (!state || typeof state !== "object") return;
  FIELD_IDS.forEach((id) => {
    if (state[id] != null && els[id]) els[id].value = state[id];
  });
  if (state.mode === "salon" || state.mode === "master") {
    setMode(state.mode);
  } else {
    calc();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
    els.saveHint.textContent = "Цифры сохранены в этом браузере";
  } catch {
    els.saveHint.textContent = "Не удалось сохранить локально";
  }
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    applyState(JSON.parse(raw));
    return true;
  } catch {
    return false;
  }
}

function encodeShare() {
  const json = JSON.stringify(getState());
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeShare(token) {
  try {
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    const json = decodeURIComponent(escape(atob(b64 + pad)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function shareUrl() {
  const url = new URL(window.location.href);
  url.hash = `d=${encodeShare()}`;
  return url.toString();
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
  els.copyHint.hidden = false;
  els.copyHint.textContent = okMsg;
  setTimeout(() => {
    els.copyHint.hidden = true;
  }, 2200);
}

function buildCopyText(data) {
  const lines = [
    `Мой расчёт — Точка роста (${data.mode === "salon" ? "салон" : "мастер"})`,
    "",
    `Средний чек: ${Math.round(data.avgCheck).toLocaleString("ru-RU")} ₽`,
    `Клиентов в день: ${formatNum(data.clientsDay, 1)}`,
    `Рабочих дней: ${data.workDays}`,
  ];
  if (data.mode === "salon") {
    lines.push(`Мастеров: ${data.masters}`);
    lines.push(`Доля салона: ${data.salonShare}%`);
  }
  lines.push(
    `Выручка: ${formatRub(data.revenue)}`,
    `Расходы: ${formatRub(data.expenses)}`,
    `Остаток: ${formatRub(data.balance)}`,
    `Чистый час: ${formatRub(data.netHour)}`,
    "",
    `Сценарий цена: ${formatRub(data.dPrice, { signed: true })}/мес`,
    `Сценарий клиенты: ${formatRub(data.dClients, { signed: true })}/мес`,
    `Оба рычага: ${formatRub(data.dBoth, { signed: true })}/мес`,
    `За год вместе: ${formatRub(data.dBoth * 12)}`,
    "",
    `Цель ${formatRub(data.goal)} → чек ${formatRub(data.neededCheck)} или ${formatNum(
      data.neededClientsDay,
      2
    )} клиентов/день`
  );
  return lines.join("\n");
}

function resetAll() {
  FIELD_IDS.forEach((id) => {
    els[id].value = "0";
  });
  setMode("master");
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  history.replaceState(null, "", window.location.pathname + window.location.search);
  els.saveHint.textContent = "Поля очищены";
  calc();
}

FIELD_IDS.forEach((id) => {
  els[id].addEventListener("input", () => {
    calc();
    persist();
  });
});

els.modeMaster.addEventListener("click", () => setMode("master"));
els.modeSalon.addEventListener("click", () => setMode("salon"));
els.resetBtn.addEventListener("click", resetAll);

els.copyBtn.addEventListener("click", () => {
  copyText(buildCopyText(calc()), "Результат скопирован");
});

function onShare() {
  copyText(shareUrl(), "Ссылка с цифрами скопирована");
}

els.shareBtn.addEventListener("click", onShare);
els.shareBtn2.addEventListener("click", onShare);

(function init() {
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash.includes("=") ? hash : "");
  const token = params.get("d") || (hash.startsWith("d=") ? hash.slice(2) : "");
  if (token) {
    const shared = decodeShare(token);
    if (shared) {
      applyState(shared);
      els.saveHint.textContent = "Открыты цифры из ссылки — можно править и сохранить";
      persist();
      return;
    }
  }
  if (!loadSaved()) {
    setMode("master");
  }
})();
