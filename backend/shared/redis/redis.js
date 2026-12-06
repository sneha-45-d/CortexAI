import dotenv from "dotenv";
import Redis from "ioredis";

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
let hasLoggedRedisError = false;

const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  connectTimeout: 2000,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
});

redis.on("ready", () => {
  hasLoggedRedisError = false;
  console.log("Redis is ready");
});

redis.on("error", (error) => {
  if (!hasLoggedRedisError) {
    console.error("Redis connection error:", error.message);
    hasLoggedRedisError = true;
  }
});

export const redisHealthCheck = async () => {
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
};

export const waitForRedisReady = (timeoutMs = 5000) => {
  if (redis.status === "ready") {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout);
      redis.off("ready", onReady);
      redis.off("end", onEnd);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onEnd = () => {
      cleanup();
      reject(new Error("Redis connection ended before becoming ready."));
    };
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Redis did not become ready within ${timeoutMs}ms.`));
    }, timeoutMs);

    redis.once("ready", onReady);
    redis.once("end", onEnd);
  });
};

export default redis;