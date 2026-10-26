import React from "react";
import { LogoMark } from "./ui/Logo";

export default function Splash() {
  return (
    <div className="flex h-screen-d items-center justify-center bg-bg">
      <LogoMark size={64} className="animate-pulse" />
    </div>
  );
}
