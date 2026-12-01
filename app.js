const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "tochka-rosta-v3";

/**
 * Math model
 * -----------
 * clientsMonth =
 *   day:  clientsDay * workDays
 *   week: clientsWeek * (workDays / daysPerWeek)
 *
 * Master / Simple:
 *   revenue = check * clientsMonth
 *   tax = revenue * taxRate
 *   expenses = materials*clientsMonth + rent + other + tax
 *   balance = revenue - expenses
 *
 * Point (две сестры, одна аренда):
 *   clients input = на ВСЮ точку
 *   revenue/expenses/balance = на всю точку (доля салона не режется — они хозяева)
 *   you = balance * (splitA/100)
 *   partner = balance - you
 */

const FIELD_IDS = [
  "avgCheck",
  "clientsDay",
  "clientsWeek",
  "daysPerWeek",
  "workDays",
  "procMin",
  "partners",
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
    "bizToolbar",
    "pointLead",
    "periodDay",
    "periodWeek",
    "clientsDayWrap",
    "clientsWeekWrap",
    "daysPerWeekWrap",
    "clientsDayLabel",
    "clientsWeekLabel",
    "clientsMathNote",
    "step1Title",
    "step2Title",
    "step3Title",
    "step4Title",
    "step5Title",
    "step4Lead",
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
  edition: "simple", // simple | pro
  biz: "master", // master | point
  period: "day", // day | week
  goalScope: "each", // each | point
};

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
  const rounded =
    digits === 0 ? Math.round(n) : Math.round(n * 10 ** digits) / 10 ** digits;
  return rounded.toLocaleString("ru-RU", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

/** Convert day/week inputs into clients per month. */
function clientsPerMonth(clientsDay, clientsWeek, workDays, daysPerWeek, period) {
  const dpw = Math.max(daysPerWeek, 1);
  if (period === "week") {
    if (workDays <= 0) return 0;
    return clientsWeek * (workDays / dpw);
  }
  return clientsDay * workDays;
}

/** Equivalent clients per day (for display / break-even in day units). */
function toClientsPerDay(clientsMonth, workDays) {
  if (workDays <= 0) return 0;
  return clientsMonth / workDays;
}

/** Equivalent clients per working week. */
function toClientsPerWeek(clientsMonth, workDays, daysPerWeek) {
  if (workDays <= 0) return 0;
  return clientsMonth / (workDays / Math.max(daysPerWeek, 1));
}

function computeBalance({
  check,
  clientsMonth,
  materials,
  rent,
  other,
  taxPct,
}) {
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

function setEdition(edition) {
  state.edition = edition;
  els.editionSimple.classList.toggle("is-active", edition === "simple");
  els.editionPro.classList.toggle("is-active", edition === "pro");
  document.body.dataset.edition = edition;

  document.querySelectorAll(".pro-only").forEach((node) => {
    // point-only handled separately; here show/hide by edition
    if (node.classList.contains("point-only")) return;
    node.hidden = edition !== "pro";
  });

  // simple copy / titles like screenshots
  if (edition === "simple") {
    state.biz = "master";
    els.heroSub.textContent = "Узнай свою финансовую точку роста, дорогой мастер";
    els.footText.textContent = "Считай → поднимай чек → расти без выгорания";
    els.step1Title.textContent = "Твои текущие показатели";
    els.step2Title.textContent = "Твои расходы";
    els.step3Title.textContent = "Твой финансовый результат";
    els.step4Title.textContent = "Что будет, если повысить цены?";
    els.step5Title.textContent = "Твоя финансовая цель";
    els.revRaisedLabel.textContent = "Выручка после повышения";
    els.extraMonthLabel.textContent =
      "Дополнительный остаток за месяц после условного налога";
    els.goalLabel.textContent = "Сколько хочешь получать в месяц после расходов?";
    els.actionsRow.classList.remove("actions-row");
    els.shareBtn2.hidden = true;
    els.goalGrid.classList.remove("goal-grid");
  } else {
    els.heroSub.textContent =
      "Для мастера или точки вдвоём: общая аренда, цели и рычаги роста";
    els.footText.textContent = "Считай → выбирай рычаг → держи маржу";
    els.actionsRow.classList.add("actions-row");
    els.shareBtn2.hidden = false;
    els.goalGrid.classList.add("goal-grid");
  }

  setBiz(state.biz, { silent: true });
  syncPeriodUI();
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
  els.bizToolbar.hidden = state.edition !== "pro";

  if (biz === "point") {
    els.step1Title.textContent = "Показатели точки";
    els.step2Title.textContent = "Расходы точки";
    els.step3Title.textContent = "Результат точки";
    els.rentLabel.textContent = "Аренда помещения за месяц (общая), ₽";
    els.otherLabel.textContent = "Прочие расходы точки за месяц, ₽";
    els.revenueLabel.textContent = "Выручка точки за месяц";
    els.balanceLabel.textContent = "Остаток точки";
    els.clientsDayLabel.textContent = "Клиентов в день на всю точку";
    els.clientsWeekLabel.textContent = "Клиентов за неделю на всю точку";
    els.goalLabel.textContent =
      state.goalScope === "each"
        ? "Сколько хочет получать каждая в месяц после расходов?"
        : "Сколько хотите на всю точку после расходов?";
  } else {
    els.step1Title.textContent =
      state.edition === "simple" ? "Твои текущие показатели" : "Текущие показатели";
    els.step2Title.textContent =
      state.edition === "simple" ? "Твои расходы" : "Расходы";
    els.step3Title.textContent =
      state.edition === "simple" ? "Твой финансовый результат" : "Финансовый результат";
    els.rentLabel.textContent = "Аренда за месяц, ₽";
    els.otherLabel.textContent = "Прочие расходы за месяц, ₽";
    els.revenueLabel.textContent = "Выручка за месяц";
    els.balanceLabel.textContent = "Расчётный остаток";
    els.clientsDayLabel.textContent = "Клиентов в день";
    els.clientsWeekLabel.textContent = "Клиентов за рабочую неделю";
    els.goalLabel.textContent = "Сколько хочешь получать в месяц после расходов?";
  }

  if (!silent) {
    calc();
    persist();
  }
}

function setPeriod(period) {
  if (period === state.period) return;

  const daysPerWeek = Math.max(num(els.daysPerWeek), 1);
  const workDays = num(els.workDays);
  // Keep the same monthly volume when switching day ↔ week
  const currentMonth = clientsPerMonth(
    num(els.clientsDay),
    num(els.clientsWeek),
    workDays,
    daysPerWeek,
    state.period
  );

  if (period === "week") {
    if (workDays > 0) {
      els.clientsWeek.value = String(
        Math.round(toClientsPerWeek(currentMonth, workDays, daysPerWeek) * 10) / 10
      );
    } else {
      els.clientsWeek.value = String(
        Math.round(num(els.clientsDay) * daysPerWeek * 10) / 10
      );
    }
    // convert extra clients slider to week units
    els.extraClients.value = String(
      Math.round(num(els.extraClients) * daysPerWeek * 10) / 10
    );
  } else {
    if (workDays > 0) {
      els.clientsDay.value = String(
        Math.round(toClientsPerDay(currentMonth, workDays) * 100) / 100
      );
    } else {
      els.clientsDay.value = String(
        Math.round((num(els.clientsWeek) / daysPerWeek) * 100) / 100
      );
    }
    els.extraClients.value = String(
      Math.round((num(els.extraClients) / daysPerWeek) * 100) / 100
    );
  }

  state.period = period;
  els.periodDay.classList.toggle("is-active", period === "day");
  els.periodWeek.classList.toggle("is-active", period === "week");
  syncPeriodUI();
  calc();
  persist();
}

function syncPeriodUI() {
  const week = state.period === "week";
  els.clientsDayWrap.hidden = week;
  els.clientsWeekWrap.hidden = !week;
  els.daysPerWeekWrap.hidden = !week;

  if (week) {
    els.extraClientsTitle.textContent =
      state.biz === "point"
        ? "Доп. клиентов за неделю (на точку)"
        : "Доп. клиентов за рабочую неделю";
    els.neededClientsLabel.textContent = "Нужно клиентов за неделю (чек тот же)";
    els.beClientsLabel.textContent = "Клиентов за неделю до нуля";
    // sensible range for week extras
    els.extraClients.max = "40";
    els.extraClients.step = "1";
  } else {
    els.extraClientsTitle.textContent =
      state.biz === "point" ? "Доп. клиентов в день (на точку)" : "Доп. клиентов в день";
    els.neededClientsLabel.textContent = "Нужно клиентов в день (чек тот же)";
    els.beClientsLabel.textContent = "Клиентов в день до нуля";
    els.extraClients.max = "8";
    els.extraClients.step = "0.5";
  }
}

function setGoalScope(scope) {
  state.goalScope = scope;
  els.goalEach.classList.toggle("is-active", scope === "each");
  els.goalPoint.classList.toggle("is-active", scope === "point");
  if (state.biz === "point") {
    els.goalLabel.textContent =
      scope === "each"
        ? "Сколько хочет получать каждая в месяц после расходов?"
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
    daysPerWeek: Math.max(num(els.daysPerWeek), 1),
    workDays: num(els.workDays),
    procMin: num(els.procMin),
    partners: Math.max(num(els.partners), 1),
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

function monthFromPeriod(clientsValue, workDays, daysPerWeek, period) {
  if (period === "week") {
    return clientsValue * (workDays / Math.max(daysPerWeek, 1));
  }
  return clientsValue * workDays;
}

function calc() {
  const i = getInputs();
  const period = state.period;

  const baseClientsMonth = clientsPerMonth(
    i.clientsDay,
    i.clientsWeek,
    i.workDays,
    i.daysPerWeek,
    period
  );

  const base = computeBalance({
    check: i.avgCheck,
    clientsMonth: baseClientsMonth,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    taxPct: i.taxPct,
  });

  const splitYou = state.biz === "point" ? i.splitA / 100 : 1;
  const balanceYou = base.balance * splitYou;
  const balancePartner = base.balance - balanceYou;

  const hoursMonth =
    base.clientsMonth > 0 && i.procMin > 0
      ? (base.clientsMonth * i.procMin) / 60
      : 0;
  const perHour = i.procMin > 0 ? i.avgCheck / (i.procMin / 60) : 0;
  const netHour = hoursMonth > 0 ? base.balance / hoursMonth : 0;
  const marginCheck = i.avgCheck - i.materials - i.avgCheck * (i.taxPct / 100);

  // note under clients
  if (i.workDays > 0 && base.clientsMonth > 0) {
    const perDay = toClientsPerDay(base.clientsMonth, i.workDays);
    const perWeek = toClientsPerWeek(base.clientsMonth, i.workDays, i.daysPerWeek);
    els.clientsMathNote.textContent =
      period === "week"
        ? `В месяц это ≈ ${formatNum(base.clientsMonth, 1)} клиентов · ≈ ${formatNum(
            perDay,
            2
          )} в день`
        : `В месяц это ≈ ${formatNum(base.clientsMonth, 1)} клиентов · ≈ ${formatNum(
            perWeek,
            1
          )} за рабочую неделю`;
  } else {
    els.clientsMathNote.textContent =
      period === "week"
        ? "Формула: клиенты за неделю × (раб. дни в месяц ÷ раб. дни в неделе)"
        : "Формула: клиенты в день × рабочие дни в месяц";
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

  // break-even on TOTAL point/master volume
  let bePeriodValue = null;
  let beCheck = null;
  if (base.unitMargin > 0 && i.workDays > 0) {
    const beClientsMonth = base.fixed / base.unitMargin;
    if (period === "week") {
      bePeriodValue = toClientsPerWeek(beClientsMonth, i.workDays, i.daysPerWeek);
    } else {
      bePeriodValue = toClientsPerDay(beClientsMonth, i.workDays);
    }
  }
  if (base.clientsMonth > 0) {
    const taxFactor = 1 - i.taxPct / 100;
    if (taxFactor > 0) {
      beCheck = (base.fixed / base.clientsMonth + i.materials) / taxFactor;
    }
  }

  els.beClients.textContent =
    bePeriodValue == null
      ? "—"
      : `${formatNum(bePeriodValue, 2)}${period === "week" ? " / нед" : " / день"}`;
  els.beCheck.textContent = beCheck == null ? "—" : formatRub(beCheck);
  els.fixedPerClient.textContent =
    base.clientsMonth > 0 ? formatRub(base.fixed / base.clientsMonth) : "—";

  const currentPeriodClients =
    period === "week"
      ? toClientsPerWeek(base.clientsMonth, i.workDays, i.daysPerWeek)
      : toClientsPerDay(base.clientsMonth, i.workDays);

  if (bePeriodValue != null && currentPeriodClients > 0) {
    const bufferPct = ((currentPeriodClients - bePeriodValue) / bePeriodValue) * 100;
    els.beBuffer.textContent = `${bufferPct >= 0 ? "+" : ""}${formatNum(bufferPct, 0)}%`;
  } else if (base.fixed > 0) {
    els.beBuffer.textContent = base.balance > 0 ? "в плюсе" : "в минусе";
  } else {
    els.beBuffer.textContent = "—";
  }

  if (base.unitMargin <= 0 && i.avgCheck > 0) {
    els.beHint.textContent =
      "Маржа с клиента ≤ 0: сначала поднимите чек или снизьте материалы/налог — объём не спасёт.";
  } else if (bePeriodValue != null) {
    els.beHint.textContent = `Окупаемость с ≈ ${formatNum(bePeriodValue, 1)} клиентов ${
      period === "week" ? "за рабочую неделю" : "в день"
    }${state.biz === "point" ? " на всю точку" : ""}. Всё выше — прибыль.`;
  } else {
    els.beHint.textContent = "Заполни чек, дни и расходы — покажем окупаемость.";
  }

  // scenarios
  const extraMonthClients = monthFromPeriod(
    i.extraClients,
    i.workDays,
    i.daysPerWeek,
    period
  );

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

  // Simple edition: only price raise (like screenshots)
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
      els.extraYouHint.textContent = `Из прироста тебе ≈ ${formatRub(
        dShow * splitYou,
        { signed: true }
      )}/мес, партнёру ≈ ${formatRub(dShow * (1 - splitYou), { signed: true })}/мес.`;
    }
  }

  // goals
  // Target balance for the entity we optimize (point total or master total)
  let targetBalance = i.goal;
  if (state.edition === "pro" && state.biz === "point" && state.goalScope === "each") {
    // goal is for one person → need this much on the whole point
    targetBalance = splitYou > 0 ? i.goal / splitYou : i.goal * i.partners;
  }

  const taxFactor = 1 - i.taxPct / 100;
  let neededCheck = 0;
  let neededPeriodClients = null;

  if (base.clientsMonth > 0 && taxFactor > 0) {
    neededCheck =
      (targetBalance + base.fixed + i.materials * base.clientsMonth) /
      (base.clientsMonth * taxFactor);
  }

  if (i.workDays > 0 && base.unitMargin > 0) {
    const neededClientsMonth = (targetBalance + base.fixed) / base.unitMargin;
    neededPeriodClients =
      period === "week"
        ? toClientsPerWeek(neededClientsMonth, i.workDays, i.daysPerWeek)
        : toClientsPerDay(neededClientsMonth, i.workDays);
  }

  const checkDiff = neededCheck - i.avgCheck;
  els.neededCheck.textContent =
    base.clientsMonth > 0 ? formatRub(neededCheck) : "—";
  els.checkDiff.textContent =
    base.clientsMonth > 0
      ? `Разница с текущим чеком: ${formatRub(checkDiff)}`
      : "Сначала укажи клиентов и рабочие дни";

  if (neededPeriodClients != null) {
    els.neededClients.textContent = formatNum(neededPeriodClients, 2);
    els.clientsDiff.textContent = `Разница с текущей нагрузкой: ${formatNum(
      neededPeriodClients - currentPeriodClients,
      2
    )}`;
  } else {
    els.neededClients.textContent = "—";
    els.clientsDiff.textContent = "Нужны дни и положительная маржа с клиента";
  }

  return {
    ...i,
    edition: state.edition,
    biz: state.biz,
    period,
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
    checkDiff,
    neededPeriodClients,
    currentPeriodClients,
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
    period: state.period,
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
  if (data.period === "day" || data.period === "week") state.period = data.period;
  if (data.goalScope === "each" || data.goalScope === "point") {
    state.goalScope = data.goalScope;
  }
  if (data.biz === "master" || data.biz === "point") state.biz = data.biz;
  if (data.edition === "simple" || data.edition === "pro") {
    setEdition(data.edition);
  } else {
    setBiz(state.biz, { silent: true });
    syncPeriodUI();
    els.periodDay.classList.toggle("is-active", state.period === "day");
    els.periodWeek.classList.toggle("is-active", state.period === "week");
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
    `Расчёт — Точка роста (${data.edition === "pro" ? "про" : "обычная"}${
      data.biz === "point" ? ", точка вдвоём" : ""
    })`,
    "",
    `Средний чек: ${Math.round(data.avgCheck).toLocaleString("ru-RU")} ₽`,
    data.period === "week"
      ? `Клиентов за неделю: ${formatNum(data.clientsWeek, 1)} (раб. дней в неделе: ${data.daysPerWeek})`
      : `Клиентов в день: ${formatNum(data.clientsDay, 1)}`,
    `Рабочих дней в месяц: ${data.workDays}`,
    `Клиентов в месяц: ${formatNum(data.clientsMonth, 1)}`,
  ];
  if (data.biz === "point") {
    lines.push(`Партнёров: ${data.partners}, твоя доля: ${data.splitA}%`);
  }
  lines.push(
    `Выручка: ${formatRub(data.revenue)}`,
    `Расходы: ${formatRub(data.expenses)}`,
    `Остаток: ${formatRub(data.balance)}`
  );
  if (data.biz === "point") {
    lines.push(
      `Тебе: ${formatRub(data.balanceYou)}`,
      `Партнёру: ${formatRub(data.balancePartner)}`
    );
  }
  lines.push(
    "",
    `Прирост сценария: ${formatRub(data.dBoth, { signed: true })}/мес`,
    `За год: ${formatRub(data.dBoth * 12)}`,
    "",
    `Цель ${formatRub(data.goal)} → чек ${formatRub(data.neededCheck)}`
  );
  if (data.neededPeriodClients != null) {
    lines.push(
      `или ${formatNum(data.neededPeriodClients, 2)} клиентов ${
        data.period === "week" ? "за неделю" : "в день"
      }`
    );
  }
  return lines.join("\n");
}

function resetAll() {
  FIELD_IDS.forEach((id) => {
    if (id === "daysPerWeek") els[id].value = "5";
    else if (id === "partners") els[id].value = "2";
    else if (id === "splitA") els[id].value = "50";
    else els[id].value = "0";
  });
  state.period = "day";
  state.goalScope = "each";
  state.biz = "master";
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  history.replaceState(null, "", window.location.pathname + window.location.search);
  setEdition("simple");
  els.saveHint.textContent = "Поля очищены";
}

FIELD_IDS.forEach((id) => {
  els[id].addEventListener("input", () => {
    calc();
    persist();
  });
});

els.editionSimple.addEventListener("click", () => setEdition("simple"));
els.editionPro.addEventListener("click", () => setEdition("pro"));
els.bizMaster.addEventListener("click", () => setBiz("master"));
els.bizPoint.addEventListener("click", () => setBiz("point"));
els.periodDay.addEventListener("click", () => setPeriod("day"));
els.periodWeek.addEventListener("click", () => setPeriod("week"));
els.goalEach.addEventListener("click", () => setGoalScope("each"));
els.goalPoint.addEventListener("click", () => setGoalScope("point"));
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
  if (!loadSaved()) {
    setEdition("simple");
  }
})();
