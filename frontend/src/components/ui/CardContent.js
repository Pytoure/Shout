import React from "react";
import { Card, CardContent } from "./ui/Card";

const shoutExample = {
  content: "<p><strong>Yoooooo</strong> c'est un test <em>TipTap</em> !</p>",
  emotion: "joie",
  category: "humour",
};

const Feed = () => {
  return (
    <div className="flex flex-col gap-4 p-2 sm:p-4">
      <Card>
        <CardContent content={shoutExample.content} />
        <div className="mt-2 text-sm text-gray-500 flex justify-between">
          <span>Émotion: {shoutExample.emotion}</span>
          <span>Catégorie: {shoutExample.category}</span>
        </div>
      </Card>
    </div>
  );
};

export default Feed;
