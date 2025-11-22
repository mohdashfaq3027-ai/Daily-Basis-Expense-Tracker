const API_BASE = window.location.origin;
const CATEGORIES = ["fuel", "food", "travel", "snacks", "other"];

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

const elements = {
  userSelect: document.getElementById("userSelect"),
  addUserForm: document.getElementById("addUserForm"),
  newUserInput: document.getElementById("newUserInput"),
  deleteUserBtn: document.getElementById("deleteUserBtn"),
  expenseForm: document.getElementById("expenseForm"),
  expenseDate: document.getElementById("expenseDate"),
  expenseCategory: document.getElementById("expenseCategory"),
  expenseNote: document.getElementById("expenseNote"),
  expenseAmount: document.getElementById("expenseAmount"),
  tableBody: document.getElementById("expenseTableBody"),
  summaryWeek: document.getElementById("summaryWeekTotal"),
  summaryMonth: document.getElementById("summaryMonthTotal"),
  summaryTopCategory: document.getElementById("summaryTopCategory"),
  weeklyChart: document.getElementById("weeklyChart"),
  monthlyChart: document.getElementById("monthlyChart"),
  comparisonBody: document.getElementById("userComparisonBody"),
  comparisonHighlights: document.getElementById("comparisonHighlights"),
  calcExpression: document.getElementById("calcExpression"),
  calcButtons: document.getElementById("calcButtons"),
  calcResult: document.getElementById("calcResult"),
  resetBtn: document.getElementById("resetDataBtn"),
  exportBtn: document.getElementById("exportDataBtn"),
  themeToggle: document.getElementById("themeToggle"),
};

let state = { users: [], expenses: [] };
let activeUser = null;

const charts = {
  weekly: null,
  monthly: null,
};

init();

async function init() {
  initTheme();
  elements.expenseDate.value = toInputDate(new Date());
  bindEvents();
  await loadState();
  if (!activeUser && state.users.length > 0) {
    activeUser = state.users[0];
  } else if (!activeUser) {
    activeUser = await addDefaultUser();
  }
  renderAll();
}

function bindEvents() {
  elements.userSelect.addEventListener("change", (event) => {
    activeUser = event.target.value;
    renderAll();
  });

  elements.addUserForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = elements.newUserInput.value.trim();
    if (!name) return;
    try {
      await apiCreateUser(name);
      activeUser = name;
      elements.newUserInput.value = "";
      await loadState();
      renderAll();
    } catch (error) {
      alert(error.message || "Failed to create user.");
    }
  });

  elements.deleteUserBtn.addEventListener("click", async () => {
    if (!activeUser) return;
    if (state.users.length === 1) {
      alert("You need at least one user.");
      return;
    }
    if (confirm(`Remove ${activeUser} and all their expenses?`)) {
      try {
        await apiDeleteUser(activeUser);
        await loadState();
        activeUser = state.users[0] ?? (await addDefaultUser());
        renderAll();
      } catch (error) {
        alert(error.message || "Failed to delete user.");
      }
    }
  });

  elements.expenseForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!activeUser) {
      alert("Create a user first.");
      return;
    }
    const date = elements.expenseDate.value;
    const category = elements.expenseCategory.value;
    const amount = Number.parseFloat(elements.expenseAmount.value);
    const note = elements.expenseNote.value.trim();

    if (!date || Number.isNaN(amount) || amount <= 0) {
      alert("Please provide a valid date and amount.");
      return;
    }

    const entry = {
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      user: activeUser,
      category,
      amount,
      note,
      date: new Date(date).toISOString(),
    };

    try {
      await apiCreateExpense(entry);
      elements.expenseForm.reset();
      elements.expenseDate.value = toInputDate(new Date());
      await loadState();
      renderAll();
    } catch (error) {
      alert(error.message || "Failed to create expense.");
    }
  });

  elements.tableBody.addEventListener("click", async (event) => {
    const deleteBtn = event.target.closest("[data-delete-id]");
    if (!deleteBtn) return;
    const id = deleteBtn.dataset.deleteId;
    try {
      await apiDeleteExpense(id);
      await loadState();
      renderAll();
    } catch (error) {
      alert(error.message || "Failed to delete expense.");
    }
  });

  elements.resetBtn.addEventListener("click", async () => {
    if (!confirm("Reset demo data? This cannot be undone.")) return;
    try {
      await apiSeedData();
      await loadState();
      activeUser = state.users[0];
      renderAll();
    } catch (error) {
      alert(error.message || "Failed to reset data.");
    }
  });

  elements.exportBtn.addEventListener("click", async () => {
    try {
      const data = await apiGetAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "expense-tracker-data.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(error.message || "Failed to export data.");
    }
  });

  elements.calcButtons.addEventListener("click", handleCalcButtonPress);

  if (elements.themeToggle) {
    elements.themeToggle.addEventListener("click", toggleTheme);
  }
}

function renderAll() {
  renderUserSelect();
  renderExpenseTable();
  updateSummaries();
  renderCharts();
  renderComparison();
}

function renderUserSelect() {
  elements.userSelect.innerHTML = state.users
    .map(
      (user) => `<option value="${user}" ${
        user === activeUser ? "selected" : ""
      }>${user}</option>`,
    )
    .join("");
}

function renderExpenseTable() {
  const rows = getExpensesForUser(activeUser);
  if (!rows.length) {
    elements.tableBody.innerHTML =
      '<tr><td colspan="5" class="muted">No expenses yet.</td></tr>';
    return;
  }
  elements.tableBody.innerHTML = rows
    .map(
      (expense) => `
      <tr>
        <td>${dateFormatter.format(new Date(expense.date))}</td>
        <td>${capitalize(expense.category)}</td>
        <td>${expense.note || "—"}</td>
        <td class="numeric">${currencyFormatter.format(expense.amount)}</td>
        <td class="numeric">
          <button class="ghost-btn danger" data-delete-id="${expense.id}">
            Delete
          </button>
        </td>
      </tr>
    `,
    )
    .join("");
}

function updateSummaries() {
  const expenses = getExpensesForUser(activeUser);
  const weekStart = startOfWeek(new Date());
  const monthStart = startOfMonth(new Date());

  const weekTotal = sumAmounts(
    expenses.filter((e) => new Date(e.date) >= weekStart),
  );
  const monthExpenses = expenses.filter(
    (e) => new Date(e.date) >= monthStart && isSameMonth(e.date, monthStart),
  );
  const monthTotal = sumAmounts(monthExpenses);

  const topCategory = monthExpenses
    .reduce((acc, expense) => {
      acc[expense.category] = (acc[expense.category] ?? 0) + expense.amount;
      return acc;
    }, {});

  const topEntry = Object.entries(topCategory).sort((a, b) => b[1] - a[1])[0];

  elements.summaryWeek.textContent = currencyFormatter.format(weekTotal);
  elements.summaryMonth.textContent = currencyFormatter.format(monthTotal);
  elements.summaryTopCategory.textContent = topEntry
    ? `${capitalize(topEntry[0])} (${currencyFormatter.format(topEntry[1])})`
    : "—";
}

function renderCharts() {
  const expenses = getExpensesForUser(activeUser);
  const weeklySeries = buildWeeklySeries(expenses);
  const monthlyBreakdown = buildMonthlyBreakdown(expenses);

  charts.weekly = updateChart(
    charts.weekly,
    elements.weeklyChart,
    {
      labels: weeklySeries.map((item) => item.label),
      datasets: [
        {
          label: "Total",
          data: weeklySeries.map((item) => item.total),
          fill: true,
          borderColor: "#2563eb",
          backgroundColor: "rgba(37, 99, 235, 0.15)",
          tension: 0.35,
        },
      ],
    },
    {
      scales: {
        y: {
          beginAtZero: true,
        },
      },
    },
    "line",
  );

  charts.monthly = updateChart(
    charts.monthly,
    elements.monthlyChart,
    {
      labels: monthlyBreakdown.labels,
      datasets: [
        {
          label: "This month",
          data: monthlyBreakdown.values,
          backgroundColor: [
            "rgba(37, 99, 235, 0.9)",
            "rgba(147, 51, 234, 0.9)",
            "rgba(234, 88, 12, 0.9)",
            "rgba(5, 150, 105, 0.9)",
            "rgba(15, 23, 42, 0.9)",
          ],
          borderColor: "#fff",
          borderWidth: 2,
        },
      ],
    },
    {
      plugins: {
        legend: { position: "right" },
      },
    },
    "pie",
  );
}

function renderComparison() {
  const monthStart = startOfMonth(new Date());
  const weekStart = startOfWeek(new Date());
  const rows = state.users.map((user) => {
    const expenses = getExpensesForUser(user);
    const monthTotal = sumAmounts(
      expenses.filter((e) => new Date(e.date) >= monthStart),
    );
    const weekTotal = sumAmounts(
      expenses.filter((e) => new Date(e.date) >= weekStart),
    );
    return { user, monthTotal, weekTotal };
  });

  rows.sort((a, b) => b.monthTotal - a.monthTotal);

  elements.comparisonBody.innerHTML = rows
    .map(
      (entry) => `
        <tr>
          <td>${entry.user}</td>
          <td class="numeric">${currencyFormatter.format(entry.monthTotal)}</td>
          <td class="numeric">${currencyFormatter.format(entry.weekTotal)}</td>
        </tr>
      `,
    )
    .join("");

  const highlights = [];
  if (rows.length) {
    const topMonth = rows[0];
    const topWeek = [...rows].sort((a, b) => b.weekTotal - a.weekTotal)[0];
    const totalMonth = rows.reduce((sum, row) => sum + row.monthTotal, 0);
    highlights.push(
      `${topMonth.user} leads this month (${currencyFormatter.format(topMonth.monthTotal)})`,
    );
    if (topWeek) {
      highlights.push(
        `${topWeek.user} leads this week (${currencyFormatter.format(topWeek.weekTotal)})`,
      );
    }
    highlights.push(`Group month spend ${currencyFormatter.format(totalMonth)}`);
  }

  elements.comparisonHighlights.innerHTML = highlights.length
    ? highlights.map((text) => `<li>${text}</li>`).join("")
    : '<li>No comparison data yet.</li>';
}

function handleCalcButtonPress(event) {
  const button = event.target.closest("[data-op]");
  if (!button) return;
  const op = button.dataset.op;
  if (op === "clear") {
    elements.calcExpression.value = "";
    elements.calcResult.textContent = "Result: 0";
    return;
  }
  if (op === "=") {
    evaluateExpression();
    return;
  }
  if (op === "%") {
    const value = safeEvaluate(elements.calcExpression.value);
    if (value == null) {
      elements.calcResult.textContent = "Result: invalid expression";
      return;
    }
    const percent = value / 100;
    elements.calcExpression.value = formatCalcResult(percent);
    elements.calcResult.textContent = `Result: ${formatCalcResult(percent)}`;
    return;
  }
  if (op === ".") {
    elements.calcExpression.value += ".";
    return;
  }
  elements.calcExpression.value += ` ${op} `;
  elements.calcExpression.focus();
}

function evaluateExpression() {
  const value = safeEvaluate(elements.calcExpression.value);
  if (value == null) {
    elements.calcResult.textContent = "Result: invalid expression";
    return;
  }
  const formatted = formatCalcResult(value);
  elements.calcResult.textContent = `Result: ${formatted}`;
  elements.calcExpression.value = formatted;
}

function safeEvaluate(expression) {
  const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, "");
  if (!sanitized.trim()) return null;
  try {
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${sanitized});`)();
    if (!Number.isFinite(result)) {
      return null;
    }
    return result;
  } catch (error) {
    return null;
  }
}

function formatCalcResult(value) {
  if (!Number.isFinite(value)) return "∞";
  const rounded = Math.round(value * 100000) / 100000;
  return Number(rounded.toString()).toString();
}

function buildWeeklySeries(expenses) {
  const weeks = [];
  const now = new Date();
  const startOfCurrentWeek = startOfWeek(now);

  for (let i = 5; i >= 0; i -= 1) {
    const weekStart = new Date(startOfCurrentWeek);
    weekStart.setDate(weekStart.getDate() - i * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const total = sumAmounts(
      expenses.filter((expense) => {
        const date = new Date(expense.date);
        return date >= weekStart && date < weekEnd;
      }),
    );

    weeks.push({
      label: dateFormatter.format(weekStart),
      total,
    });
  }
  return weeks;
}

function buildMonthlyBreakdown(expenses) {
  const monthStart = startOfMonth(new Date());
  const filtered = expenses.filter(
    (expense) => new Date(expense.date) >= monthStart,
  );
  const totals = CATEGORIES.reduce(
    (acc, category) => ({ ...acc, [category]: 0 }),
    {},
  );
  filtered.forEach((expense) => {
    totals[expense.category] += expense.amount;
  });
  const labels = Object.keys(totals).map(capitalize);
  const values = Object.values(totals);
  return { labels, values };
}

function updateChart(instance, canvas, data, options, type) {
  if (!canvas) return null;
  if (instance) {
    instance.data = data;
    instance.options = {
      ...instance.options,
      ...options,
    };
    instance.update();
    return instance;
  }
  return new Chart(canvas, {
    type,
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: true, position: "top" },
        tooltip: {
          callbacks: {
            label(context) {
              const label = context.dataset.label || "";
              const value = currencyFormatter.format(context.parsed.y ?? context.parsed);
              return `${label}: ${value}`;
            },
          },
        },
      },
      ...options,
    },
  });
}

function getExpensesForUser(user) {
  if (!user) return [];
  return state.expenses.filter((expense) => expense.user === user);
}

function startOfWeek(date) {
  const result = new Date(date);
  const day = result.getDay();
  const diff = (day + 6) % 7; // Monday as start
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - diff);
  return result;
}

function startOfMonth(date) {
  const result = new Date(date);
  result.setDate(1);
  result.setHours(0, 0, 0, 0);
  return result;
}

function isSameMonth(dateA, monthStart) {
  const d = new Date(dateA);
  return (
    d.getMonth() === monthStart.getMonth() &&
    d.getFullYear() === monthStart.getFullYear()
  );
}

function sumAmounts(records) {
  return records.reduce((sum, record) => sum + Number(record.amount || 0), 0);
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function toInputDate(date) {
  return date.toISOString().split("T")[0];
}

// API Functions
async function apiGetUsers() {
  const response = await fetch(`${API_BASE}/api/users`);
  if (!response.ok) throw new Error("Failed to fetch users");
  return response.json();
}

async function apiCreateUser(name) {
  const response = await fetch(`${API_BASE}/api/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create user");
  }
  return response.json();
}

async function apiDeleteUser(name) {
  const response = await fetch(`${API_BASE}/api/users/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to delete user");
  }
  return response.json();
}

async function apiGetExpenses(user = null) {
  const url = user
    ? `${API_BASE}/api/expenses?user=${encodeURIComponent(user)}`
    : `${API_BASE}/api/expenses`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch expenses");
  return response.json();
}

async function apiCreateExpense(expense) {
  const response = await fetch(`${API_BASE}/api/expenses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(expense),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create expense");
  }
  return response.json();
}

async function apiDeleteExpense(id) {
  const response = await fetch(`${API_BASE}/api/expenses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to delete expense");
  }
  return response.json();
}

async function apiGetAllData() {
  const response = await fetch(`${API_BASE}/api/data`);
  if (!response.ok) throw new Error("Failed to fetch data");
  return response.json();
}

async function apiSeedData() {
  const response = await fetch(`${API_BASE}/api/seed`, {
    method: "POST",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to seed data");
  }
  return response.json();
}

async function loadState() {
  try {
    const [users, expenses] = await Promise.all([
      apiGetUsers(),
      apiGetExpenses(),
    ]);
    state = { users, expenses };
  } catch (error) {
    console.error("Failed to load data", error);
    state = { users: [], expenses: [] };
  }
}

async function addDefaultUser() {
  const name = "Demo User";
  try {
    await apiCreateUser(name);
    await loadState();
    return name;
  } catch (error) {
    console.error("Failed to create default user", error);
    return null;
  }
}

// Theme Toggle Functions
function initTheme() {
  const savedTheme = localStorage.getItem("theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  updateThemeIcon(savedTheme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  const newTheme = currentTheme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", newTheme);
  localStorage.setItem("theme", newTheme);
  updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
  if (elements.themeToggle) {
    const icon = elements.themeToggle.querySelector(".theme-icon");
    if (icon) {
      icon.textContent = theme === "dark" ? "☀️" : "🌙";
    }
  }
}

