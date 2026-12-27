# Éclat 2027

**Une nuit pour briller.** Éclat 2027 est une expérience web immersive pour célébrer le passage à la nouvelle année : un panorama nocturne, un spectacle pyrotechnique interactif et plusieurs façons de participer à la fête.

## L'expérience

- Écran d'accueil cinématique avec un compte à rebours vivant jusqu'au 1er janvier 2027.
- Spectacle automatique et lancement de fusées au clic ou au toucher.
- Trois univers de couleurs : Or impérial, Aurora et Cosmos.
- Réglage de l'intensité, mode automatique ou manuel et grande finale synchronisée.
- Ambiance sonore activable, avec musique et effets pyrotechniques.
- Formulaire de vœux : le message apparaît dans le ciel accompagné d'un feu d'artifice.
- Partage natif sur mobile, copie de l'invitation lorsque le partage natif n'est pas disponible, et mode plein écran.
- Interface responsive pour ordinateur, tablette et téléphone.

## Lancer en local

Le projet ne nécessite ni dépendance JavaScript, ni outil de compilation, ni serveur backend. Depuis le dossier du projet :

```bash
python3 -m http.server 4174 --bind 0.0.0.0
```

Ouvrir ensuite <http://localhost:4174/>.

## Structure

- `index.html` : interface, styles, interactions et moteur Canvas 2D.
- `assets/images/` : panorama nocturne.
- `assets/audio/` : musique d'ambiance et effets sonores.
- `AUDIO-CREDITS.md` : crédits des ressources audio.

Les animations sont plafonnées pour rester adaptées aux machines modestes et respectent la préférence système de réduction des mouvements.
