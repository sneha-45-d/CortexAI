import redis from "../../shared/redis/redis.js";

const parseCookies = (req) => {
  const cookies = {};
  const cookieHeader = req.headers.cookie || "";

  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    if (!name) continue;
    cookies[name] = decodeURIComponent(valueParts.join("="));
  }

  return cookies;
};

const getSessionId = (req) => req.cookies?.session ?? parseCookies(req).session;

const getSessionUser = async (req) => {
  const sessionId = getSessionId(req);
  if (!sessionId) return null;

  const session = await redis.get(`session-${sessionId}`);
  if (!session) return null;

  const user = JSON.parse(session);
  const userId = user?.userID || user?.userId || user?.id;
  if (!userId || userId === "anonymous") return null;
  return {
    sessionId,
    user: { ...user, userID: String(userId), userId: String(userId) },
  };
};

export const optionalAuth = async (req, res, next) => {
  try {
    const session = await getSessionUser(req);
    req.user = session?.user || null;
    req.sessionId = session?.sessionId || null;
    return next();
  } catch (error) {
    console.error("Session lookup failed:", error.message || error);
    return res.status(503).json({ message: "Authentication service is temporarily unavailable." });
  }
};

export const protect = async (req, res, next) => {
  try {
    const session = await getSessionUser(req);
    if (!session?.user) {
      return res.status(401).json({ message: "Sign in to continue." });
    }
    req.user = session.user;
    req.sessionId = session.sessionId;
    return next();
  } catch (error) {
    console.error("Session lookup failed:", error.message || error);
    return res.status(503).json({ message: "Authentication service is temporarily unavailable." });
  }
};

export default protect;