import mongoose from "mongoose";

export async function connectDB() {
    const uri = process.env.MONGODB_URL;
    if (!uri) throw new Error("MONGODB_URL missing in .env");

    await mongoose.connect(uri);
    console.log("✅ MongoDB connected");
}