const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    const servers = error.reason && error.reason.servers;
    if (servers) servers.forEach((s, host) => console.error('  -', host, '->', s.error ? s.error.message : s.type));
    process.exit(1);
  }
};

module.exports = connectDB;