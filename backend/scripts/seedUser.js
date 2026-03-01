import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

dotenv.config();

const run = async () => {
  const email = "van@uni.com";
  const password = "123456";
  const university = "Van Yüzüncü Yıl Üniversitesi";
  const name = "Van Örnek Kullanıcı";

  await mongoose.connect(process.env.MONGO_URI);

  const existing = await User.findOne({ email });
  if (existing) {
    existing.university = university;
    await existing.save();
    console.log("Updated existing user:", email);
  } else {
    const hashed = await bcrypt.hash(password, 10);
    await User.create({ name, email, password: hashed, university });
    console.log("Created user:", email);
  }

  await mongoose.disconnect();
  console.log("Login ->", email, "/", password);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
