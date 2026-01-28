import fs from "node:fs/promises";
import path from "node:path";

const DATA_FILE = path.resolve(process.cwd(), "data/users.json");
const TMP_FILE = path.resolve(process.cwd(), "data/users.json.tmp");

// naive in-process lock (fine for single-node dev)
let writeLock = Promise.resolve();

export const readDB = async () => {
  const raw = await fs.readFile(DATA_FILE, "utf8");
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error("users.json must be an array");
  return data;
};

export const writeDB = (nextArray) => {
  writeLock = writeLock.then(async () => {
    const json = JSON.stringify(nextArray, null, 2);
    await fs.writeFile(TMP_FILE, json, "utf8");
    await fs.rename(TMP_FILE, DATA_FILE);
  });
  return writeLock;
};
