import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

const signToken = (userId) => {
  const secret = process.env.JWT_SECRET || "dev_secret_change_me";
  return jwt.sign({ id: userId }, secret, { expiresIn: "7d" });
};

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, university } = req.body;

    if (!name || !email || !password || !university) {
      return res.status(400).json({
        success: false,
        message: "name, email, password ve university zorunludur.",
        errors: { name: !name, email: !email, password: !password, university: !university },
      });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: "Bu e-posta zaten kayıtlı." });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password: hashed,
      university: String(university).trim(),
    });

    const token = signToken(user._id);
    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, university: user.university },
      },
    });
  } catch {
    res.status(500).json({ success: false, message: "Kayıt başarısız." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "email ve password zorunludur.",
        errors: { email: !email, password: !password },
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ success: false, message: "E-posta veya şifre hatalı." });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ success: false, message: "E-posta veya şifre hatalı." });
    }

    const token = signToken(user._id);
    res.json({
      success: true,
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, university: user.university },
      },
    });
  } catch {
    res.status(500).json({ success: false, message: "Giriş başarısız." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "Kullanıcı bulunamadı." });
    res.json({ success: true, data: user });
  } catch {
    res.status(500).json({ success: false, message: "Profil getirilemedi." });
  }
});

router.put("/me", requireAuth, async (req, res) => {
  try {
    const { name, phone, bio, avatar } = req.body;
    const update = {};
    if (name !== undefined) update.name = String(name).trim();
    if (phone !== undefined) update.phone = String(phone).trim();
    if (bio !== undefined) update.bio = String(bio);
    if (avatar !== undefined) update.avatar = String(avatar);

    const user = await User.findByIdAndUpdate(req.userId, update, { new: true }).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "Kullanıcı bulunamadı." });
    res.json({ success: true, data: user });
  } catch {
    res.status(500).json({ success: false, message: "Profil güncellenemedi." });
  }
});

export default router;
