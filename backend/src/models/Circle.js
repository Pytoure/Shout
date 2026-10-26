const mongoose = require("mongoose");
const { EMOTIONS } = require("./Shout");

// Cercle : salon de discussion en temps réel autour d'un vécu commun.
const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["host", "member"], default: "member" },
    // Numéro de membre affiché dans les cercles anonymes (« Membre 7 »).
    alias: { type: Number, required: true },
    joinedAt: { type: Date, default: Date.now },
    mutedUntil: { type: Date, default: null },
  },
  { _id: false }
);

const circleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 200, default: "" },
    emotion: { type: String, enum: EMOTIONS, default: "autre" },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Les membres apparaissent sous un numéro plutôt que sous leur pseudo.
    anonymous: { type: Boolean, default: false },
    // Protection des mineurs : les cercles d'adultes et de mineurs ne se mélangent pas.
    audience: { type: String, enum: ["adult", "minor"], default: "adult" },
    members: { type: [memberSchema], default: [] },
    banned: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    aliasSeq: { type: Number, default: 0 },
    maxMembers: { type: Number, default: 50 },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    lastActivityAt: { type: Date, default: Date.now },
    messagesCount: { type: Number, default: 0 },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

circleSchema.index({ status: 1, audience: 1, lastActivityAt: -1 });
circleSchema.index({ "members.user": 1, status: 1 });

module.exports = mongoose.model("Circle", circleSchema);
