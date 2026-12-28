import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const isWin = process.platform === "win32";

const children = [];
let shuttingDown = false;

function killTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  try {
    if (isWin && child.pid) {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
        stdio: "ignore",
      });
    } else if (child.pid) {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // Process may already be gone during shutdown.
    }
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killTree(child);
  }
  setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.pid) {
        try {
          if (isWin) {
            child.kill("SIGKILL");
          } else {
            process.kill(-child.pid, "SIGKILL");
          }
        } catch {
          // Ignore already exited child.
        }
      }
    }
    process.exit(exitCode);
  }, 600);
}

function startProcess(name, command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: "inherit",
    shell: isWin,
    detached: !isWin,
    ...options,
  });
  children.push(child);

  child.on("error", (err) => {
    console.error(`[${name}] Failed to start:`, err.message);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    if (signal) {
      shutdown(1);
    } else if (code !== 0) {
      console.error(`[${name}] Exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });

  return child;
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const backendPort = process.env.PORT || "8000";
console.log(
  `Starting Accountable backend (http://127.0.0.1:${backendPort}) and frontend (http://127.0.0.1:5173)...`,
);

startProcess(
  "backend",
  "uv",
  [
    "run",
    "uvicorn",
    "app.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    backendPort,
    "--reload",
  ],
  { cwd: backendDir, env: { ...process.env } },
);

startProcess(
  "frontend",
  isWin ? "npm.cmd" : "npm",
  ["run", "dev", "--workspace=frontend"],
  { cwd: rootDir, env: { ...process.env } },
);
