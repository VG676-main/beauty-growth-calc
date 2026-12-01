import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const js = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");

const bad = [];
const informalRe =
  /(?<![\wА-Яа-я])(ты|тебе|тобой|твой|твоя|твоё|твои|хочешь|узнай|укаж(?:и|ите)?(?!\s*те)|заполни(?!те)|двинь(?!те)|считай(?!те)|дорогой мастер|мой результат)(?![\wА-Яа-я])/gi;

function scan(name, text) {
  // Allow "Укажите" / "Заполните" / "Считайте" — check raw informal forms carefully
  const patterns = [
    [/\bТы\b/g, "Ты"],
    [/\bты\b/g, "ты"],
    [/тебе/gi, "тебе"],
    [/\bТвои\b/g, "Твои"],
    [/\bТвой\b/g, "Твой"],
    [/\bТвоя\b/g, "Твоя"],
    [/\bТвоё\b/g, "Твоё"],
    [/хочешь/gi, "хочешь"],
    [/Узнай /g, "Узнай "],
    [/Укажи[^.т]/g, "Укажи"],
    [/Заполни[^.т]/g, "Заполни"],
    [/Двинь[^.т]/g, "Двинь"],
    [/Считай[^.т]/g, "Считай"],
    [/дорогой мастер/gi, "дорогой мастер"],
    [/мой результат/gi, "мой результат"],
    [/value="Ты"/g, 'value="Ты"'],
    [/value="Вы"/g, 'value="Вы" as name default'],
  ];
  for (const [re, label] of patterns) {
    const m = text.match(re);
    if (m) bad.push(`${name}: found «${label}» ×${m.length}`);
  }
}

scan("index.html", html);
scan(
  "app.js",
  js.replace(/function sanitizeInformalNames\([\s\S]*?\n\}/, "")
);

// Structural checks
const mustHave = [
  ['id="editionSimple"', html],
  ['id="editionPro"', html],
  ['id="bizMaster"', html],
  ['id="bizPoint"', html],
  ['id="goalScopeSwitch"', html],
  ["point-only", html],
  ['body[data-biz="master"] .point-only', css],
  ["sanitizeInformalNames", js],
  ["Партнёр 1", html],
  ["Партнёр 2", html],
];
for (const [needle, src] of mustHave) {
  if (!src.includes(needle)) bad.push(`missing: ${needle}`);
}

// Calc suite
function computeBalance({ check, clientsMonth, materials, rent, other, payroll = 0, ads = 0, taxPct }) {
  const revenue = check * clientsMonth;
  const materialsTotal = materials * clientsMonth;
  const tax = revenue * (taxPct / 100);
  const fixed = rent + other + payroll + ads;
  const expenses = materialsTotal + fixed + tax;
  const balance = revenue - expenses;
  const unitMargin = check * (1 - taxPct / 100) - materials;
  return { revenue, expenses, balance, unitMargin, tax, materialsTotal, fixed };
}

const cases = [];
function ok(name, cond, detail) {
  if (!cond) bad.push(`CALC ${name}: ${detail}`);
  else cases.push(name);
}

// Ordinary screenshot
let b = computeBalance({ check: 2500, clientsMonth: 80, materials: 350, rent: 30000, other: 10000, taxPct: 4 });
ok("ordinary revenue", b.revenue === 200000, b.revenue);
ok("ordinary expenses", b.expenses === 76000, b.expenses);
ok("ordinary balance", b.balance === 124000, b.balance);
let raised = computeBalance({ check: 2700, clientsMonth: 80, materials: 350, rent: 30000, other: 10000, taxPct: 4 });
ok("ordinary raise", raised.balance - b.balance === 15360, raised.balance - b.balance);
ok("ordinary year", (raised.balance - b.balance) * 12 === 184320, "");
ok("ordinary goal check", Math.round((200000 + 40000 + 28000) / (80 * 0.96)) === 3490, "");

// Master other numbers
b = computeBalance({ check: 5000, clientsMonth: 2 * 18, materials: 200, rent: 0, other: 5000, taxPct: 4 });
ok("master solo revenue", b.revenue === 180000, b.revenue);
ok("master solo balance", b.balance === 180000 - 7200 - 5000 - 7200, `${b.balance}`);
// materials 200*36=7200, tax=7200, other=5000 -> bal = 180000-7200-5000-7200 = 160600
ok("master solo bal exact", b.balance === 160600, b.balance);

// Point with payroll/ads
b = computeBalance({
  check: 3500,
  clientsMonth: 12 * 20,
  materials: 450,
  rent: 250000,
  other: 30000,
  payroll: 20000,
  ads: 15000,
  taxPct: 6,
});
const you = b.balance * 0.4;
const partner = b.balance * 0.6;
ok("point split", Math.abs(you + partner - b.balance) < 1e-6, "");
ok("point revenue", b.revenue === 840000, b.revenue);

// Break-even
const unit = 2500 * 0.96 - 350;
const beDay = 40000 / unit / 20;
ok("beDay", Math.abs(beDay - 0.9756) < 0.01, beDay);

// Churn worse than pure raise
const pure = computeBalance({ check: 3000, clientsMonth: 100, materials: 300, rent: 50000, other: 10000, taxPct: 4 });
const withChurn = computeBalance({ check: 3000, clientsMonth: 80, materials: 300, rent: 50000, other: 10000, taxPct: 4 });
ok("churn hurts", withChurn.balance < pure.balance, "");

// Capacity
ok("capacity", Math.abs((9 * 60) / 75 - 7.2) < 1e-9, "");

// Visibility contract in source
ok(
  "goal switch is point-only",
  /id="goalScopeSwitch"[^>]*point-only|point-only[^>]*id="goalScopeSwitch"/.test(html.replace(/\n/g, " ")),
  "goalScopeSwitch missing point-only"
);

console.log(`Passed calc/UI contracts: ${cases.length}`);
if (bad.length) {
  console.error("FAILURES:\n" + bad.join("\n"));
  process.exit(1);
}
console.log("QA CHECK PASSED");
