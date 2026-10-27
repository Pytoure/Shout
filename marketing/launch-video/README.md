# Film de lancement Shout

Vertical 1080×1920, 30 i/s, 43,2 s : TikTok, Reels, Shorts (cible 13-25 ans, français).
Tout est généré par le code : la composition (`composition.html`) calcule chaque image,
la bande-son originale (`soundtrack.js`) est synthétisée. Elle est donc libre de droits.

## Rendu
```bash
cd marketing/launch-video
node render.js ./sortie            # rendu final avec flou de mouvement (≈ 10 min)
node render.js ./sortie --fast     # rendu rapide sans flou, pour vérifier
node preview.js ./sortie 1.6 15 33 # quelques images clés
```
Prérequis : Node, Playwright (Chromium), ffmpeg, polices Inter / Inter Display et Noto Color Emoji.

Sorties :
- `shout-launch.mp4` : mixage complet, normalisé à -14 LUFS (standard des réseaux sociaux) ;
- `shout-launch-pret-pour-voix-off.mp4` : musique abaissée sur chaque réplique, à -20 LUFS ;
- `shout-launch-sans-son.mp4` : pour poser un son tendance dans l'app ;
- `music.wav`, `sfx.wav` : pistes séparées pour un mixage sur mesure.

## Écriture
Structure en trois actes, calée à 100 BPM (une mesure = 2,4 s) :

| Temps | Acte | Image |
|---|---|---|
| 0–9,6 s | **Le vide** | Écran verrouillé à 02:07, notifications « parfaites », fil qui défile de plus en plus vite puis freine net. « Et toi ? » puis « Et personne à qui le dire. » |
| 9,6–12 s | **La bascule** | Éclat de lumière, le logo naît en ressort, « Shout. Libère ta voix. » On plonge à travers. |
| 12–31,2 s | **La preuve** | Un seul téléphone en 3D ; ses écrans glissent d'une fonctionnalité à l'autre : écrire en anonyme, recevoir des échos, être mis en relation, rejoindre un cercle. |
| 31,2–36 s | **Le manifeste** | Mur d'émotions vivant : « Pas de filtre. Pas de jugement. Juste toi. » |
| 36–43,2 s | **L'appel** | Le mur s'effondre dans le logo, bouton « Rejoindre Shout », « Lien en bio ». |

Script de voix off, timecodes et consignes : [VOIX-OFF.md](VOIX-OFF.md) (les répliques sont aussi dans `voiceover.json`,
utilisé par la bande-son pour abaisser la musique au bon moment).
