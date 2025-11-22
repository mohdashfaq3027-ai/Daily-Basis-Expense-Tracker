import express from "express";
import cors from "cors";
import Database from "better-sqlite3";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static("."));

const db = new Database("expenses.db");

// Initialize database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    user TEXT NOT NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    note TEXT,
    date TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user) REFERENCES users(name)
  );

  CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user);
  CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
`);

// API Routes

// Get all users
app.get("/api/users", (req, res) => {
  try {
    const users = db.prepare("SELECT name FROM users ORDER BY name").all();
    res.json(users.map((u) => u.name));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new user
app.post("/api/users", (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "User name is required" });
    }

    const trimmedName = name.trim();
    const stmt = db.prepare("INSERT INTO users (name) VALUES (?)");
    stmt.run(trimmedName);
    res.status(201).json({ name: trimmedName });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "User already exists" });
    }
    res.status(500).json({ error: error.message });
  }
});

// Delete a user
app.delete("/api/users/:name", (req, res) => {
  try {
    const { name } = req.params;
    const deleteUser = db.prepare("DELETE FROM users WHERE name = ?");
    const deleteExpenses = db.prepare("DELETE FROM expenses WHERE user = ?");

    db.transaction(() => {
      deleteExpenses.run(name);
      const result = deleteUser.run(name);
      if (result.changes === 0) {
        return res.status(404).json({ error: "User not found" });
      }
    })();

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all expenses (optionally filtered by user)
app.get("/api/expenses", (req, res) => {
  try {
    const { user } = req.query;
    let expenses;

    if (user) {
      expenses = db
        .prepare(
          "SELECT id, user, category, amount, note, date FROM expenses WHERE user = ? ORDER BY date DESC",
        )
        .all(user);
    } else {
      expenses = db
        .prepare(
          "SELECT id, user, category, amount, note, date FROM expenses ORDER BY date DESC",
        )
        .all();
    }

    res.json(expenses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new expense
app.post("/api/expenses", (req, res) => {
  try {
    const { id, user, category, amount, note, date } = req.body;

    if (!id || !user || !category || !amount || !date) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const stmt = db.prepare(
      "INSERT INTO expenses (id, user, category, amount, note, date) VALUES (?, ?, ?, ?, ?, ?)",
    );
    stmt.run(id, user, category, amount, note || null, date);

    res.status(201).json({ id, user, category, amount, note, date });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT") {
      return res.status(409).json({ error: "Expense ID already exists" });
    }
    res.status(500).json({ error: error.message });
  }
});

// Delete an expense
app.delete("/api/expenses/:id", (req, res) => {
  try {
    const { id } = req.params;
    const stmt = db.prepare("DELETE FROM expenses WHERE id = ?");
    const result = stmt.run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Expense not found" });
    }

    res.json({ message: "Expense deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all data (for export)
app.get("/api/data", (req, res) => {
  try {
    const users = db.prepare("SELECT name FROM users ORDER BY name").all();
    const expenses = db
      .prepare(
        "SELECT id, user, category, amount, note, date FROM expenses ORDER BY date DESC",
      )
      .all();

    res.json({
      users: users.map((u) => u.name),
      expenses,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Seed demo data (optional endpoint)
app.post("/api/seed", (req, res) => {
  try {
    const categories = ["fuel", "food", "travel", "snacks", "other"];
    const demoUsers = ["Alex", "Jordan", "Maya"];
    const today = new Date();

    db.transaction(() => {
      // Clear existing data
      db.prepare("DELETE FROM expenses").run();
      db.prepare("DELETE FROM users").run();

      // Insert users
      const insertUser = db.prepare("INSERT INTO users (name) VALUES (?)");
      demoUsers.forEach((user) => insertUser.run(user));

      // Insert expenses
      const insertExpense = db.prepare(
        "INSERT INTO expenses (id, user, category, amount, note, date) VALUES (?, ?, ?, ?, ?, ?)",
      );

      demoUsers.forEach((user, userIndex) => {
        for (let i = 0; i < 18; i += 1) {
          const daysAgo = i * 2 + userIndex;
          const date = new Date(today);
          date.setDate(today.getDate() - daysAgo);
          const category = categories[(i + userIndex) % categories.length];
          const amount = Math.round((8 + Math.random() * 60) * 100) / 100;
          const id = `${user}-${i}-${Date.now()}-${Math.random()}`;
          const note = `${category.charAt(0).toUpperCase() + category.slice(1)} run`;

          insertExpense.run(
            id,
            user,
            category,
            amount,
            note,
            date.toISOString(),
          );
        }
      });
    })();

    res.json({ message: "Demo data seeded successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

