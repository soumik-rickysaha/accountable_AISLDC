import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const isWin = process.platform === "win32";

const child = spawn("uv", ["run", "python", "-m", "app.seed", "--reset"], {
  cwd: backendDir,
  stdio: "inherit",
  shell: isWin,
  env: { ...process.env },
});

child.on("error", (err) => {
  console.error("Failed to run seed command:", err.message);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
