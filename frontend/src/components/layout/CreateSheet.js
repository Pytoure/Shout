import React from "react";
import { useNavigate } from "react-router-dom";
import { Feather, Images, Mic, SmilePlus, UsersRound } from "lucide-react";
import { t } from "../../i18n";
import Sheet, { SheetAction } from "../ui/Sheet";

export default function CreateSheet({ open, onClose }) {
  const navigate = useNavigate();
  const go = (to, state) => {
    onClose();
    navigate(to, { state });
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("Créer")}>
      <div className="pb-4">
        <SheetAction icon={Feather} label={t("Shout")} description={t("Exprime ce que tu ressens, en texte")} onClick={() => go("/createshout")} />
        <SheetAction icon={Mic} label={t("Shout vocal")} description={t("Enregistre ta voix jusqu'à 60 s")} onClick={() => go("/createshout", { voice: true })} />
        <SheetAction icon={Images} label={t("Photo ou vidéo")} description={t("Partage un moment avec la communauté")} onClick={() => go("/upload")} />
        <SheetAction icon={UsersRound} label={t("Cercle")} description={t("Ouvre un salon pour parler à plusieurs, en direct")} onClick={() => go("/cercles", { create: true })} />
        <SheetAction icon={SmilePlus} label={t("Check-in du jour")} description={t("Note ton humeur, en privé")} onClick={() => go("/checkin")} />
      </div>
    </Sheet>
  );
}
