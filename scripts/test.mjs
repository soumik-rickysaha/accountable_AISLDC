import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const frontendDir = path.join(rootDir, "frontend");
const vitestBin = path.join(rootDir, "node_modules", "vitest", "vitest.mjs");
const playwrightBin = path.join(
  rootDir,
  "node_modules",
  "@playwright",
  "test",
  "cli.js",
);
const isWin = process.platform === "win32";

function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.toLowerCase().startsWith("npm_")) {
      delete env[key];
    }
  }
  return { ...env, ...extra };
}

function runStep(name, command, args, options = {}) {
  console.log(`\n=== ${name} ===`);
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: rootDir,
      stdio: "inherit",
      ...options,
    });
    child.on("error", (err) => {
      console.error(`[${name}] Failed to launch:`, err.message);
      resolve(1);
    });
    child.on("exit", (code, signal) => {
      if (signal) {
        console.error(`[${name}] Terminated by signal ${signal}`);
        resolve(1);
      } else if (code !== 0) {
        console.error(`[${name}] Exited with code ${code}`);
        resolve(code ?? 1);
      } else {
        resolve(0);
      }
    });
  });
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-test-"));
  const testDbPath = path.join(tempDir, "e2e-accountable.db");

  const cleanup = () => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore temp cleanup failure on exit.
    }
  };

  try {
    const backendCode = await runStep(
      "Backend tests (pytest)",
      "uv",
      ["run", "pytest"],
      { shell: isWin, env: cleanEnv() },
    );
    if (backendCode !== 0) {
      cleanup();
      process.exit(backendCode);
    }

    const frontendCode = await runStep(
      "Frontend unit tests (vitest)",
      process.execPath,
      [vitestBin, "run"],
      { cwd: frontendDir, env: cleanEnv() },
    );
    if (frontendCode !== 0) {
      cleanup();
      process.exit(frontendCode);
    }

    const e2eCode = await runStep(
      "End-to-end tests (playwright)",
      process.execPath,
      [playwrightBin, "test", "--config", "e2e/playwright.config.ts"],
      {
        cwd: rootDir,
        env: cleanEnv({ ACCOUNTABLE_DB_PATH: testDbPath }),
      },
    );
    cleanup();
    process.exit(e2eCode);
  } catch (err) {
    console.error("Test runner error:", err);
    cleanup();
    process.exit(1);
  }
}

main();
