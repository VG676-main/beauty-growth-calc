const $ = (id) => document.getElementById(id);

const els = {
  avgCheck: $("avgCheck"),
  clientsDay: $("clientsDay"),
  workDays: $("workDays"),
  procMin: $("procMin"),
  materials: $("materials"),
  rent: $("rent"),
  other: $("other"),
  taxRate: $("taxRate"),
  taxLabel: $("taxLabel"),
  raise: $("raise"),
  raiseLabel: $("raiseLabel"),
  goal: $("goal"),
  revenue: $("revenue"),
  expenses: $("expenses"),
  balance: $("balance"),
  perHour: $("perHour"),
  revCurrent: $("revCurrent"),
  revRaised: $("revRaised"),
  barCurrent: $("barCurrent"),
  barRaised: $("barRaised"),
  extraMonth: $("extraMonth"),
  extraYear: $("extraYear"),
  neededCheck: $("neededCheck"),
  checkDiff: $("checkDiff"),
  copyBtn: $("copyBtn"),
  copyHint: $("copyHint"),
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

function calc() {
  const avgCheck = num(els.avgCheck);
  const clientsDay = num(els.clientsDay);
  const workDays = num(els.workDays);
  const procMin = Math.max(num(els.procMin), 1);
  const materials = num(els.materials);
  const rent = num(els.rent);
  const other = num(els.other);
  const taxPct = num(els.taxRate);
  const raise = num(els.raise);
  const goal = num(els.goal);

  const clientsMonth = clientsDay * workDays;
  const revenue = avgCheck * clientsMonth;
  const materialsTotal = materials * clientsMonth;
  const tax = revenue * (taxPct / 100);
  const expenses = materialsTotal + rent + other + tax;
  const balance = revenue - expenses;
  const perHour = avgCheck / (procMin / 60);

  els.taxLabel.textContent = `${taxPct}%`;
  els.raiseLabel.textContent = `+${raise.toLocaleString("ru-RU")} ₽`;

  els.revenue.textContent = formatRub(revenue);
  els.expenses.textContent = formatRub(expenses);
  els.balance.textContent = formatRub(balance);
  els.perHour.textContent = formatRub(perHour);

  const raisedCheck = avgCheck + raise;
  const raisedRevenue = raisedCheck * clientsMonth;
  const raisedTax = raisedRevenue * (taxPct / 100);
  const raisedExpenses = materialsTotal + rent + other + raisedTax;
  const raisedBalance = raisedRevenue - raisedExpenses;
  const extraMonth = raisedBalance - balance;
  const extraYear = extraMonth * 12;

  els.revCurrent.textContent = formatRub(revenue);
  els.revRaised.textContent = formatRub(raisedRevenue);

  const maxBar = Math.max(revenue, raisedRevenue, 1);
  els.barCurrent.style.width = `${(revenue / maxBar) * 100}%`;
  els.barRaised.style.width = `${(raisedRevenue / maxBar) * 100}%`;

  els.extraMonth.textContent = formatRub(extraMonth, { signed: true });
  els.extraYear.textContent = formatRub(extraYear);

  // goal = revenue * (1 - tax) - materialsTotal - rent - other
  // revenue = (goal + materialsTotal + rent + other) / (1 - tax)
  const taxFactor = 1 - taxPct / 100;
  let neededCheck = 0;
  if (clientsMonth > 0 && taxFactor > 0) {
    const neededRevenue = (goal + materialsTotal + rent + other) / taxFactor;
    neededCheck = neededRevenue / clientsMonth;
  }

  const diff = neededCheck - avgCheck;
  els.neededCheck.textContent = formatRub(neededCheck);
  els.checkDiff.textContent = `Разница с текущим чеком: ${formatRub(diff)}`;

  return {
    avgCheck,
    clientsDay,
    workDays,
    procMin,
    materials,
    rent,
    other,
    taxPct,
    raise,
    goal,
    revenue,
    expenses,
    balance,
    perHour,
    raisedRevenue,
    extraMonth,
    extraYear,
    neededCheck,
    diff,
  };
}

function buildCopyText(data) {
  return [
    "Мой результат — Точка роста бьюти-мастера",
    "",
    `Средний чек: ${Math.round(data.avgCheck).toLocaleString("ru-RU")} ₽`,
    `Клиентов в день: ${data.clientsDay}`,
    `Рабочих дней: ${data.workDays}`,
    `Выручка: ${formatRub(data.revenue)}`,
    `Расходы: ${formatRub(data.expenses)}`,
    `Остаток: ${formatRub(data.balance)}`,
    `Выручка за час: ${formatRub(data.perHour)}`,
    "",
    `Если поднять чек на +${data.raise.toLocaleString("ru-RU")} ₽:`,
    `+ ${formatRub(data.extraMonth)} в месяц`,
    `+ ${formatRub(data.extraYear)} в год`,
    "",
    `Цель ${formatRub(data.goal)} → нужный чек ${formatRub(data.neededCheck)}`,
    `(разница ${formatRub(data.diff)})`,
  ].join("\n");
}

const inputs = [
  els.avgCheck,
  els.clientsDay,
  els.workDays,
  els.procMin,
  els.materials,
  els.rent,
  els.other,
  els.taxRate,
  els.raise,
  els.goal,
];

inputs.forEach((el) => {
  el.addEventListener("input", calc);
});

els.copyBtn.addEventListener("click", async () => {
  const data = calc();
  const text = buildCopyText(data);
  try {
    await navigator.clipboard.writeText(text);
    els.copyHint.hidden = false;
    setTimeout(() => {
      els.copyHint.hidden = true;
    }, 2200);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
    els.copyHint.hidden = false;
    setTimeout(() => {
      els.copyHint.hidden = true;
    }, 2200);
  }
});

calc();
