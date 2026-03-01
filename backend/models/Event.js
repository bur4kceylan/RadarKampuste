import mongoose from "mongoose";

const EventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String },
  category: { type: String },
  date: { type: Date },
  endDate: { type: Date },
  locationName: { type: String },
  latitude: { type: Number },
  longitude: { type: Number },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  university: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Event", EventSchema);
