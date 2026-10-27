# Vidéo de lancement Shout

Format vertical 1080×1920, 30 i/s, 46 s, pensé pour TikTok, Reels et Shorts (cible 13-25 ans).
Tout est généré par le code : la composition (`composition.html`) calcule chaque image,
la bande-son originale (`soundtrack.js`) est synthétisée, donc libre de droits.

## Rendu
```bash
cd marketing/launch-video
node render.js ./sortie        # → sortie/shout-launch.mp4 et shout-launch-sans-son.mp4
node preview.js ./sortie 1.6 15 23.5   # images clés pour vérifier une modification
```
Prérequis : Node, Playwright (Chromium) et ffmpeg ; polices Inter / Inter Display et Noto Color Emoji.

## Structure (120 BPM, coupes sur le temps)
| Temps | Scène | Message |
|---|---|---|
| 0–3 s | Accroche | « T'as un truc sur le cœur ? Et personne à qui le dire. » |
| 3–9 s | Problème | Ici tout le monde va très bien… Et toi ? Tu fais semblant. |
| 9–12,5 s | Révélation | Shout — Libère ta voix. |
| 12,5–19,5 s | Shout | Écrire ce qu'on ressent, choisir l'émotion, publier en anonyme |
| 19,5–25,5 s | Échos | Des réponses, pas des likes (texte et vocal) |
| 25,5–31,5 s | Me confier | Parler à quelqu'un, maintenant, en anonyme |
| 31,5–37,5 s | Cercles | Des gens qui vivent la même chose |
| 37,5–41 s | Valeurs | Pas de filtre. Pas de jugement. Pas besoin d'être parfait·e. |
| 41–46 s | Appel à l'action | Gratuit · Anonyme si tu veux · Lien en bio |

Pour modifier un texte, éditer `composition.html` ; les temps d'animation sont dans `render(t)`.
