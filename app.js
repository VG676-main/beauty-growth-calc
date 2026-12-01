const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "tochka-rosta-v5";

/**
 * Обычная — один мастер, простой путь как в скринах (+ день/неделя).
 * Про / один — те же формулы + безубыточность, рычаги, чистый час.
 * Про / вдвоём — клиенты и выручка на ВСЮ точку, аренда общая, остаток делится.
 *
 * clientsWeek = clientsDay * daysPerWeek
 * clientsMonth = clientsDay * workDays
 */

const FIELD_IDS = [
  "avgCheck",
  "clientsDay",
  "clientsWeek",
  "daysPerWeek",
  "workDays",
  "procMin",
  "nameA",
  "nameB",
  "splitA",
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
    "editionSimple",
    "editionPro",
    "bizMaster",
    "bizPoint",
    "bizChooser",
    "contextText",
    "clientsDayLabel",
    "clientsWeekLabel",
    "clientsMathNote",
    "step1Title",
    "step1Lead",
    "step2Title",
    "step2Lead",
    "step3Title",
    "step4Title",
    "step4Lead",
    "step5Title",
    "rentLabel",
    "otherLabel",
    "taxLabel",
    "raiseLabel",
    "extraClientsBlock",
    "extraClientsTitle",
    "extraClientsLabel",
    "revenue",
    "expenses",
    "balance",
    "perHour",
    "netHour",
    "marginCheck",
    "balanceYou",
    "balancePartner",
    "balanceYouLabel",
    "balancePartnerLabel",
    "revenueLabel",
    "balanceLabel",
    "revCurrent",
    "revRaised",
    "revRaisedLabel",
    "barCurrent",
    "barRaised",
    "extraMonth",
    "extraYear",
    "extraMonthLabel",
    "scenarioPrice",
    "scenarioClients",
    "scenarioBoth",
    "betterHint",
    "extraYouHint",
    "compare",
    "neededCheck",
    "checkDiff",
    "neededClients",
    "neededClientsLabel",
    "clientsDiff",
    "goalClientsCard",
    "goalScopeSwitch",
    "goalEach",
    "goalPoint",
    "goalLabel",
    "goalGrid",
    "beClients",
    "beClientsLabel",
    "beCheck",
    "beBuffer",
    "fixedPerClient",
    "beHint",
    "breakdown",
    "breakdownBars",
    "breakdownNote",
    "splitBPill",
    "splitEvenBtn",
    "partnerBox",
    "copyBtn",
    "copyHint",
    "shareBtn",
    "shareBtn2",
    "resetBtn",
    "saveHint",
    "heroSub",
    "footText",
    "actionsRow",
  ].map((id) => [id, $(id)])
);

const state = {
  edition: "simple",
  biz: "master",
  goalScope: "each",
};

let syncLock = false;

function num(el) {
  const v = Number(el.value);
  return Number.isFinite(v) ? v : 0;
}

function text(el, fallback) {
  const v = (el.value || "").trim();
  return v || fallback;
}

function roundTo(value, digits) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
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
  return roundTo(n, digits).toLocaleString("ru-RU", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function daysPerWeekSafe() {
  return Math.max(num(els.daysPerWeek), 1);
}

function syncClients(source) {
  if (syncLock) return;
  syncLock = true;
  const dpw = daysPerWeekSafe();
  if (source === "week") {
    els.clientsDay.value = String(roundTo(num(els.clientsWeek) / dpw, 2));
  } else {
    els.clientsWeek.value = String(roundTo(num(els.clientsDay) * dpw, 1));
  }
  syncLock = false;
}

function computeBalance({ check, clientsMonth, materials, rent, other, taxPct }) {
  const revenue = check * clientsMonth;
  const materialsTotal = materials * clientsMonth;
  const tax = revenue * (taxPct / 100);
  const fixed = rent + other;
  const expenses = materialsTotal + fixed + tax;
  const balance = revenue - expenses;
  const unitMargin = check * (1 - taxPct / 100) - materials;
  return {
    revenue,
    materialsTotal,
    tax,
    fixed,
    expenses,
    balance,
    unitMargin,
    clientsMonth,
  };
}

function updateContext() {
  const a = text(els.nameA, "Ты");
  const b = text(els.nameB, "Партнёр");
  if (state.edition === "simple") {
    els.contextText.textContent =
      "Сейчас: обычная версия — считаем одного мастера, без сложных блоков.";
  } else if (state.biz === "master") {
    els.contextText.textContent =
      "Сейчас: Про → один мастер. Весь остаток тебе, аренда только твоя.";
  } else {
    els.contextText.textContent = `Сейчас: Про → точка вдвоём (${a} / ${b}). Аренда общая, клиенты на всю точку, остаток делится.`;
  }
}

function setEdition(edition) {
  state.edition = edition;
  els.editionSimple.classList.toggle("is-active", edition === "simple");
  els.editionPro.classList.toggle("is-active", edition === "pro");
  document.body.dataset.edition = edition;

  document.querySelectorAll(".pro-only").forEach((node) => {
    if (node.classList.contains("point-only")) return;
    node.hidden = edition !== "pro";
  });

  els.bizChooser.hidden = edition !== "pro";

  if (edition === "simple") {
    state.biz = "master";
    els.heroSub.textContent = "Узнай свою финансовую точку роста, дорогой мастер";
    els.footText.textContent = "Считай → поднимай чек → расти без выгорания";
    els.step4Lead.textContent = "Посмотри, сколько даст рост чека.";
    els.revRaisedLabel.textContent = "Выручка после повышения";
    els.extraMonthLabel.textContent =
      "Дополнительный остаток за месяц после условного налога";
    els.actionsRow.classList.remove("actions-row");
    els.shareBtn2.hidden = true;
    els.goalGrid.classList.remove("goal-grid");
  } else {
    els.heroSub.textContent = "Глубокий разбор: один мастер или общая точка";
    els.footText.textContent = "Считай → выбирай рычаг → держи маржу";
    els.step4Lead.textContent = "Сравни два рычага: поднять цену или взять больше клиентов.";
    els.revRaisedLabel.textContent = "Выручка после роста";
    els.extraMonthLabel.textContent =
      "Доп. остаток за месяц после налога (цена + клиенты)";
    els.actionsRow.classList.add("actions-row");
    els.shareBtn2.hidden = false;
    els.goalGrid.classList.add("goal-grid");
  }

  setBiz(state.biz, { silent: true });
  calc();
  persist();
}

function setBiz(biz, { silent = false } = {}) {
  state.biz = biz;
  els.bizMaster.classList.toggle("is-active", biz === "master");
  els.bizPoint.classList.toggle("is-active", biz === "point");

  const showPoint = state.edition === "pro" && biz === "point";
  document.querySelectorAll(".point-only").forEach((node) => {
    node.hidden = !showPoint;
  });

  const a = text(els.nameA, "Ты");
  const b = text(els.nameB, "Партнёр");

  if (biz === "point" && state.edition === "pro") {
    els.step1Title.textContent = "Показатели точки";
    els.step1Lead.textContent =
      "Клиентов считайте на всю точку (вы обе вместе). День и неделя синхронизируются.";
    els.step2Title.textContent = "Расходы точки";
    els.step2Lead.textContent =
      "Аренда и прочие фикс — общие. Материалы всё равно на каждого клиента.";
    els.step3Title.textContent = "Результат точки";
    els.step4Title.textContent = "Что даст рост точке?";
    els.step5Title.textContent = "Финансовая цель";
    els.rentLabel.textContent = "Аренда помещения за месяц (общая), ₽";
    els.otherLabel.textContent = "Прочие расходы точки за месяц, ₽";
    els.revenueLabel.textContent = "Выручка точки за месяц";
    els.balanceLabel.textContent = "Остаток точки до раздела";
    els.clientsDayLabel.textContent = "Клиентов в день на всю точку";
    els.clientsWeekLabel.textContent = "Клиентов за неделю на всю точку";
    els.extraClientsTitle.textContent = "Доп. клиентов в день на точку";
    els.balanceYouLabel.textContent = `${a}: после раздела`;
    els.balancePartnerLabel.textContent = `${b}: после раздела`;
    els.goalLabel.textContent =
      state.goalScope === "each"
        ? `Сколько хочет получать ${a} в месяц после расходов?`
        : "Сколько хотите на всю точку после расходов?";
  } else {
    els.step1Title.textContent =
      state.edition === "simple" ? "Твои текущие показатели" : "Текущие показатели";
    els.step1Lead.textContent =
      "Введи средние цифры. День и неделя связаны: меняешь одно — второе пересчитается.";
    els.step2Title.textContent =
      state.edition === "simple" ? "Твои расходы" : "Расходы";
    els.step2Lead.textContent = "Материалы — на клиента. Аренда и прочее — за месяц.";
    els.step3Title.textContent =
      state.edition === "simple" ? "Твой финансовый результат" : "Финансовый результат";
    els.step4Title.textContent =
      state.edition === "simple"
        ? "Что будет, если повысить цены?"
        : "Что даст рост?";
    els.step5Title.textContent =
      state.edition === "simple" ? "Твоя финансовая цель" : "Финансовая цель";
    els.rentLabel.textContent = "Аренда за месяц, ₽";
    els.otherLabel.textContent = "Прочие расходы за месяц, ₽";
    els.revenueLabel.textContent = "Выручка за месяц";
    els.balanceLabel.textContent = "Расчётный остаток";
    els.clientsDayLabel.textContent = "Клиентов в день";
    els.clientsWeekLabel.textContent = "Клиентов за рабочую неделю";
    els.extraClientsTitle.textContent = "Доп. клиентов в день";
    els.goalLabel.textContent = "Сколько хочешь получать в месяц после расходов?";
  }

  els.neededClientsLabel.textContent = "Нужно клиентов в день (чек тот же)";
  els.beClientsLabel.textContent = "Клиентов до нуля";
  updateContext();

  if (!silent) {
    calc();
    persist();
  }
}

function setGoalScope(scope) {
  state.goalScope = scope;
  els.goalEach.classList.toggle("is-active", scope === "each");
  els.goalPoint.classList.toggle("is-active", scope === "point");
  if (state.biz === "point" && state.edition === "pro") {
    const a = text(els.nameA, "Ты");
    els.goalLabel.textContent =
      scope === "each"
        ? `Сколько хочет получать ${a} в месяц после расходов?`
        : "Сколько хотите на всю точку после расходов?";
  }
  calc();
  persist();
}

function getInputs() {
  return {
    avgCheck: num(els.avgCheck),
    clientsDay: num(els.clientsDay),
    clientsWeek: num(els.clientsWeek),
    daysPerWeek: daysPerWeekSafe(),
    workDays: num(els.workDays),
    procMin: num(els.procMin),
    nameA: text(els.nameA, "Ты"),
    nameB: text(els.nameB, "Партнёр"),
    splitA: Math.min(Math.max(num(els.splitA), 0), 100),
    materials: num(els.materials),
    rent: num(els.rent),
    other: num(els.other),
    taxPct: num(els.taxRate),
    raise: num(els.raise),
    extraClients: num(els.extraClients),
    goal: num(els.goal),
  };
}

function calc() {
  const i = getInputs();
  const clientsMonth = i.clientsDay * i.workDays;
  const splitB = 100 - i.splitA;

  els.splitBPill.textContent = `${formatNum(splitB, 0)}%`;
  els.balanceYouLabel.textContent = `${i.nameA}: после раздела`;
  els.balancePartnerLabel.textContent = `${i.nameB}: после раздела`;

  const base = computeBalance({
    check: i.avgCheck,
    clientsMonth,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    taxPct: i.taxPct,
  });

  const splitYou = state.edition === "pro" && state.biz === "point" ? i.splitA / 100 : 1;
  const balanceYou = base.balance * splitYou;
  const balancePartner = base.balance - balanceYou;

  const hoursMonth =
    base.clientsMonth > 0 && i.procMin > 0
      ? (base.clientsMonth * i.procMin) / 60
      : 0;
  const perHour = i.procMin > 0 ? i.avgCheck / (i.procMin / 60) : 0;
  const netHour = hoursMonth > 0 ? base.balance / hoursMonth : 0;
  const marginCheck = i.avgCheck - i.materials - i.avgCheck * (i.taxPct / 100);

  if (i.workDays > 0 && clientsMonth > 0) {
    els.clientsMathNote.textContent = `В месяц ≈ ${formatNum(
      clientsMonth,
      1
    )} клиентов (${formatNum(i.clientsDay, 2)}/день · ${formatNum(
      i.clientsWeek,
      1
    )}/нед)`;
  } else {
    els.clientsMathNote.textContent =
      "Введи клиентов в день или за неделю — второе поле подстроится. Месяц = день × раб. дни.";
  }

  els.taxLabel.textContent = `${i.taxPct}%`;
  els.raiseLabel.textContent = `+${i.raise.toLocaleString("ru-RU")} ₽`;
  els.extraClientsLabel.textContent = `+${formatNum(i.extraClients, 1)}`;

  els.revenue.textContent = formatRub(base.revenue);
  els.expenses.textContent = formatRub(base.expenses);
  els.balance.textContent = formatRub(base.balance);
  els.perHour.textContent = i.procMin > 0 ? formatRub(perHour) : "—";
  els.netHour.textContent = hoursMonth > 0 ? formatRub(netHour) : "—";
  els.marginCheck.textContent = i.avgCheck > 0 ? formatRub(marginCheck) : "—";
  els.balanceYou.textContent = formatRub(balanceYou);
  els.balancePartner.textContent = formatRub(balancePartner);

  if (state.edition === "pro") renderBreakdown(base);

  let beDay = null;
  let beWeek = null;
  let beCheck = null;
  if (base.unitMargin > 0 && i.workDays > 0) {
    const beClientsMonth = base.fixed / base.unitMargin;
    beDay = beClientsMonth / i.workDays;
    beWeek = beDay * i.daysPerWeek;
  }
  if (base.clientsMonth > 0) {
    const taxFactor = 1 - i.taxPct / 100;
    if (taxFactor > 0) {
      beCheck = (base.fixed / base.clientsMonth + i.materials) / taxFactor;
    }
  }

  els.beClients.textContent =
    beDay == null
      ? "—"
      : `${formatNum(beDay, 2)} / день · ${formatNum(beWeek, 1)} / нед`;
  els.beCheck.textContent = beCheck == null ? "—" : formatRub(beCheck);
  els.fixedPerClient.textContent =
    base.clientsMonth > 0 ? formatRub(base.fixed / base.clientsMonth) : "—";

  if (beDay != null && i.clientsDay > 0) {
    const bufferPct = ((i.clientsDay - beDay) / beDay) * 100;
    els.beBuffer.textContent = `${bufferPct >= 0 ? "+" : ""}${formatNum(bufferPct, 0)}%`;
  } else if (base.fixed > 0) {
    els.beBuffer.textContent = base.balance > 0 ? "в плюсе" : "в минусе";
  } else {
    els.beBuffer.textContent = "—";
  }

  if (base.unitMargin <= 0 && i.avgCheck > 0) {
    els.beHint.textContent =
      "Маржа с клиента ≤ 0: сначала поднимите чек или снизьте материалы/налог.";
  } else if (beDay != null) {
    els.beHint.textContent = `Окупаемость с ≈ ${formatNum(beDay, 1)} клиентов в день (≈ ${formatNum(
      beWeek,
      1
    )} за неделю)${state.biz === "point" ? " на всю точку" : ""}.`;
  } else {
    els.beHint.textContent = "Заполни чек, дни и расходы — покажем окупаемость.";
  }

  const extraMonthClients = i.extraClients * i.workDays;
  const onlyPrice = computeBalance({
    check: i.avgCheck + i.raise,
    clientsMonth: base.clientsMonth,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    taxPct: i.taxPct,
  });
  const onlyClients = computeBalance({
    check: i.avgCheck,
    clientsMonth: base.clientsMonth + extraMonthClients,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    taxPct: i.taxPct,
  });
  const both = computeBalance({
    check: i.avgCheck + i.raise,
    clientsMonth: base.clientsMonth + extraMonthClients,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    taxPct: i.taxPct,
  });

  const growth = state.edition === "simple" ? onlyPrice : both;
  const dPrice = onlyPrice.balance - base.balance;
  const dClients = onlyClients.balance - base.balance;
  const dBoth = both.balance - base.balance;
  const dShow = state.edition === "simple" ? dPrice : dBoth;

  els.scenarioPrice.textContent = formatRub(dPrice, { signed: true }) + "/мес";
  els.scenarioClients.textContent = formatRub(dClients, { signed: true }) + "/мес";
  els.scenarioBoth.textContent = formatRub(dBoth, { signed: true }) + "/мес";

  els.revCurrent.textContent = formatRub(base.revenue);
  els.revRaised.textContent = formatRub(growth.revenue);
  const maxBar = Math.max(base.revenue, growth.revenue, 1);
  els.barCurrent.style.width = `${(base.revenue / maxBar) * 100}%`;
  els.barRaised.style.width = `${(growth.revenue / maxBar) * 100}%`;
  els.extraMonth.textContent = formatRub(dShow, { signed: true });
  els.extraYear.textContent = formatRub(dShow * 12);

  if (state.edition === "pro") {
    if (i.raise > 0 || i.extraClients > 0) {
      if (dPrice === dClients) {
        els.betterHint.textContent = "Оба рычага дают похожий эффект.";
      } else if (dPrice > dClients) {
        els.betterHint.textContent = `Сильнее цена: на ${formatRub(
          dPrice - dClients
        )}/мес больше, чем только поток.`;
      } else {
        els.betterHint.textContent = `Сильнее поток: на ${formatRub(
          dClients - dPrice
        )}/мес больше, чем только цена.`;
      }
    } else {
      els.betterHint.textContent = "Двинь слайдеры — увидишь выгодный рычаг.";
    }
    if (state.biz === "point") {
      els.extraYouHint.textContent = `Из прироста ${i.nameA}: ${formatRub(
        dShow * splitYou,
        { signed: true }
      )}/мес · ${i.nameB}: ${formatRub(dShow * (1 - splitYou), { signed: true })}/мес.`;
    }
  }

  let targetBalance = i.goal;
  if (state.edition === "pro" && state.biz === "point" && state.goalScope === "each") {
    targetBalance = splitYou > 0 ? i.goal / splitYou : i.goal * 2;
  }

  const taxFactor = 1 - i.taxPct / 100;
  let neededCheck = 0;
  let neededDay = null;
  let neededWeek = null;

  if (base.clientsMonth > 0 && taxFactor > 0) {
    neededCheck =
      (targetBalance + base.fixed + i.materials * base.clientsMonth) /
      (base.clientsMonth * taxFactor);
  }

  if (i.workDays > 0 && base.unitMargin > 0) {
    const neededClientsMonth = (targetBalance + base.fixed) / base.unitMargin;
    neededDay = neededClientsMonth / i.workDays;
    neededWeek = neededDay * i.daysPerWeek;
  }

  els.neededCheck.textContent = base.clientsMonth > 0 ? formatRub(neededCheck) : "—";
  els.checkDiff.textContent =
    base.clientsMonth > 0
      ? `Разница с текущим чеком: ${formatRub(neededCheck - i.avgCheck)}`
      : "Сначала укажи клиентов и рабочие дни";

  if (neededDay != null) {
    els.neededClients.textContent = `${formatNum(neededDay, 2)} / день`;
    els.clientsDiff.textContent = `≈ ${formatNum(neededWeek, 1)} за неделю · разница ${formatNum(
      neededDay - i.clientsDay,
      2
    )} в день`;
  } else {
    els.neededClients.textContent = "—";
    els.clientsDiff.textContent = "Нужны дни и положительная маржа с клиента";
  }

  updateContext();

  return {
    ...i,
    edition: state.edition,
    biz: state.biz,
    goalScope: state.goalScope,
    clientsMonth: base.clientsMonth,
    revenue: base.revenue,
    expenses: base.expenses,
    balance: base.balance,
    balanceYou,
    balancePartner,
    perHour,
    netHour,
    dPrice,
    dClients,
    dBoth: dShow,
    neededCheck,
    neededDay,
    neededWeek,
  };
}

function renderBreakdown(base) {
  const parts = [
    { name: "Материалы", value: base.materialsTotal, color: "#0e6b6a" },
    { name: "Аренда", value: num(els.rent), color: "#d4a84b" },
    { name: "Прочее", value: num(els.other), color: "#6b7c7c" },
    { name: "Налог", value: base.tax, color: "#c45c4a" },
  ];
  const total = parts.reduce((s, p) => s + Math.max(p.value, 0), 0);
  if (total <= 0) {
    els.breakdownBars.innerHTML = "";
    els.breakdownNote.textContent = "Появятся доли, когда заполните расходы.";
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
  const data = {
    edition: state.edition,
    biz: state.biz,
    goalScope: state.goalScope,
  };
  FIELD_IDS.forEach((id) => {
    data[id] = els[id].value;
  });
  return data;
}

function applyState(data) {
  if (!data || typeof data !== "object") return;
  FIELD_IDS.forEach((id) => {
    if (data[id] != null && els[id]) els[id].value = data[id];
  });
  if (num(els.clientsDay) > 0 && num(els.clientsWeek) === 0) syncClients("day");
  else if (num(els.clientsWeek) > 0 && num(els.clientsDay) === 0) syncClients("week");
  else syncClients("day");

  if (data.goalScope === "each" || data.goalScope === "point") state.goalScope = data.goalScope;
  if (data.biz === "master" || data.biz === "point") state.biz = data.biz;
  if (data.edition === "simple" || data.edition === "pro") {
    setEdition(data.edition);
  } else {
    setBiz(state.biz, { silent: true });
    els.goalEach.classList.toggle("is-active", state.goalScope === "each");
    els.goalPoint.classList.toggle("is-active", state.goalScope === "point");
    calc();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
    els.saveHint.textContent = "Цифры сохранены в этом браузере";
  } catch {
    els.saveHint.textContent = "Локальное сохранение недоступно";
  }
}

function loadSaved() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem("tochka-rosta-v4") ||
      localStorage.getItem("tochka-rosta-v3");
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
    return JSON.parse(decodeURIComponent(escape(atob(b64 + pad))));
  } catch {
    return null;
  }
}

function shareUrl() {
  const url = new URL(window.location.href);
  url.hash = `d=${encodeShare()}`;
  return url.toString();
}

async function copyText(textValue, okMsg) {
  try {
    await navigator.clipboard.writeText(textValue);
  } catch {
    const area = document.createElement("textarea");
    area.value = textValue;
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
    `Расчёт — Точка роста (${data.edition === "pro" ? "про" : "обычная"}${
      data.biz === "point" ? ", точка вдвоём" : ""
    })`,
    "",
    `Средний чек: ${Math.round(data.avgCheck).toLocaleString("ru-RU")} ₽`,
    `Клиентов в день: ${formatNum(data.clientsDay, 2)}`,
    `Клиентов за неделю: ${formatNum(data.clientsWeek, 1)}`,
    `Рабочих дней в месяц: ${data.workDays}`,
    `Клиентов в месяц: ${formatNum(data.clientsMonth, 1)}`,
  ];
  if (data.biz === "point") {
    lines.push(
      `Раздел: ${data.nameA} ${data.splitA}% / ${data.nameB} ${100 - data.splitA}%`
    );
  }
  lines.push(
    `Выручка: ${formatRub(data.revenue)}`,
    `Расходы: ${formatRub(data.expenses)}`,
    `Остаток: ${formatRub(data.balance)}`
  );
  if (data.biz === "point") {
    lines.push(
      `${data.nameA}: ${formatRub(data.balanceYou)}`,
      `${data.nameB}: ${formatRub(data.balancePartner)}`
    );
  }
  lines.push(
    "",
    `Прирост: ${formatRub(data.dBoth, { signed: true })}/мес`,
    `За год: ${formatRub(data.dBoth * 12)}`,
    "",
    `Цель ${formatRub(data.goal)} → чек ${formatRub(data.neededCheck)}`
  );
  if (data.neededDay != null) {
    lines.push(
      `или ${formatNum(data.neededDay, 2)} клиентов/день (≈ ${formatNum(
        data.neededWeek,
        1
      )}/нед)`
    );
  }
  return lines.join("\n");
}

function resetAll() {
  FIELD_IDS.forEach((id) => {
    if (id === "daysPerWeek") els[id].value = "5";
    else if (id === "splitA") els[id].value = "50";
    else if (id === "nameA") els[id].value = "Ты";
    else if (id === "nameB") els[id].value = "Партнёр";
    else els[id].value = "0";
  });
  state.goalScope = "each";
  state.biz = "master";
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("tochka-rosta-v4");
    localStorage.removeItem("tochka-rosta-v3");
  } catch {
    /* ignore */
  }
  history.replaceState(null, "", window.location.pathname + window.location.search);
  setEdition("simple");
  els.saveHint.textContent = "Поля очищены";
}

function onFieldInput(id) {
  if (id === "clientsDay") syncClients("day");
  else if (id === "clientsWeek") syncClients("week");
  else if (id === "daysPerWeek") syncClients("dpw");
  if (id === "nameA" || id === "nameB" || id === "splitA") {
    setBiz(state.biz, { silent: true });
  }
  calc();
  persist();
}

FIELD_IDS.forEach((id) => {
  els[id].addEventListener("input", () => onFieldInput(id));
});

els.editionSimple.addEventListener("click", () => setEdition("simple"));
els.editionPro.addEventListener("click", () => setEdition("pro"));
els.bizMaster.addEventListener("click", () => setBiz("master"));
els.bizPoint.addEventListener("click", () => setBiz("point"));
els.goalEach.addEventListener("click", () => setGoalScope("each"));
els.goalPoint.addEventListener("click", () => setGoalScope("point"));
els.splitEvenBtn.addEventListener("click", () => {
  els.splitA.value = "50";
  calc();
  persist();
});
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
      els.saveHint.textContent = "Открыты цифры из ссылки";
      persist();
      return;
    }
  }
  if (!loadSaved()) setEdition("simple");
})();
