import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
  createdAt: { type: Date, default: Date.now },
});

ConversationSchema.index({ event: 1, participants: 1 }, { unique: true });

export default mongoose.model("Conversation", ConversationSchema);
