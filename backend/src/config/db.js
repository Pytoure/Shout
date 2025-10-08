const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    console.log("✅ MongoDB connecté avec succès !");
  } catch (error) {
    console.error("❌ Échec de connexion MongoDB :", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
