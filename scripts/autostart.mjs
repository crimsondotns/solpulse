#!/usr/bin/env node
// pnpm autostart on | off: macOS runs `pnpm all` at every login and again if it crashes.
// pnpm autostart: says whether it is on. The Mac has to be on, awake and logged in.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { projectRoot } from "./with-app-env.mjs";

const NAME = "local.solpulse.all";
const FILE = join(homedir(), "Library/LaunchAgents", `${NAME}.plist`);
const LOG = join(homedir(), "Library/Logs/solpulse.log");
const DOMAIN = `gui/${process.getuid?.()}`;
const ROOT = projectRoot();

const launchctl = (...args) => {
  try {
    return execFileSync("launchctl", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    return null;
  }
};
const xml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const strings = (list) => list.map((x) => `<string>${xml(x)}</string>`).join("");

// `vite` is found through PATH, as pnpm would have set it.
const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${NAME}</string>
<key>ProgramArguments</key><array>${strings([process.execPath, join(ROOT, "scripts/all.mjs")])}</array>
<key>WorkingDirectory</key><string>${xml(ROOT)}</string>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>${xml(join(ROOT, "node_modules/.bin"))}:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>30</integer>
<key>ProcessType</key><string>Interactive</string>
<key>StandardOutPath</key><string>${xml(LOG)}</string>
<key>StandardErrorPath</key><string>${xml(LOG)}</string>
</dict></plist>
`;

if (process.platform !== "darwin") {
  console.error("autostart works on macOS only");
  process.exit(1);
}
const [wish] = process.argv.slice(2);
if (wish === "on") {
  mkdirSync(join(homedir(), "Library/LaunchAgents"), { recursive: true });
  launchctl("bootout", `${DOMAIN}/${NAME}`);
  writeFileSync(FILE, plist);
  if (launchctl("bootstrap", DOMAIN, FILE) === null) {
    console.error("macOS did not accept it");
    process.exit(1);
  }
} else if (wish === "off") {
  launchctl("bootout", `${DOMAIN}/${NAME}`);
  rmSync(FILE, { force: true });
} else if (wish) {
  console.error("pnpm autostart [on | off]");
  process.exit(2);
}
const running = launchctl("print", `${DOMAIN}/${NAME}`)?.includes("state = running") ?? false;
console.log(
  `autostart ${existsSync(FILE) ? "on" : "off"}, ${running ? "running" : "not running"} · log: ${LOG}`,
);
