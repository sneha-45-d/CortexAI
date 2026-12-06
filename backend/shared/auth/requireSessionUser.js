import redis from "../redis/redis.js";

export const requireSessionUser = async (req, res, next) => {
  const userId = String(req.headers["x-user-id"] || "").trim();
  const sessionId = String(req.headers["x-session-id"] || "").trim();
  if (!userId || !sessionId || userId === "anonymous") {
    return res.status(401).json({ message: "Authenticated session is required." });
  }

  try {
    const rawSession = await redis.get(`session-${sessionId}`);
    if (!rawSession) {
      return res.status(401).json({ message: "Session is invalid or expired." });
    }

    const session = JSON.parse(rawSession);
    const sessionUserId = String(session?.userID || session?.userId || session?.id || "");
    if (!sessionUserId || sessionUserId !== userId) {
      return res.status(401).json({ message: "Session does not match the requested user." });
    }

    req.user = { ...session, userId, userID: userId };
    return next();
  } catch (error) {
    console.error("Internal session validation failed:", error.message || error);
    return res.status(503).json({ message: "Session validation is temporarily unavailable." });
  }
};
