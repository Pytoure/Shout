import React from "react";

export function LogoMark({ size = 32, className = "" }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[30%] bg-spark font-display font-extrabold text-white shadow-md shadow-pink-500/20 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.56 }}
      aria-hidden="true"
    >
      S
    </span>
  );
}

export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[22px] font-extrabold tracking-tight ${className}`}>
      <LogoMark size={30} />
      Shout
    </span>
  );
}
