import express from "express";
import Event from "../models/Event.js";
import Participation from "../models/Participation.js";
import { optionalAuth } from "../middleware/auth.js";
import { getIo } from "../socket.js";
import User from "../models/User.js";

const router = express.Router();

const emit = (event, payload) => {
  const io = getIo();
  if (io) io.emit(event, payload);
};

router.get("/", optionalAuth, async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: "Giriş gerekli." });
    }
    const user = await User.findById(req.userId).select("university");
    if (!user) {
      return res.status(401).json({ success: false, message: "Kullanıcı bulunamadı." });
    }
    const events = await Event.find({ university: user.university }).sort({ createdAt: -1 });
    res.json({ success: true, data: events });
  } catch {
    res.status(500).json({ success: false, message: "Etkinlikler getirilemedi." });
  }
});

router.post("/", optionalAuth, async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: "Giriş gerekli." });
    }
    const { title, description, category, date, endDate, latitude, longitude, locationName, location } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: "title zorunludur.",
        errors: { title: "required" },
      });
    }

    let lat;
    let lng;

    if (latitude !== undefined && latitude !== null && String(latitude).trim() !== "") {
      lat = Number(latitude);
      if (Number.isNaN(lat)) {
        return res.status(400).json({
          success: false,
          message: "latitude sayısal olmalı.",
          errors: { latitude: "number" },
        });
      }
    }

    if (longitude !== undefined && longitude !== null && String(longitude).trim() !== "") {
      lng = Number(longitude);
      if (Number.isNaN(lng)) {
        return res.status(400).json({
          success: false,
          message: "longitude sayısal olmalı.",
          errors: { longitude: "number" },
        });
      }
    }

    const user = await User.findById(req.userId).select("university");
    if (!user) {
      return res.status(401).json({ success: false, message: "Kullanıcı bulunamadı." });
    }

    const event = new Event({
      title: String(title).trim(),
      description,
      category,
      date,
      endDate,
      locationName: locationName || location,
      latitude: lat,
      longitude: lng,
      createdBy: req.userId,
      university: user.university,
    });

    const savedEvent = await event.save();
    emit("event:created", savedEvent);
    res.status(201).json({ success: true, data: savedEvent });
  } catch {
    res.status(500).json({ success: false, message: "Etkinlik kaydedilemedi." });
  }
});

router.get("/:id/participants", optionalAuth, async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: "Giriş gerekli." });
    }

    const event = await Event.findById(req.params.id).select("createdBy");
    if (!event) {
      return res.status(404).json({ success: false, message: "Etkinlik bulunamadı." });
    }

    if (String(event.createdBy) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "Bu listeyi görme yetkin yok." });
    }

    const participants = await Participation.find({ event: req.params.id })
      .select("name email user createdAt")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: participants });
  } catch {
    res.status(500).json({ success: false, message: "Katılımcılar getirilemedi." });
  }
});

router.get("/:id/participants/count", async (req, res) => {
  try {
    const count = await Participation.countDocuments({ event: req.params.id });
    res.json({ success: true, data: { count } });
  } catch {
    res.status(500).json({ success: false, message: "Katılımcı sayısı getirilemedi." });
  }
});

router.post("/:id/join", optionalAuth, async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!req.userId && !email) {
      return res.status(400).json({
        success: false,
        message: "Katılım için email zorunlu (giriş yapılmadıysa).",
      });
    }

    const query = { event: req.params.id };
    if (req.userId) query.user = req.userId;
    if (email) query.email = String(email).toLowerCase().trim();

    const existing = await Participation.findOne(query);
    if (existing) {
      return res.json({ success: true, data: existing, message: "Zaten katılıyorsun." });
    }

    const participation = await Participation.create({
      event: req.params.id,
      user: req.userId,
      name: name?.trim(),
      email: email ? String(email).toLowerCase().trim() : undefined,
    });

    emit("event:joined", { eventId: req.params.id });
    res.status(201).json({ success: true, data: participation });
  } catch {
    res.status(400).json({ success: false, message: "Katılım başarısız." });
  }
});

router.delete("/:id/join", optionalAuth, async (req, res) => {
  try {
    const { email } = req.body;
    const query = { event: req.params.id };
    if (req.userId) {
      query.user = req.userId;
    } else if (email) {
      query.email = String(email).toLowerCase().trim();
    } else {
      return res.status(400).json({ success: false, message: "Kaldırmak için email gerekli." });
    }

    const result = await Participation.findOneAndDelete(query);
    if (!result) {
      return res.status(404).json({ success: false, message: "Katılım bulunamadı." });
    }

    emit("event:left", { eventId: req.params.id });
    res.json({ success: true, data: result });
  } catch {
    res.status(500).json({ success: false, message: "Katılım silinemedi." });
  }
});

export default router;
