import React from "react";
import { useNavigate } from "react-router-dom";
import { Feather, Images, Mic } from "lucide-react";
import Sheet, { SheetAction } from "../ui/Sheet";

export default function CreateSheet({ open, onClose }) {
  const navigate = useNavigate();
  const go = (to, state) => {
    onClose();
    navigate(to, { state });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Créer">
      <div className="pb-4">
        <SheetAction icon={Feather} label="Shout" description="Exprime ce que tu ressens, en texte" onClick={() => go("/createshout")} />
        <SheetAction icon={Mic} label="Shout vocal" description="Enregistre ta voix jusqu'à 60 s" onClick={() => go("/createshout", { voice: true })} />
        <SheetAction icon={Images} label="Photo ou vidéo" description="Partage un moment avec la communauté" onClick={() => go("/upload")} />
      </div>
    </Sheet>
  );
}
