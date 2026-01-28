const normalize = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

const equalsCI = (field, input) => {
  const a = normalize(field);
  const b = normalize(input);
  if (!b) return true;
  return a === b;
};

const isSameDay = (isoDate, ymd) => {
  if (!ymd) return true;
  if (!isoDate) return false;
  return String(isoDate).slice(0, 10) === ymd;
};

const flattenToText = (value) => {
  const parts = [];

  const walk = (v) => {
    if (v == null) return;

    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean"
    ) {
      parts.push(String(v));
      return;
    }

    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }

    if (typeof v === "object") {
      Object.values(v).forEach(walk);
    }
  };

  walk(value);
  return normalize(parts.join(" "));
};

export const applySearch = (data, q) => {
  const query = normalize(q);
  if (!query) return data;

  const tokens = query.split(/\s+/).filter(Boolean);

  return data.filter((u) => {
    const bag = flattenToText(u);

    if (bag.includes(query)) return true;

    return tokens.some((t) => bag.includes(t));
  });
};

export const applyUiFilters = (data, filters) => {
  if (!filters) return data;

  const { organization, userName, emailAddress, phoneNumber, status, date } =
    filters;

  return data.filter((u) => {
    const okOrg = equalsCI(u.organization, organization);
    const okUser = includesCI(u.userName, userName);
    const okEmail = includesCI(u.emailAddress, emailAddress);
    const okPhone = includesCI(String(u.phoneNumber), phoneNumber);
    const okStatus = equalsCI(u.status, status);
    const okDate = isSameDay(u.createdAt, date);

    return okOrg && okUser && okEmail && okPhone && okStatus && okDate;
  });
};

const compare = (a, b) => {
  if (typeof a === "number" && typeof b === "number") return a - b;

  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;

  return String(a ?? "").localeCompare(String(b ?? ""), undefined, {
    numeric: true,
    sensitivity: "base",
  });
};

export const applySort = (data, sortBy, sortDir = "asc") => {
  if (!sortBy) return data;
  const dir = sortDir === "desc" ? -1 : 1;

  return [...data].sort((x, y) => dir * compare(x?.[sortBy], y?.[sortBy]));
};

export const applyPagination = (data, page = 1, pageSize = 10) => {
  const safePageSize = Math.max(1, Math.min(Number(pageSize) || 10, 100));
  const total = data.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(Number(page) || 1, totalPages));

  const start = (safePage - 1) * safePageSize;
  const end = start + safePageSize;

  return {
    data: data.slice(start, end),
    page: safePage,
    pageSize: safePageSize,
    total,
    totalPages,
  };
};

export const getStats = (db) => {
  const totalUsers = db.length;
  const activeUsers = db.filter((u) => normalize(u.status) === "active").length;

  const usersWithLoans = db.filter(
    (u) => u.hasLoan === true || Number(u.loansCount ?? 0) > 0,
  ).length;

  const usersWithSavings = db.filter(
    (u) => u.hasSavings === true || Number(u.savingsCount ?? 0) > 0,
  ).length;

  return { totalUsers, activeUsers, usersWithLoans, usersWithSavings };
};

export const getFilterOptions = (db) => {
  const organizations = Array.from(
    new Set(db.map((u) => String(u.organization ?? "").trim()).filter(Boolean)),
  ).sort();

  const statuses = ["inactive", "pending", "active", "blacklisted"];

  return { organizations, statuses };
};
