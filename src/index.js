import express from "express";
import cors from "cors";
import { readDB, writeDB } from "./store.js";
import {
  applySearch,
  applyUiFilters,
  applySort,
  applyPagination,
  getStats,
  getFilterOptions,
} from "./query.js";
import authRoutes from "./auth.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/auth", authRoutes);

app.get("/users", async (req, res) => {
  const db = await readDB();

  const {
    page = "1",
    pageSize = "10",
    q,
    sortBy,
    sortDir = "asc",
    organization,
    userName,
    emailAddress,
    phoneNumber,
    status,
    date,
  } = req.query;

  const filters =
    organization || userName || emailAddress || phoneNumber || status || date
      ? { organization, userName, emailAddress, phoneNumber, status, date }
      : undefined;

  let result = db;
  result = applySearch(result, q);
  result = applyUiFilters(result, filters);
  result = applySort(result, sortBy, sortDir);

  return res.json(applyPagination(result, page, pageSize));
});

app.get("/users/:id", async (req, res) => {
  const db = await readDB();
  const user = db.find((u) => u.id === req.params.id) ?? null;
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json(user);
});

app.get("/users", async (req, res) => {
  const db = await readDB();

  const page = Number(toStr(req.query.page) ?? 1);
  const pageSize = Number(toStr(req.query.pageSize) ?? 10);

  const qFinal =
    toStr(req.query.search) ?? toStr(req.query.q) ?? toStr(req.query.query);

  const sortBy = toStr(req.query.sortBy);
  const sortDir = toStr(req.query.sortDir) ?? "asc";

  const filtersRaw = {
    organization: toStr(req.query.organization),
    userName: toStr(req.query.userName),
    emailAddress: toStr(req.query.emailAddress),
    phoneNumber: toStr(req.query.phoneNumber),
    status: toStr(req.query.status),
    date: toStr(req.query.date),
  };

  const filters = Object.fromEntries(
    Object.entries(filtersRaw).filter(([, v]) => v !== "" && v != null),
  );
  const hasFilters = Object.keys(filters).length > 0;

  let result = db;

  result = applySearch(result, qFinal);

  result = applyUiFilters(result, hasFilters ? filters : undefined);

  result = applySort(result, sortBy, sortDir);

  return res.json(applyPagination(result, page, pageSize));
});

app.patch("/users/:id", async (req, res) => {
  const db = await readDB();
  const id = req.params.id;

  const idx = db.findIndex((u) => u.id === id);
  if (idx === -1) return res.status(404).json({ error: "User not found" });

  // merge patch
  const patched = { ...db[idx], ...req.body, id };
  const next = [...db];
  next[idx] = patched;

  await writeDB(next);
  return res.json(patched);
});

app.delete("/users/:id", async (req, res) => {
  const db = await readDB();
  const next = db.filter((u) => u.id !== req.params.id);

  if (next.length === db.length) {
    return res.status(404).json({ error: "User not found" });
  }

  await writeDB(next);
  return res.json({ ok: true });
});

// Dashboard stats (cards)
app.get("/stats", async (_req, res) => {
  const db = await readDB();
  return res.json(getStats(db));
});

// Filter dropdown options (orgs + statuses)
app.get("/filters", async (_req, res) => {
  const db = await readDB();
  return res.json(getFilterOptions(db));
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`API running on PORT ${PORT}`);
});
