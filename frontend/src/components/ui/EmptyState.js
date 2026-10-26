import React from "react";

export default function EmptyState({ icon: Icon, emoji, title, description, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center px-8 py-16 text-center ${className}`}>
      {(Icon || emoji) && (
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink/80 text-3xl">
          {Icon ? <Icon size={28} strokeWidth={1.75} /> : emoji}
        </div>
      )}
      <h3 className="font-display text-xl font-bold">{title}</h3>
      {description && <p className="mt-2 max-w-xs text-[15px] text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
