import React, { useState } from "react";
import { avatarUrl } from "../../lib/media";

const PALETTE = ["#f43f5e", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899"];
const SIZES = { xs: "h-6 w-6 text-[10px]", sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl", "2xl": "h-24 w-24 sm:h-36 sm:w-36 text-4xl" };

const PIXELS = { xs: 24, sm: 32, md: 40, lg: 56, xl: 80, "2xl": 144 };

const colorFor = (name = "") => PALETTE[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % PALETTE.length];
const isUsable = (src) => src && !src.includes("default-avatar");

export default function Avatar({ user, src, name, size = "md", ring = false, className = "" }) {
  const [failed, setFailed] = useState(false);
  const url = src ?? user?.avatar;
  const label = name ?? user?.username ?? "";
  const ringClass = ring ? "ring-2 ring-bg outline outline-2 outline-offset-2 outline-accent" : "";

  if (isUsable(url) && !failed) {
    return (
      <img
        src={avatarUrl(url, PIXELS[size])}
        alt={label}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${SIZES[size]} shrink-0 rounded-full bg-surface-2 object-cover ${ringClass} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={label}
      className={`${SIZES[size]} flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ${ringClass} ${className}`}
      style={{ backgroundColor: label ? colorFor(label) : "#8b98a5" }}
    >
      {(label.trim()[0] || "?").toUpperCase()}
    </div>
  );
}
