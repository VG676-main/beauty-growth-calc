const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "tochka-rosta-v8";
const SCENARIO_KEY = "tochka-rosta-scenarios-v8";

/**
 * Ordinary = screenshot math/layout (4 inputs, tax, 4 KPIs, price raise, goal check).
 * Pro = + week sync, hours/capacity, payroll/ads, churn, dual levers, BE, tips, scenarios, point split.
 *
 * Fixed costs = rent + other + payroll + ads
 * clientsMonth = clientsDay * workDays
 * revenue = check * clientsMonth
 * tax = revenue * taxPct/100
 * expenses = materials*clientsMonth + fixed + tax
 * balance = revenue - expenses
 */

const FIELD_IDS = [
  "avgCheck",
  "clientsDay",
  "clientsWeek",
  "daysPerWeek",
  "workDays",
  "procMin",
  "hoursDay",
  "cac",
  "nameA",
  "nameB",
  "splitA",
  "materials",
  "rent",
  "other",
  "payroll",
  "ads",
  "taxRate",
  "raise",
  "churn",
  "extraClients",
  "goal",
];

const els = Object.fromEntries(
  [
    ...FIELD_IDS,
    "editionSimple",
    "editionPro",
    "editionDesc",
    "bizMaster",
    "bizPoint",
    "bizChooser",
    "clientsDayLabel",
    "clientsWeekLabel",
    "clientsMathNote",
    "step1Title",
    "step2Title",
    "step3Title",
    "step4Title",
    "step5Title",
    "rentLabel",
    "otherLabel",
    "taxLabel",
    "raiseLabel",
    "churnLabel",
    "extraClientsTitle",
    "extraClientsLabel",
    "revenue",
    "expenses",
    "balance",
    "perHour",
    "netHour",
    "marginCheck",
    "rentShare",
    "balanceYear",
    "balanceYou",
    "balancePartner",
    "balanceYouLabel",
    "balancePartnerLabel",
    "revenueLabel",
    "balanceLabel",
    "maxClientsDay",
    "occupancy",
    "freeSlots",
    "fullPotential",
    "capacityHint",
    "beClients",
    "beCheck",
    "beBuffer",
    "fixedPerClient",
    "beHint",
    "revCurrent",
    "revRaised",
    "revRaisedLabel",
    "barCurrent",
    "barRaised",
    "extraMonth",
    "extraYear",
    "extraMonthLabel",
    "scenarioPrice",
    "scenarioChurn",
    "scenarioClients",
    "scenarioBoth",
    "betterHint",
    "extraYouHint",
    "neededCheck",
    "checkDiff",
    "neededClients",
    "clientsDiff",
    "neededNetHour",
    "netHourDiff",
    "goalScopeSwitch",
    "goalEach",
    "goalPoint",
    "goalLabel",
    "goalGrid",
    "goalCheckCard",
    "breakdownBars",
    "breakdownNote",
    "splitBPill",
    "splitEvenBtn",
    "tipsList",
    "metaSc1",
    "metaSc2",
    "metaSc3",
    "saveSc1",
    "loadSc1",
    "saveSc2",
    "loadSc2",
    "saveSc3",
    "loadSc3",
    "copyBtn",
    "copyHint",
    "shareBtn",
    "shareBtn2",
    "resetBtn",
    "heroSub",
    "footText",
  ].map((id) => [id, $(id)])
);

const state = {
  edition: "simple",
  biz: "master",
  goalScope: "each",
};

let syncLock = false;

function num(el) {
  const v = Number(el?.value);
  return Number.isFinite(v) ? v : 0;
}

function text(el, fallback) {
  const v = (el?.value || "").trim();
  return v || fallback;
}

function roundTo(v, d) {
  const f = 10 ** d;
  return Math.round(v * f) / f;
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
  if (!Number.isFinite(value)) return "—";
  return roundTo(value, digits).toLocaleString("ru-RU", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function syncClients(source) {
  if (syncLock || state.edition !== "pro") return;
  syncLock = true;
  const dpw = Math.max(num(els.daysPerWeek), 1);
  if (source === "week") {
    els.clientsDay.value = String(roundTo(num(els.clientsWeek) / dpw, 2));
  } else {
    els.clientsWeek.value = String(roundTo(num(els.clientsDay) * dpw, 1));
  }
  syncLock = false;
}

function computeBalance({
  check,
  clientsMonth,
  materials,
  rent,
  other,
  payroll,
  ads,
  taxPct,
}) {
  const revenue = check * clientsMonth;
  const materialsTotal = materials * clientsMonth;
  const tax = revenue * (taxPct / 100);
  const fixed = rent + other + payroll + ads;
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
  document.body.dataset.edition = edition;
  els.editionSimple.classList.toggle("is-active", edition === "simple");
  els.editionPro.classList.toggle("is-active", edition === "pro");
  const seg = document.querySelector(".seg");
  if (seg) seg.dataset.pos = edition === "pro" ? "pro" : "simple";

  document.querySelectorAll(".pro-only").forEach((node) => {
    if (node.classList.contains("point-only")) return;
    node.hidden = edition !== "pro";
  });

  // Ordinary = only screenshot blocks. Pro extras stay out.
  if (edition === "simple") {
    document.querySelectorAll(".pro-only").forEach((node) => {
      node.hidden = true;
    });
  }

  els.bizChooser.hidden = edition !== "pro";
  els.shareBtn2.hidden = edition !== "pro";
  els.goalGrid.hidden = edition !== "pro";

  if (edition === "simple") {
    state.biz = "master";
    els.editionDesc.textContent =
      "Классический разбор: показатели → расходы → результат → рост цены → цель.";
    els.heroSub.textContent = "Узнайте свою финансовую точку роста";
    els.footText.textContent = "Считайте → поднимайте чек → растите без выгорания";
    els.step4Title.textContent = "Что будет, если повысить цены?";
    els.revRaisedLabel.textContent = "Выручка после повышения";
    els.extraMonthLabel.textContent =
      "Дополнительный остаток за месяц после условного налога";
    // keep goal card full width like screenshots
    els.goalCheckCard.style.marginTop = "18px";
  } else {
    els.editionDesc.textContent =
      "Расширенный разбор: загрузка, безубыточность, отток после прайса, точка вдвоём, сценарии.";
    els.heroSub.textContent = "Глубокий разбор для мастера или точки вдвоём";
    els.footText.textContent = "Считайте → сравнивайте сценарии → держите маржу";
    els.step4Title.textContent = "Что даст рост?";
    els.revRaisedLabel.textContent = "Выручка после роста";
    els.extraMonthLabel.textContent = "Доп. остаток за месяц после налога";
  }

  setBiz(state.biz, { silent: true });
  calc();
  persist();
  refreshScenarioMeta();
}

function setBiz(biz, { silent = false } = {}) {
  state.biz = biz;
  document.body.dataset.biz = biz;
  els.bizMaster.classList.toggle("is-active", biz === "master");
  els.bizPoint.classList.toggle("is-active", biz === "point");

  const showPoint = state.edition === "pro" && biz === "point";
  document.querySelectorAll(".point-only").forEach((node) => {
    node.hidden = !showPoint;
  });
  // Переключатель «на партнёра / на точку» только для точки вдвоём
  if (els.goalScopeSwitch) {
    els.goalScopeSwitch.hidden = !showPoint;
  }

  const a = text(els.nameA, "Партнёр 1");
  const b = text(els.nameB, "Партнёр 2");

  if (showPoint) {
    els.step1Title.textContent = "Показатели точки";
    els.step2Title.textContent = "Расходы точки";
    els.step3Title.textContent = "Результат точки";
    els.step5Title.textContent = "Финансовая цель";
    els.rentLabel.textContent = "Аренда помещения за месяц (общая), ₽";
    els.otherLabel.textContent = "Прочие расходы точки за месяц, ₽";
    els.revenueLabel.textContent = "Выручка точки за месяц";
    els.balanceLabel.textContent = "Остаток точки до раздела";
    els.clientsDayLabel.textContent = "Клиентов в день на всю точку";
    els.clientsWeekLabel.innerHTML =
      'Клиентов за неделю на всю точку <em class="opt">(необязательно)</em>';
    els.extraClientsTitle.textContent = "Доп. клиентов в день на точку";
    els.balanceYouLabel.textContent = `${a}: после раздела`;
    els.balancePartnerLabel.textContent = `${b}: после раздела`;
    els.goalLabel.textContent =
      state.goalScope === "each"
        ? `Цель на одного партнёра (${a}), ₽/мес после расходов`
        : "Цель на всю точку, ₽/мес после расходов";
  } else {
    els.step1Title.textContent =
      state.edition === "simple" ? "Ваши текущие показатели" : "Текущие показатели";
    els.step2Title.textContent =
      state.edition === "simple" ? "Ваши расходы" : "Расходы";
    els.step3Title.textContent =
      state.edition === "simple" ? "Ваш финансовый результат" : "Финансовый результат";
    els.step5Title.textContent =
      state.edition === "simple" ? "Ваша финансовая цель" : "Финансовая цель";
    els.rentLabel.textContent = "Аренда за месяц, ₽";
    els.otherLabel.textContent = "Прочие расходы за месяц, ₽";
    els.revenueLabel.textContent = "Выручка за месяц";
    els.balanceLabel.textContent = "Расчётный остаток";
    els.clientsDayLabel.textContent = "Клиентов в день";
    els.clientsWeekLabel.innerHTML =
      'Клиентов за рабочую неделю <em class="opt">(необязательно)</em>';
    els.extraClientsTitle.textContent = "Доп. клиентов в день";
    els.goalLabel.textContent = "Сколько хотите получать в месяц после расходов?";
  }

  if (!silent) {
    calc();
    persist();
  }
}

function setGoalScope(scope) {
  state.goalScope = scope;
  els.goalEach.classList.toggle("is-active", scope === "each");
  els.goalPoint.classList.toggle("is-active", scope === "point");
  if (els.goalScopeSwitch) {
    els.goalScopeSwitch.dataset.pos = scope === "point" ? "point" : "each";
  }
  setBiz(state.biz, { silent: true });
  calc();
  persist();
}

function getInputs() {
  const payroll = state.edition === "pro" ? num(els.payroll) : 0;
  const ads = state.edition === "pro" ? num(els.ads) : 0;
  const hoursDay = state.edition === "pro" ? num(els.hoursDay) : 0;
  const cac = state.edition === "pro" ? num(els.cac) : 0;
  const churn = state.edition === "pro" ? num(els.churn) : 0;
  const extraClients = state.edition === "pro" ? num(els.extraClients) : 0;
  const daysPerWeek = Math.max(num(els.daysPerWeek) || 5, 1);

  return {
    avgCheck: num(els.avgCheck),
    clientsDay: num(els.clientsDay),
    clientsWeek: num(els.clientsWeek),
    daysPerWeek,
    workDays: num(els.workDays),
    procMin: num(els.procMin),
    hoursDay,
    cac,
    nameA: text(els.nameA, "Партнёр 1"),
    nameB: text(els.nameB, "Партнёр 2"),
    splitA: Math.min(Math.max(num(els.splitA), 0), 100),
    materials: num(els.materials),
    rent: num(els.rent),
    other: num(els.other),
    payroll,
    ads,
    taxPct: num(els.taxRate),
    raise: num(els.raise),
    churn,
    extraClients,
    goal: num(els.goal),
  };
}

function buildTips(i, base, cap) {
  const tips = [];
  if (base.revenue <= 0) {
    tips.push({
      cls: "",
      text: "Заполните средний чек, клиентов и рабочие дни — появятся персональные выводы.",
    });
    return tips;
  }

  const rentPct = base.revenue > 0 ? (i.rent / base.revenue) * 100 : 0;
  const matPct = i.avgCheck > 0 ? (i.materials / i.avgCheck) * 100 : 0;

  if (rentPct > 30) {
    tips.push({
      cls: "warn",
      text: `Аренда съедает ${formatNum(rentPct, 0)}% выручки. Для точки в центре Москвы нормально держать цель ближе к 15–25% — смотрите чек и загрузку.`,
    });
  } else if (rentPct > 0) {
    tips.push({
      cls: "good",
      text: `Аренда = ${formatNum(rentPct, 0)}% выручки — выглядит управляемо.`,
    });
  }

  if (matPct > 25) {
    tips.push({
      cls: "warn",
      text: `Материалы = ${formatNum(matPct, 0)}% чека. Имеет смысл пересмотреть закуп или состав услуги.`,
    });
  }

  if (cap.occupancy != null) {
    if (cap.occupancy < 60) {
      tips.push({
        cls: "warn",
        text: `Загрузка ${formatNum(cap.occupancy, 0)}%. Есть запас по окошкам — рост через записи часто выгоднее, чем только прайс.`,
      });
    } else if (cap.occupancy > 90) {
      tips.push({
        cls: "good",
        text: `Загрузка ${formatNum(cap.occupancy, 0)}%. Почти потолок по времени — логичнее поднимать чек, а не добивать ещё клиентов.`,
      });
    } else {
      tips.push({
        cls: "good",
        text: `Загрузка ${formatNum(cap.occupancy, 0)}% — здоровый диапазон, можно комбинировать цену и лёгкий рост потока.`,
      });
    }
  }

  if (base.unitMargin <= 0 && i.avgCheck > 0) {
    tips.push({
      cls: "warn",
      text: "Маржа с клиента ≤ 0. Пока так, наращивать объём бессмысленно — сначала чек или материалы.",
    });
  }

  if (i.cac > 0 && base.unitMargin > 0) {
    const payback = i.cac / base.unitMargin;
    tips.push({
      cls: payback <= 1 ? "good" : "warn",
      text: `Окупаемость рекламы: новый клиент «возвращает» CAC примерно за ${formatNum(
        payback,
        1
      )} визита(ов).`,
    });
  }

  if (state.biz === "point") {
    tips.push({
      cls: "",
      text: `Раздел прибыли: ${i.nameA} — ${i.splitA}%, ${i.nameB} — ${
        100 - i.splitA
      }%. Клиентов указывайте на всю точку целиком, а не на одного партнёра отдельно.`,
    });
  }

  return tips;
}

function calc() {
  const i = getInputs();
  const clientsMonth = i.clientsDay * i.workDays;

  const base = computeBalance({
    check: i.avgCheck,
    clientsMonth,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    payroll: i.payroll,
    ads: i.ads,
    taxPct: i.taxPct,
  });

  const splitYou =
    state.edition === "pro" && state.biz === "point" ? i.splitA / 100 : 1;
  const balanceYou = base.balance * splitYou;
  const balancePartner = base.balance - balanceYou;

  const hoursMonth =
    base.clientsMonth > 0 && i.procMin > 0
      ? (base.clientsMonth * i.procMin) / 60
      : 0;
  const perHour = i.procMin > 0 ? i.avgCheck / (i.procMin / 60) : 0;
  const netHour = hoursMonth > 0 ? base.balance / hoursMonth : 0;
  const marginCheck = i.avgCheck - i.materials - i.avgCheck * (i.taxPct / 100);
  const rentShare = base.revenue > 0 ? (i.rent / base.revenue) * 100 : null;

  els.splitBPill.textContent = `${formatNum(100 - i.splitA, 0)}%`;
  els.taxLabel.textContent = `${i.taxPct}%`;
  els.raiseLabel.textContent = `+${i.raise.toLocaleString("ru-RU")} ₽`;
  els.churnLabel.textContent = `${i.churn}%`;
  els.extraClientsLabel.textContent = `+${formatNum(i.extraClients, 1)}`;

  if (state.edition === "pro") {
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
        "День и неделя синхронизируются. Месяц = клиенты в день × рабочие дни.";
    }
  }

  els.revenue.textContent = formatRub(base.revenue);
  els.expenses.textContent = formatRub(base.expenses);
  els.balance.textContent = formatRub(base.balance);
  els.perHour.textContent = i.procMin > 0 ? formatRub(perHour) : state.edition === "simple" ? formatRub(0) : "—";
  els.netHour.textContent = hoursMonth > 0 ? formatRub(netHour) : "—";
  els.marginCheck.textContent = i.avgCheck > 0 ? formatRub(marginCheck) : "—";
  els.rentShare.textContent = rentShare == null ? "—" : `${formatNum(rentShare, 0)}%`;
  els.balanceYear.textContent = formatRub(base.balance * 12);
  els.balanceYou.textContent = formatRub(balanceYou);
  els.balancePartner.textContent = formatRub(balancePartner);
  els.balanceYouLabel.textContent = `${i.nameA}: после раздела`;
  els.balancePartnerLabel.textContent = `${i.nameB}: после раздела`;

  // capacity
  let maxClientsDay = null;
  let occupancy = null;
  let freeSlots = null;
  let fullPotential = null;
  if (i.hoursDay > 0 && i.procMin > 0) {
    maxClientsDay = (i.hoursDay * 60) / i.procMin;
    occupancy = maxClientsDay > 0 ? (i.clientsDay / maxClientsDay) * 100 : null;
    freeSlots = Math.max(maxClientsDay - i.clientsDay, 0);
    fullPotential = i.avgCheck * maxClientsDay * i.workDays;
  }
  els.maxClientsDay.textContent =
    maxClientsDay == null ? "—" : formatNum(maxClientsDay, 1);
  els.occupancy.textContent =
    occupancy == null ? "—" : `${formatNum(Math.min(occupancy, 999), 0)}%`;
  els.freeSlots.textContent = freeSlots == null ? "—" : formatNum(freeSlots, 1);
  els.fullPotential.textContent =
    fullPotential == null ? "—" : formatRub(fullPotential);
  els.capacityHint.textContent =
    maxClientsDay == null
      ? "Укажите рабочие часы в день и время процедуры."
      : occupancy > 100
        ? "Фактических клиентов больше, чем позволяет время: либо часы занижены, либо процедуры короче."
        : `При ${formatNum(i.hoursDay, 1)} ч/день максимум ≈ ${formatNum(
            maxClientsDay,
            1
          )} клиентов.`;

  // break-even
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
      : `${formatNum(beDay, 2)}/день · ${formatNum(beWeek, 1)}/нед`;
  els.beCheck.textContent = beCheck == null ? "—" : formatRub(beCheck);
  els.fixedPerClient.textContent =
    base.clientsMonth > 0 ? formatRub(base.fixed / base.clientsMonth) : "—";

  let bufferPct = null;
  if (beDay != null && i.clientsDay > 0) {
    bufferPct = ((i.clientsDay - beDay) / beDay) * 100;
    els.beBuffer.textContent = `${bufferPct >= 0 ? "+" : ""}${formatNum(bufferPct, 0)}%`;
  } else if (base.fixed > 0) {
    els.beBuffer.textContent = base.balance > 0 ? "в плюсе" : "в минусе";
  } else {
    els.beBuffer.textContent = "—";
  }

  if (beDay == null) {
    els.beHint.innerHTML =
      "Заполните средний чек, число клиентов и расходы — рассчитаем, с какого объёма точка окупается.";
  } else {
    const status =
      bufferPct == null
        ? ""
        : bufferPct >= 0
          ? `Сейчас вы <b>выше</b> порога примерно на ${formatNum(bufferPct, 0)}%: запас есть.`
          : `Сейчас вы <b>ниже</b> порога примерно на ${formatNum(
              Math.abs(bufferPct),
              0
            )}%: пока работа не окупает фикс. расходы.`;
    els.beHint.innerHTML = `
      <p><b>Как читать:</b> чтобы покрыть аренду и другие постоянные расходы при вашем чеке и материалах, нужно около <b>${formatNum(
        beDay,
        1
      )} клиентов в день</b> (≈ <b>${formatNum(beWeek, 1)} за рабочую неделю</b>).</p>
      <p>Всё, что выше этого объёма, уже идёт в прибыль. Минимальный чек <b>${formatRub(
        beCheck || 0
      )}</b> — это нижняя граница цены при текущей нагрузке.</p>
      <p>${status}</p>
    `;
  }

  if (state.edition === "pro") renderBreakdown(base, i);

  // scenarios
  const clientsAfterChurn = i.clientsDay * (1 - i.churn / 100);
  const onlyPrice = computeBalance({
    check: i.avgCheck + i.raise,
    clientsMonth: base.clientsMonth,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    payroll: i.payroll,
    ads: i.ads,
    taxPct: i.taxPct,
  });
  const priceWithChurn = computeBalance({
    check: i.avgCheck + i.raise,
    clientsMonth: clientsAfterChurn * i.workDays,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    payroll: i.payroll,
    ads: i.ads,
    taxPct: i.taxPct,
  });
  const onlyClients = computeBalance({
    check: i.avgCheck,
    clientsMonth: (i.clientsDay + i.extraClients) * i.workDays,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    payroll: i.payroll,
    ads: i.ads,
    taxPct: i.taxPct,
  });
  const both = computeBalance({
    check: i.avgCheck + i.raise,
    clientsMonth: (clientsAfterChurn + i.extraClients) * i.workDays,
    materials: i.materials,
    rent: i.rent,
    other: i.other,
    payroll: i.payroll,
    ads: i.ads,
    taxPct: i.taxPct,
  });

  const dPrice = onlyPrice.balance - base.balance;
  const dChurn = priceWithChurn.balance - base.balance;
  const dClients = onlyClients.balance - base.balance;
  const dBoth = both.balance - base.balance;

  // Ordinary: only price raise, no churn (screenshot behavior)
  const growth = state.edition === "simple" ? onlyPrice : both;
  const dShow = state.edition === "simple" ? dPrice : dBoth;

  els.scenarioPrice.textContent = formatRub(dPrice, { signed: true }) + "/мес";
  els.scenarioChurn.textContent = formatRub(dChurn, { signed: true }) + "/мес";
  els.scenarioClients.textContent = formatRub(dClients, { signed: true }) + "/мес";

  const best = [
    { name: "цена", v: dPrice },
    { name: "цена с оттоком", v: dChurn },
    { name: "клиенты", v: dClients },
    { name: "комбо", v: dBoth },
  ].sort((a, b) => b.v - a.v)[0];
  els.scenarioBoth.textContent = `${best.name}: ${formatRub(best.v, { signed: true })}`;

  els.revCurrent.textContent = formatRub(base.revenue);
  els.revRaised.textContent = formatRub(growth.revenue);
  const maxBar = Math.max(base.revenue, growth.revenue, 1);
  els.barCurrent.style.width = `${(base.revenue / maxBar) * 100}%`;
  els.barRaised.style.width = `${(growth.revenue / maxBar) * 100}%`;
  els.extraMonth.textContent = formatRub(dShow, { signed: true });
  els.extraYear.textContent = formatRub(dShow * 12);

  if (state.edition === "pro") {
    if (i.raise > 0 || i.extraClients > 0 || i.churn > 0) {
      els.betterHint.textContent = `Сейчас лучший ход: «${best.name}» → ${formatRub(
        best.v,
        { signed: true }
      )}/мес.`;
    } else {
      els.betterHint.textContent =
        "Двиньте слайдеры цены, оттока и клиентов — сравним сценарии.";
    }
    if (state.biz === "point") {
      els.extraYouHint.textContent = `Из прироста ${i.nameA}: ${formatRub(
        dShow * splitYou,
        { signed: true }
      )} · ${i.nameB}: ${formatRub(dShow * (1 - splitYou), { signed: true })}`;
    }
  }

  // goals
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

  els.neededCheck.textContent =
    base.clientsMonth > 0 ? formatRub(neededCheck) : state.edition === "simple" ? formatRub(0) : "—";
  els.checkDiff.textContent =
    base.clientsMonth > 0
      ? `Разница с текущим чеком: ${formatRub(neededCheck - i.avgCheck)}`
      : state.edition === "simple"
        ? "Разница с текущим чеком: 0 ₽"
        : "Сначала укажите клиентов и рабочие дни";

  if (neededDay != null) {
    els.neededClients.textContent = `${formatNum(neededDay, 2)}`;
    els.clientsDiff.textContent = `≈ ${formatNum(neededWeek, 1)}/нед · Δ ${formatNum(
      neededDay - i.clientsDay,
      2
    )}`;
  } else {
    els.neededClients.textContent = "—";
    els.clientsDiff.textContent = "";
  }

  const neededNet =
    hoursMonth > 0 ? targetBalance / hoursMonth : i.procMin > 0 && neededDay != null && i.workDays > 0
      ? targetBalance / ((neededDay * i.workDays * i.procMin) / 60)
      : null;
  els.neededNetHour.textContent = neededNet == null ? "—" : formatRub(neededNet);
  els.netHourDiff.textContent =
    neededNet == null || !hoursMonth
      ? ""
      : `Сейчас чистый доход за час: ${formatRub(netHour)}`;

  // tips
  if (state.edition === "pro") {
    const tips = buildTips(i, base, { occupancy });
    els.tipsList.innerHTML = tips
      .map((t) => `<li class="${t.cls}">${t.text}</li>`)
      .join("");
  }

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
    dShow,
    dPrice,
    dChurn,
    dClients,
    neededCheck,
    neededDay,
    neededWeek,
  };
}

function renderBreakdown(base, i) {
  const parts = [
    { name: "Материалы", value: base.materialsTotal, color: "#3558d4" },
    { name: "Аренда", value: i.rent, color: "#e0a33b" },
    { name: "Прочее", value: i.other, color: "#6b778c" },
    { name: "Зарплата", value: i.payroll, color: "#4b6a88" },
    { name: "Реклама", value: i.ads, color: "#0f8a62" },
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
      return `<div class="bd-row"><div class="bd-meta"><span>${p.name}</span><strong>${formatRub(
        p.value
      )} · ${formatNum(pct, 0)}%</strong></div><div class="bar track"><div class="bar fill" style="width:${pct}%;background:${p.color}"></div></div></div>`;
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

function sanitizeInformalNames() {
  const informal = /^(ты|тебе|твой|твоя|твоё|вы)$/i;
  if (informal.test((els.nameA.value || "").trim())) els.nameA.value = "Партнёр 1";
  if (informal.test((els.nameB.value || "").trim())) els.nameB.value = "Партнёр 2";
}

function applyState(data) {
  if (!data || typeof data !== "object") return;
  FIELD_IDS.forEach((id) => {
    if (data[id] != null && els[id]) els[id].value = data[id];
  });
  sanitizeInformalNames();
  if (state.edition === "pro" || data.edition === "pro") {
    if (num(els.clientsDay) > 0) syncClients("day");
    else if (num(els.clientsWeek) > 0) syncClients("week");
  }
  if (data.goalScope === "each" || data.goalScope === "point") state.goalScope = data.goalScope;
  if (data.biz === "master" || data.biz === "point") state.biz = data.biz;
  if (data.edition === "simple" || data.edition === "pro") setEdition(data.edition);
  else {
    setBiz(state.biz, { silent: true });
    els.goalEach.classList.toggle("is-active", state.goalScope === "each");
    els.goalPoint.classList.toggle("is-active", state.goalScope === "point");
    if (els.goalScopeSwitch) {
      els.goalScopeSwitch.dataset.pos =
        state.goalScope === "point" ? "point" : "each";
    }
    calc();
  }
}

function persist() {
  // Больше не пишем основной расчёт в localStorage — при открытии всегда нули,
  // кроме открытия по ссылке с цифрами. Слоты сценариев в Про работают отдельно.
}

function readScenarios() {
  try {
    return JSON.parse(localStorage.getItem(SCENARIO_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeScenarios(obj) {
  localStorage.setItem(SCENARIO_KEY, JSON.stringify(obj));
}

function refreshScenarioMeta() {
  const sc = readScenarios();
  [1, 2, 3].forEach((n) => {
    const item = sc[`s${n}`];
    els[`metaSc${n}`].textContent = item
      ? `${item.label || "слот"} · ${new Date(item.at).toLocaleString("ru-RU")}`
      : "пока пусто";
  });
}

function saveScenario(n) {
  const label = prompt(`Название сценария для слота ${n}`, `Сценарий ${n}`);
  if (label == null) return;
  const sc = readScenarios();
  sc[`s${n}`] = { label: label.trim() || `Сценарий ${n}`, at: Date.now(), data: getState() };
  writeScenarios(sc);
  refreshScenarioMeta();
}

function loadScenario(n) {
  const sc = readScenarios();
  const item = sc[`s${n}`];
  if (!item) {
    alert("Этот слот пока пустой");
    return;
  }
  applyState(item.data);
}

function encodeShare() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(getState()))))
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

async function copyText(value, okMsg) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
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
    `Результат — Точка роста бьюти-мастера`,
    data.edition === "pro"
      ? `(про${data.biz === "point" ? ", точка вдвоём" : ""})`
      : "",
    "",
    `Средний чек: ${Math.round(data.avgCheck).toLocaleString("ru-RU")} ₽`,
    `Клиентов в день: ${formatNum(data.clientsDay, 2)}`,
    `Рабочих дней: ${data.workDays}`,
    `Выручка: ${formatRub(data.revenue)}`,
    `Расходы: ${formatRub(data.expenses)}`,
    `Остаток: ${formatRub(data.balance)}`,
    `Выручка за час: ${formatRub(data.perHour)}`,
  ];
  if (data.biz === "point") {
    lines.push(
      `${data.nameA}: ${formatRub(data.balanceYou)}`,
      `${data.nameB}: ${formatRub(data.balancePartner)}`
    );
  }
  lines.push(
    "",
    `Если поднять чек на +${data.raise.toLocaleString("ru-RU")} ₽:`,
    `${formatRub(data.dShow, { signed: true })} в месяц`,
    `${formatRub(data.dShow * 12)} в год`,
    "",
    `Цель ${formatRub(data.goal)} → нужный чек ${formatRub(data.neededCheck)}`
  );
  return lines.filter(Boolean).join("\n");
}

function resetAll() {
  FIELD_IDS.forEach((id) => {
    if (id === "daysPerWeek") els[id].value = "5";
    else if (id === "splitA") els[id].value = "50";
    else if (id === "nameA") els[id].value = "Партнёр 1";
    else if (id === "nameB") els[id].value = "Партнёр 2";
    else els[id].value = "0";
  });
  state.goalScope = "each";
  state.biz = "master";
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  history.replaceState(null, "", window.location.pathname + window.location.search);
  setEdition("simple");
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
els.copyBtn.addEventListener("click", () =>
  copyText(buildCopyText(calc()), "Скопировано в буфер обмена")
);
els.shareBtn.addEventListener("click", () =>
  copyText(shareUrl(), "Ссылка скопирована")
);
els.shareBtn2.addEventListener("click", () =>
  copyText(shareUrl(), "Ссылка скопирована")
);

[1, 2, 3].forEach((n) => {
  els[`saveSc${n}`].addEventListener("click", () => saveScenario(n));
  els[`loadSc${n}`].addEventListener("click", () => loadScenario(n));
});

(function init() {
  // Всегда стартуем с нулей. Цифры подтягиваются только из ссылки #d=...
  // Старое автосохранение в localStorage больше не подставляем — оно путало.
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("tochka-rosta-v5");
    localStorage.removeItem("tochka-rosta-v4");
    localStorage.removeItem("tochka-rosta-v3");
    localStorage.removeItem("tochka-rosta-v8");
    localStorage.removeItem("tochka-rosta-v6");
  } catch {
    /* ignore */
  }

  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash.includes("=") ? hash : "");
  const token = params.get("d") || (hash.startsWith("d=") ? hash.slice(2) : "");
  if (token) {
    const shared = decodeShare(token);
    if (shared) {
      applyState(shared);
      sanitizeInformalNames();
      refreshScenarioMeta();
      return;
    }
  }

  setEdition("simple");
  sanitizeInformalNames();
  calc();
  refreshScenarioMeta();
})();
