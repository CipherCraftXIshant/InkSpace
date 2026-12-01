import mongoose from 'mongoose';
import { config } from './env.js';

export async function connectDatabase(uri = config.mongodbUri, options = {}) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      ...options,
    });
    console.log(`MongoDB connected (${mongoose.connection.name}).`);
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
