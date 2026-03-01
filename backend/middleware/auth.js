import jwt from "jsonwebtoken";

const optionalAuth = (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next();

  try {
    const secret = process.env.JWT_SECRET || "dev_secret_change_me";
    const payload = jwt.verify(token, secret);
    req.userId = payload?.id;
  } catch {
    // ignore invalid token for optional auth
  }
  next();
};

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: "Giriş gerekli." });

  try {
    const secret = process.env.JWT_SECRET || "dev_secret_change_me";
    const payload = jwt.verify(token, secret);
    req.userId = payload?.id;
    if (!req.userId) throw new Error("invalid token");
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Geçersiz token." });
  }
};

export { optionalAuth, requireAuth };
