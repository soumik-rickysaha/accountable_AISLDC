import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend");
const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
const defaultDbPath = path.resolve(backendDir, "data", "accountable.db");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-pw-"));
const dbPath = path.resolve(
  process.env.ACCOUNTABLE_DB_PATH || path.join(tempDir, "test-accountable.db"),
);

if (dbPath === defaultDbPath) {
  throw new Error(
    "Refusing to run E2E tests against backend/data/accountable.db. Use an isolated ACCOUNTABLE_DB_PATH.",
  );
}

const API_PORT = 8012;
const WEB_PORT = 5182;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: {
    timeout: 8_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    headless: false,
    viewport: null,
    launchOptions: {
      args: ["--start-maximized"],
    },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: backendDir,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        ACCOUNTABLE_DB_PATH: dbPath,
        CORS_ORIGINS: `http://127.0.0.1:${WEB_PORT},http://localhost:${WEB_PORT}`,
      },
    },
    {
      command: `"${process.execPath}" "${viteBin}" --host 127.0.0.1 --port ${WEB_PORT}`,
      cwd: frontendDir,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
