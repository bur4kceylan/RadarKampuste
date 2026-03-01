import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import connectDB from "./config/db.js";
import eventRoutes from "./routes/eventRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import { setIo } from "./socket.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  "http://localhost:19006",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://localhost:8081",
];
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
  })
);
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "DELETE"],
  },
});
setIo(io);

app.get("/", (req, res) => {
  res.json({ message: "Kampüs Etkinlik Radarı API çalışıyor" });
});

app.use("/api/events", eventRoutes);
console.log("✅ /api/events routes yüklendi");
app.use("/api/auth", authRoutes);
console.log("✅ /api/auth routes yüklendi");
app.use("/api/messages", messageRoutes);
console.log("✅ /api/messages routes yüklendi");

await connectDB();

const port = process.env.PORT || 5000;
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
