// src/components/ui/Card.js
import React from "react";

// Carte principale
export const Card = ({ children, className }) => {
  return (
    <div
      className={`bg-white rounded-2xl shadow-lg p-4 sm:p-6 border border-gray-200 ${className}`}
    >
      {children}
    </div>
  );
};

// CardContent : affiche le contenu HTML de TipTap correctement
export const CardContent = ({ content, className }) => {
  return (
    <div
      className={`prose prose-sm sm:prose lg:prose-lg xl:prose-xl text-gray-800 break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
};
