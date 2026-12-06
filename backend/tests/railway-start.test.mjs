import assert from "node:assert/strict";
import test from "node:test";
import { getServiceDefinitions } from "../railway-start.js";

test("single-service deployment maps internal services to local ports", () => {
  const services = getServiceDefinitions({ PORT: "9000" });
  const byName = Object.fromEntries(services.map((service) => [service.name, service]));

  assert.equal(byName.auth.port, "8001");
  assert.equal(byName.chat.port, "8002");
  assert.equal(byName.agent.port, "8003");
  assert.equal(byName.gateway.port, "9000");
  assert.equal(byName.agent.environment.CHAT_SERVICE_URL, "http://127.0.0.1:8002");
  assert.deepEqual(byName.gateway.environment, {
    AUTH_SERVICE: "http://127.0.0.1:8001",
    CHAT_SERVICE: "http://127.0.0.1:8002",
    AGENT_SERVICE: "http://127.0.0.1:8003",
  });
});
