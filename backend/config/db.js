




const mongoose = require('mongoose');
module.exports = async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and paste your MongoDB Atlas connection string.');
  mongoose.set('strictQuery', true);
  // MONGODB_DB (optional) picks the database by name, e.g. "test"; otherwise the name inside the URI is used.
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...(process.env.MONGODB_DB ? { dbName: process.env.MONGODB_DB } : {}) });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
};
