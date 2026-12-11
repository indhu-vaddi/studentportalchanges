import mongoose from "mongoose";

let connectionPromise;

export default async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing. Add it to the project .env.local file.");
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  const connection = await connectionPromise;
  console.info(`MongoDB Connected: ${connection.connection.host}`);
  return connection.connection;
}
