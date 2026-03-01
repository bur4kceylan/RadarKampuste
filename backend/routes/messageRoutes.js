import express from "express";
import { requireAuth } from "../middleware/auth.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Event from "../models/Event.js";
import { getIo } from "../socket.js";

const router = express.Router();

const emitMessage = (payload) => {
  const io = getIo();
  if (io) io.emit("message:new", payload);
};

router.post("/start", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ success: false, message: "eventId zorunlu." });
    }
    const event = await Event.findById(eventId).select("createdBy");
    if (!event) return res.status(404).json({ success: false, message: "Etkinlik bulunamadı." });

    const participants = [String(req.userId), String(event.createdBy)].sort();
    let conv = await Conversation.findOne({
      event: eventId,
      participants,
    });
    if (!conv) {
      conv = await Conversation.create({
        event: eventId,
        participants,
      });
    }
    res.json({ success: true, data: conv });
  } catch {
    res.status(500).json({ success: false, message: "Konuşma başlatılamadı." });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.userId })
      .populate("event", "title")
      .sort({ createdAt: -1 });

    const items = await Promise.all(
      conversations.map(async (conv) => {
        const lastMessage = await Message.findOne({ conversation: conv._id })
          .sort({ createdAt: -1 })
          .populate("sender", "name avatar");
        return {
          _id: conv._id,
          event: conv.event,
          participants: conv.participants,
          lastMessage,
          createdAt: conv.createdAt,
        };
      })
    );

    items.sort((a, b) => {
      const aTime = a?.lastMessage?.createdAt
        ? new Date(a.lastMessage.createdAt).getTime()
        : new Date(a.createdAt).getTime();
      const bTime = b?.lastMessage?.createdAt
        ? new Date(b.lastMessage.createdAt).getTime()
        : new Date(b.createdAt).getTime();
      return bTime - aTime;
    });

    res.json({ success: true, data: items });
  } catch {
    res.status(500).json({ success: false, message: "Mesajlar getirilemedi." });
  }
});

router.get("/:conversationId", requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ success: false, message: "Konuşma bulunamadı." });
    if (!conv.participants.map(String).includes(String(req.userId))) {
      return res.status(403).json({ success: false, message: "Yetki yok." });
    }
    const messages = await Message.find({ conversation: conv._id })
      .sort({ createdAt: 1 })
      .populate("sender", "name avatar");
    res.json({ success: true, data: messages });
  } catch {
    res.status(500).json({ success: false, message: "Mesajlar getirilemedi." });
  }
});

router.post("/:conversationId", requireAuth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ success: false, message: "Mesaj boş olamaz." });
    }
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ success: false, message: "Konuşma bulunamadı." });
    if (!conv.participants.map(String).includes(String(req.userId))) {
      return res.status(403).json({ success: false, message: "Yetki yok." });
    }
    const message = await Message.create({
      conversation: conv._id,
      sender: req.userId,
      text: String(text).trim(),
    });
    const populated = await Message.findById(message._id).populate("sender", "name avatar");
    emitMessage({ conversationId: conv._id, message: populated });
    res.status(201).json({ success: true, data: populated });
  } catch {
    res.status(500).json({ success: false, message: "Mesaj gönderilemedi." });
  }
});

export default router;
