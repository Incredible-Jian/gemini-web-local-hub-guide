import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const repo = path.dirname(fileURLToPath(import.meta.url));
const data = path.join(repo, ".hub-data");
const configFile = path.join(data, "config.json");
const upstream = path.join(repo, "node_modules", "gemini-local-master-hub");
const patchPaths = ["patches/server.mjs.patch", "patches/oauth2.mjs.patch"];
const googleHosts = [
  "oauth-redirect.googleusercontent.com",
  "oauth-redirect-test.googleusercontent.com",
  "oauth-redirect-sandbox.googleusercontent.com",
];

function saveConfig(config) {
  const staging = configFile + ".tmp";
  fs.writeFileSync(staging, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(staging, configFile);
}

function applyPatches() {
  const version = JSON.parse(fs.readFileSync(path.join(upstream, "package.json"), "utf8")).version;
  if (version !== "2.0.6") throw new Error("Run npm ci to install the supported Hub version.");
  const apply = (flags) => spawnSync("git", ["-c", "core.autocrlf=false", "apply", "--ignore-whitespace", "--directory=node_modules/gemini-local-master-hub", ...flags, ...patchPaths], {
    cwd: repo, encoding: "utf8",
  });
  if (apply(["--reverse", "--check"]).status === 0) return;
  const result = apply([]);
  if (result.status !== 0) throw new Error(result.stderr?.trim() || "Git could not apply the patches.");
}

function init(project) {
  if (!project) throw new Error('Usage: npm run setup -- init "C:\\path\\to\\project"');
  if (fs.existsSync(configFile)) throw new Error("Hub is already initialized. Edit .hub-data/config.json to manage projects.");
  const projectDir = fs.realpathSync.native(project);
  if (!fs.statSync(projectDir).isDirectory() || projectDir === path.parse(projectDir).root) {
    throw new Error("Choose an individual project directory.");
  }
  const git = spawnSync("where.exe", ["git.exe"], { encoding: "utf8" });
  const gitPath = git.stdout?.split(/\r?\n/).find(Boolean);
  if (git.status !== 0 || !gitPath) throw new Error("Install Git for Windows and add it to PATH.");
  const port = Number(process.env.HUB_PORT || 28890);
  const adminPort = Number(process.env.HUB_ADMIN_PORT || 28891);
  if ([port, adminPort].some(value => !Number.isInteger(value) || value < 1024 || value > 65535) || port === adminPort) {
    throw new Error("Set distinct, non-privileged Hub and admin ports.");
  }
  applyPatches();
  fs.mkdirSync(data, { recursive: true });
  const checks = [];
  if (fs.existsSync(path.join(projectDir, ".git"))) checks.push("git_diff_check");
  if (fs.existsSync(path.join(projectDir, "package.json"))) checks.push("package_json");
  saveConfig({
    host: "127.0.0.1", port, adminPort,
    authMode: "oauth2", securityProfile: "standard", disableShell: true,
    disableUpdateCheck: true, disableAdminConsole: false, desktopNotifications: false,
    trustProxyHeaders: false,
    secretShield: true, sensitivePathGuard: true, allowAllPaths: false,
    allowedRoots: [projectDir], defaultWorkspaceDir: projectDir, defaultCwd: projectDir,
    enabledToolGroups: ["core", "git"], agents: {},
    webAllowedTools: ["list_dir", "read_file", "write_file", "edit_file", "batch_read", "batch_edit", "find_files", "grep_search", "code_outline", "batch_outline", "git_inspect", "web_project_check"],
    webProjectChecks: [{ root: projectDir, checks }], webGitExe: gitPath,
    maxOutputChars: 16000,
  });
  console.log("Hub initialized. Run npm start.");
}

function registerGoogle(redirectUri) {
  if (!redirectUri) throw new Error('Usage: npm run setup -- google "paste the redirect URI copied from Gemini"');
  const redirect = new URL(redirectUri);
  if (redirect.protocol !== "https:" || redirect.port || redirect.username || redirect.password
    || !googleHosts.includes(redirect.hostname) || !/^\/[ar]\/[\w-]+$/.test(redirect.pathname)
    || redirect.hash || redirect.search) {
    throw new Error("Use Copy redirect URI in Gemini Developer Mode.");
  }
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  if (config.webOAuthClient) throw new Error("Already registered. See .hub-data/manual-credentials.txt.");
  const appId = redirect.pathname.split("/").at(-1);
  const redirects = googleHosts.flatMap(host => ["r", "a"].map(prefix => `https://${host}/${prefix}/${appId}`));
  const clientId = "gmh_google_" + crypto.randomBytes(12).toString("hex");
  const secret = crypto.randomBytes(32).toString("base64url");
  config.webOAuthClient = {
    client_id: clientId, client_name: "Google Gemini (manual)", redirect_uris: redirects,
    secretHash: crypto.createHash("sha256").update(secret).digest("hex"),
  };
  const credentialsPath = path.join(data, "manual-credentials.txt");
  fs.writeFileSync(credentialsPath, `Client ID\r\n${clientId}\r\n\r\nClient Secret\r\n${secret}\r\n`, { mode: 0o600, flag: "wx" });
  saveConfig(config);
  console.log("Copy your credentials from .hub-data/manual-credentials.txt into Gemini.");
}

function start() {
  if (!fs.existsSync(configFile)) throw new Error("Initialize your project first.");
  applyPatches();
  return spawnSync(process.execPath, [path.join(upstream, "server.mjs")], {
    cwd: repo, env: { ...process.env, GEMINI_HUB_DATA_DIR: data }, stdio: "inherit",
  }).status ?? 1;
}

try {
  const [command, value] = process.argv.slice(2);
  if (process.platform !== "win32") throw new Error("This quick-start guide targets Windows.");
  if (command === "init") init(value);
  else if (command === "google") registerGoogle(value);
  else if (command === "start") process.exitCode = start();
  else throw new Error("Commands: init, google, start");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
