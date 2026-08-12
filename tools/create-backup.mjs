import { createGzip } from "node:zlib";
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

const projectDir = resolve(new URL("..", import.meta.url).pathname);
const backupRoot = resolve(process.env.BACKUP_OUTPUT_DIR || "/home/ubuntu/backups");
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL não está disponível para gerar o dump do banco.");
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupName = `sportv-credenciamento_${timestamp}`;
const backupDir = join(backupRoot, backupName);
mkdirSync(backupDir, { recursive: true });

function run(command, args, options = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, options);
    let stderr = "";
    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) return resolvePromise();
      reject(new Error(`${command} falhou com código ${code}: ${stderr.trim()}`));
    });
  });
}

function sha256(filePath) {
  const hash = createHash("sha256");
  hash.update(readFileSync(filePath));
  return hash.digest("hex");
}

function getGitHead() {
  return new Promise((resolvePromise) => {
    const child = spawn("git", ["rev-parse", "HEAD"], { cwd: projectDir });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.on("close", (code) => resolvePromise(code === 0 ? output.trim() : null));
  });
}

async function createCodeBackup() {
  const output = join(backupDir, `${backupName}_codigo.tar.gz`);
  const excluded = [
    "--exclude=node_modules",
    "--exclude=dist",
    "--exclude=.git",
    "--exclude=.env",
    "--exclude=.env.*",
    "--exclude=.manus",
    "--exclude=.manus-logs",
    "--exclude=backups",
    "--exclude=coverage",
  ];

  await run("tar", [
    ...excluded,
    "-czf",
    output,
    "--transform",
    `s,^,${backupName}/,`,
    "-C",
    projectDir,
    ".",
  ]);
  return output;
}

async function createDatabaseBackup() {
  const url = new URL(databaseUrl);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!database) throw new Error("DATABASE_URL não contém o nome do banco.");

  const dumpPath = join(backupDir, `${backupName}_banco.sql.gz`);
  const args = [
    "--routines",
    "--triggers",
    "--events",
    "--skip-lock-tables",
    "--skip-add-locks",
    "--skip-disable-keys",
    "--no-tablespaces",
    "--default-character-set=utf8mb4",
    `--host=${url.hostname}`,
    `--port=${url.port || "3306"}`,
    `--user=${decodeURIComponent(url.username)}`,
    database,
  ];

  if (url.searchParams.get("ssl") === "true") {
    args.push("--ssl-mode=REQUIRED");
  }

  const dump = spawn("mysqldump", args, {
    env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  dump.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  await Promise.all([
    pipeline(dump.stdout, createGzip({ level: 9 }), createWriteStream(dumpPath)),
    new Promise((resolvePromise, reject) => {
      dump.on("error", reject);
      dump.on("close", (code) => {
        if (code === 0) return resolvePromise();
        reject(new Error(`mysqldump falhou com código ${code}: ${stderr.trim()}`));
      });
    }),
  ]);

  return dumpPath;
}

const codeBackupPath = await createCodeBackup();
const databaseBackupPath = await createDatabaseBackup();
const manifest = {
  application: "sportv-credenciamento",
  createdAt: new Date().toISOString(),
  gitCommit: await getGitHead(),
  files: [
    { name: basename(codeBackupPath), sha256: sha256(codeBackupPath) },
    { name: basename(databaseBackupPath), sha256: sha256(databaseBackupPath) },
  ],
  notes: [
    "O arquivo de código não inclui .env, node_modules, dist, .git ou logs.",
    "O dump contém schema e dados e deve ser tratado como confidencial.",
  ],
};

const manifestPath = join(backupDir, `${backupName}_manifest.json`);
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(
  join(backupDir, "SHA256SUMS.txt"),
  manifest.files.map((file) => `${file.sha256}  ${file.name}`).join("\n") + "\n"
);

console.log(JSON.stringify({ backupDir, codeBackupPath, databaseBackupPath, manifestPath }, null, 2));
