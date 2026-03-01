import mongoose from "mongoose";

const ParticipationSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  name: { type: String, trim: true },
  email: { type: String, lowercase: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

ParticipationSchema.index({ event: 1, user: 1 }, { unique: true, sparse: true });
ParticipationSchema.index({ event: 1, email: 1 }, { unique: true, sparse: true });

export default mongoose.model("Participation", ParticipationSchema);
