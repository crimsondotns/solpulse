#!/usr/bin/env node
// pnpm all: the web app, the data recorder and the paper trader in one terminal. Ctrl+C stops them all.
// One that stops by itself is started again. One that already runs elsewhere is left alone, and
// taken over when it ends there. `pnpm autostart on` runs this at every login.
import { spawn } from "node:child_process";
import { connect } from "node:net";
import { projectRoot } from "./with-app-env.mjs";

const tsx = (file) => ["--import", "tsx", file];
const PARTS = [
  {
    name: "web",
    port: 8080,
    args: "scripts/with-app-env.mjs vite dev --host 0.0.0.0 --port 8080 --strictPort".split(" "),
  },
  { name: "flow", port: 8789, args: tsx("src/swap/flow-main.ts") },
  { name: "paper", port: 8790, args: tsx("src/swap/paper5m-main.ts") },
];
const FIRST_WAIT_MS = 5_000;
const LONGEST_WAIT_MS = 60_000;
const LOOK_AGAIN_MS = 15_000;

const say = (text) => console.log(`[all] ${text}`);
const running = new Map();
let stopping = false;

const taken = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1")
      .once("connect", () => resolve(!!socket.destroy()))
      .once("error", () => resolve(false));
  });

function start(part, wait = FIRST_WAIT_MS) {
  if (stopping) return;
  const began = Date.now();
  const child = spawn(process.execPath, part.args, {
    cwd: projectRoot(),
    stdio: [part.name === "web" ? "inherit" : "ignore", "inherit", "inherit"],
  });
  running.set(part.name, child);
  child.once("exit", (code, signal) => {
    running.delete(part.name);
    if (stopping) return;
    // One that ran for a while gets the short wait again.
    const next = Date.now() - began > LONGEST_WAIT_MS ? FIRST_WAIT_MS : wait;
    say(`${part.name} stopped (${signal ?? code}), starting it again in ${next / 1000} s`);
    setTimeout(again, next, part, Math.min(next * 2, LONGEST_WAIT_MS));
  });
}

/** Another copy may have taken the place of one that stopped. */
async function again(part, wait) {
  if (await taken(part.port)) return begin(part);
  start(part, wait);
}

function stop() {
  if (stopping) return;
  stopping = true;
  say("stopping");
  for (const child of running.values()) child.kill("SIGTERM");
  // Waits for the ones still closing, but not for ever.
  setTimeout(() => {
    for (const child of running.values()) child.kill("SIGKILL");
    process.exit(0);
  }, 5_000).unref();
}
// Started waits would keep this process alive after everything has stopped.
process.on("SIGINT", stop).on("SIGTERM", stop).on("SIGHUP", stop);
setInterval(() => stopping && running.size === 0 && process.exit(0), 200);

async function begin(part, waiting = false) {
  if (stopping) return;
  if (!(await taken(part.port))) return start(part);
  if (!waiting) say(`${part.name} is already running, left as it is`);
  setTimeout(begin, LOOK_AGAIN_MS, part, true);
}

for (const part of PARTS) void begin(part);
