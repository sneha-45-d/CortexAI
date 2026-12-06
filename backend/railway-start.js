import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const backendRoot = dirname(fileURLToPath(import.meta.url));
const envFile = resolve(backendRoot, ".env");

if (existsSync(envFile)) {
  dotenv.config({ path: envFile });
}

export function getServiceDefinitions(env = process.env) {
  const authPort = env.AUTH_PORT || "8001";
  const chatPort = env.CHAT_PORT || "8002";
  const agentPort = env.AGENT_PORT || "8003";

  return [
    {
      name: "auth",
      entry: "services/auth/index.js",
      cwd: "services/auth",
      port: authPort,
    },
    {
      name: "chat",
      entry: "services/chat/index.js",
      cwd: "services/chat",
      port: chatPort,
    },
    {
      name: "agent",
      entry: "services/agent/index.js",
      cwd: "services/agent",
      port: agentPort,
      environment: {
        CHAT_SERVICE_URL: `http://127.0.0.1:${chatPort}`,
      },
    },
    {
      name: "gateway",
      entry: "gateway/index.js",
      cwd: "gateway",
      port: env.PORT || "8000",
      environment: {
        AUTH_SERVICE: `http://127.0.0.1:${authPort}`,
        CHAT_SERVICE: `http://127.0.0.1:${chatPort}`,
        AGENT_SERVICE: `http://127.0.0.1:${agentPort}`,
      },
    },
  ];
}

function startServices() {
  const children = [];
  let stopping = false;
  let shutdownCode = 0;
  let forceKillTimer;

  const finishShutdownIfReady = () => {
    if (
      stopping &&
      children.every(
        ({ child }) => child.exitCode !== null || child.signalCode !== null
      )
    ) {
      clearTimeout(forceKillTimer);
      process.exitCode = shutdownCode;
    }
  };

  const stopServices = (code) => {
    if (stopping) {
      if (code !== 0) shutdownCode = code;
      return;
    }

    stopping = true;
    shutdownCode = code;
    for (const { child } of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
      }
    }

    forceKillTimer = setTimeout(() => {
      for (const { child } of children) {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill("SIGKILL");
        }
      }
    }, 10000);
    forceKillTimer.unref();
    finishShutdownIfReady();
  };

  process.on("SIGINT", () => stopServices(0));
  process.on("SIGTERM", () => stopServices(0));

  for (const service of getServiceDefinitions()) {
    const child = spawn(
      process.execPath,
      [resolve(backendRoot, service.entry)],
      {
        cwd: resolve(backendRoot, service.cwd),
        env: {
          ...process.env,
          NODE_ENV: process.env.NODE_ENV || "production",
          PORT: service.port,
          ...service.environment,
        },
        stdio: "inherit",
      }
    );

    children.push({ name: service.name, child });
    console.log(`Starting ${service.name} service`);

    child.on("error", (error) => {
      console.error(`Failed to start ${service.name}: ${error.message}`);
      stopServices(1);
    });

    child.on("close", (code, signal) => {
      if (!stopping) {
        console.error(
          `${service.name} exited unexpectedly (code ${code}, signal ${signal})`
        );
        stopServices(code === 0 ? 1 : code ?? 1);
      }
      finishShutdownIfReady();
    });
  }
}

const isDirectExecution =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  startServices();
}
