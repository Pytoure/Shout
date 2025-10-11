const mongoose = require("mongoose");

const PostSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },

    caption: { 
      type: String, 
      default: "" 
    },

    mediaUrl: { 
      type: String, 
      required: true 
    },

    mediaType: { 
      type: String, 
      enum: ["image", "video"], 
      required: true 
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Post", PostSchema);
