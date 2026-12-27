# MétéoGIS

Un logiciel météo dans le navigateur. La carte empile des couches (vent, nuages, pluie, humidité, température) en 2D, en relief ou sur un globe, heure par heure sur trois jours. Un clic sur la carte ouvre l'analyse complète du lieu.

Le code est libre, sous [licence MIT](LICENSE). Les bibliothèques, les cartes et les données sont ouvertes elles aussi : la liste complète est [plus bas](#licences). Aucune clé ni variable d'environnement n'est nécessaire.

![Carte 2D de la France : température en couleurs, vent animé, nuages bas, barre du temps sur trois jours](docs/images/carte.jpg)

## Démarrer

Il faut Node.js 22 ou plus récent.

```bash
npm install
npm run dev       # http://localhost:3000
```

Avant de livrer :

```bash
npm run lint
npm run typecheck
npm run build
npm start         # sert le résultat de build
```

Le site est hébergé sur Vercel, qui reconnaît Next.js et npm sans aucun réglage : pas de `vercel.json`, pas de variable à créer. Tout hébergement qui fait tourner Node.js convient aussi.

## Exemples

### Connaître la météo d'un lieu

Tapez `Lyon` dans la recherche, ou cliquez sur la carte. Le panneau de droite donne les conditions à l'heure choisie, puis le détail en quatre onglets. La liste des couches, à gauche, passe elle aussi aux valeurs de ce lieu.

![Analyse de Lyon : 8,6 degrés, ressenti, vent, humidité, qualité de l'air et courbe de température sur trois jours](docs/images/analyse.jpg)

L'onglet Altitude montre le vent, la température et les nuages du sol jusqu'à 9 km environ. L'onglet Modèles compare quatre prévisions du même lieu : quand elles s'écartent, la prévision est moins sûre.

![Coupe verticale au-dessus de Lyon : flèches de vent et couleurs de température sur six niveaux](docs/images/altitude.jpg)

### Voir les nuages en volume

Passez en vue Relief, choisissez le fond Photo, puis décochez Température et Vent animé. Les nuages flottent au-dessus des montagnes, éclairés par le soleil de l'heure choisie. Le bouton de lecture fait défiler les heures, le bouton droit de la souris tourne et incline la vue.

![Nuages bas en volume autour des Alpes, sur photo aérienne en relief](docs/images/relief.jpg)

La vue Globe montre la même prévision de plus haut. Les nuages y ont un dessin plus doux, sur trois étages, et le soleil et la lune sont à leur place réelle.

![Globe : nuages sur la France et les Alpes, photo aérienne, panneau du soleil et de la lune](docs/images/globe.jpg)

### Tracer un profil topographique

Sur le globe, activez Profil topographique, cliquez pour poser les points du tracé et double-cliquez pour finir. Le résultat s'exporte en CSV ou en PNG.

![Profil de 302 km de la Bresse aux Alpes suisses, par le Jura et le Léman : altitude de 215 à 3091 m, montée, descente et pentes](docs/images/profil.jpg)

### Interroger l'API

```bash
curl "http://localhost:3000/api/forecast/point?lat=45.7491&lng=4.8479"
```

La réponse contient 72 heures. Chaque liste de `hourly` suit l'ordre de `times` (extrait, un seul pas de temps montré) :

```json
{
  "latitude": 45.755363,
  "longitude": 4.852546,
  "elevation": 176,
  "timeZone": "Europe/Paris",
  "times": ["2026-12-27T14:00"],
  "hourly": {
    "temperature_2m": [8.5],
    "apparent_temperature": [6.3],
    "wind_speed_10m": [5.4]
  }
}
```

Une erreur garde toujours la même forme :

```json
{ "error": { "kind": "quota", "message": "Limite de requêtes par jour atteinte. Réessayez demain." } }
```

### Sur téléphone

<img src="docs/images/mobile.jpg" alt="Carte et barre du temps sur un écran de téléphone" width="260">

## Organisation du code

```
app/          routes Next.js : la page et les points d'entrée de l'API
backend/      code serveur : appels aux sources, cache, mise en forme
frontend/     interface
shared/       types et règles communs aux deux côtés
public/       icône, contour de la France, image de la lune, vignettes des fonds
scripts/      copie des fichiers de Cesium et de MapLibre
docs/         images de ce README
```

Le navigateur ne contacte jamais Open-Meteo directement. Le trajet d'une donnée est toujours le même :

```
composant -> frontend/api -> app/api -> backend -> Open-Meteo
```

Seules les tuiles de carte et de relief sont chargées sans passer par le serveur.

ESLint fait respecter la séparation : `frontend` ne peut pas importer `backend`, `backend` ne peut pas importer `frontend`, et `shared` n'importe ni l'un ni l'autre.

### backend/

| Dossier | Rôle |
| --- | --- |
| `http/` | `fetch-json.ts` (délai maximal, une reprise, erreurs typées), `query.ts` (contrôle des paramètres), `json-route.ts` (réponse et codes HTTP) |
| `cache/` | cache en mémoire. Si la source tombe, une prévision de moins de 6 heures est servie à la place de l'erreur |
| `weather/` | un service par sujet : grille, point, modèles, environnement |
| `places/` | recherche d'un lieu, nom du lieu sous un point |

### frontend/

| Dossier | Rôle |
| --- | --- |
| `workspace/` | la fenêtre et l'état partagé : point choisi, heure, couches, vue, fuseau horaire |
| `features/` | un dossier par zone de l'écran : `map`, `immersive`, `layers`, `inspector`, `timeline`, `toolbar`, `search`, `help` |
| `domain/` | calculs sans interface : palettes, soleil et lune, statistiques des modèles, profil topographique, heures |
| `ui/` | contrôles réutilisables : bouton, curseur, sélecteur, graphique horaire |
| `api/` | seul endroit qui parle au serveur |

Les couleurs, tailles de texte et ombres sont définies en tête de `app/globals.css`.

### API

| Route | Contenu |
| --- | --- |
| `/api/forecast/grid` | prévisions sur la zone affichée |
| `/api/forecast/point` | prévisions d'un point, au sol et sur 6 niveaux d'altitude |
| `/api/forecast/models` | AROME HD, AROME, ICON-D2 et ECMWF IFS |
| `/api/air-quality` | polluants, UV, pollens |
| `/api/flood` | débit des rivières sur 7 jours |
| `/api/places/search` | recherche par nom |
| `/api/places/reverse` | commune sous un point |

Les prévisions restent une heure en cache, les noms de lieux 24 heures.

### La grille météo

Open-Meteo compte un appel par point demandé. Tous les points de la carte sont donc pris sur un réseau fixe (`shared/grid.ts`), et le serveur les garde un par un. Déplacer la carte ne demande que les points nouveaux. Changer de fuseau horaire ou revenir en arrière ne demande rien.

Le réseau a 9 niveaux de finesse, chacun deux fois plus serré que le précédent. Les points d'un niveau appartiennent aussi à tous les niveaux plus fins. Le niveau choisi est le plus fin qui tient en 220 points.

### Ajouter une couche

1. Ajouter la variable dans `GRID_VARIABLES` (`shared/forecast.ts`).
2. Décrire la couche dans `LAYERS` (`frontend/domain/layers.ts`) : nom, dessin, palette, unité. Lui donner une place dans `STACK_ORDER`.

Chaque type de couche a son propre dessin (`drawing`), pour rester lisible quand plusieurs sont empilées. Seule la température remplit la carte de couleurs. L'humidité se lit en points, la pluie en traits inclinés, le vent en lignes ou en flèches foncées, les nuages en volumes blancs. Une nouvelle couche en aplat (`fill`) se mélangerait à la température : préférer un symbole.

La liste, la légende et l'aide lisent cette description.

### Règle d'interface

Une action a un seul bouton, placé à côté de ce qu'elle change : les couches et le fond dans le panneau de gauche, l'heure dans la barre du temps, le cadrage sur la carte, l'analyse dans le panneau de droite. La barre du haut ne garde que la vue, la recherche, l'export et l'aide.

## Ce que fait l'application

**Carte.** Vues 2D, relief et globe. Fonds Plan IGN, OpenStreetMap ou photo aérienne. Relief de 0,5 à 5 fois la hauteur réelle, ombré selon le soleil. Export en PNG.

**Couches.** Vent animé, vent à 10 m, nuages hauts, moyens et bas, pluie, humidité, température. Chacune a son opacité et sa place dans la pile (glisser la poignée, ou flèches du clavier). Une couche cache celles qui sont plus bas dans la liste. La liste affiche les valeurs du lieu choisi, ou la moyenne de la zone tant qu'aucun lieu n'est choisi. Points, traits et flèches grandissent avec la valeur. Les nuages laissent d'autant moins de trous que la couverture est forte.

**Temps.** 72 heures, lecture animée, périodes de jour, lever et coucher du soleil.

**Analyse d'un point.**

- Heures : température et ressenti, vent et rafales, pluie, nuages.
- Altitude : coupe verticale de 1000 à 300 hPa.
- Modèles : quatre modèles comparés, avec moyenne, minimum, maximum, écart et écart-type.
- Environnement : qualité de l'air, UV, pollens, cumuls de pluie, débit des rivières.

**Globe.** Nuages en volume, soleil et lune à leur place réelle, clair de lune, atmosphère et lumière réglables, rotation automatique. Le profil topographique donne les altitudes le long d'un tracé (un clic par sommet, double-clic pour finir) et s'exporte en CSV ou en PNG.

## Limites connues

- **Quota Open-Meteo.** L'accès gratuit est limité à 600 appels par minute, 5 000 par heure et 10 000 par jour, pour tout le serveur. Une vue entièrement nouvelle en demande au plus 220, un déplacement quelques dizaines. Le cache est propre à chaque instance du serveur et se vide au redémarrage. Sur Vercel, l'adresse de sortie peut être partagée avec d'autres projets, et la limite tomber plus tôt.
- **Usage non commercial.** C'est la condition de l'accès gratuit au serveur d'Open-Meteo. Les données et le logiciel restent libres : pour un usage commercial, prenez leur offre payante ou installez leur serveur chez vous, puis changez les adresses dans `backend/weather/open-meteo.ts`.
- **Vigilance.** Météo-France demande une clé d'accès. L'onglet Environnement renvoie vers la carte officielle.
- **Précision.** Les couleurs sont interpolées entre les points de la grille. L'image est plus lisse que le modèle, pas plus précise.
- **Modèles.** AROME et ICON-D2 ne couvrent que l'Europe de l'Ouest et du centre. Ailleurs, seul ECMWF répond et aucune moyenne n'est calculée.
- **Plan IGN.** Il n'est détaillé qu'en France. À l'étranger, il devient flou ou blanc au-delà du zoom 7 : prendre OpenStreetMap ou la photo aérienne.
- **Nuages.** La quantité vient de la prévision, la forme est calculée. Vus de loin, ils sont relevés et épaissis : à l'échelle, ils feraient moins d'un pixel.
- **Globe.** Il ne dessine que les nuages, à des altitudes schématiques (1,4, 4,8 et 9 km). Pendant la rotation automatique, la nouvelle zone n'est chargée qu'à l'arrêt. WebGL 2 est nécessaire.
- **Crues et pollens.** Les niveaux de couleur sont indicatifs. Pour une alerte de crue, consulter Vigicrues.

## Pas encore fait

- vue immersive : se placer debout à un endroit précis et voir autour de soi le ciel, les nuages, la pluie et le vent de l'heure choisie, avec les mesures en surimpression, puis dans un casque de réalité virtuelle. C'est la vraie destination de la vue Globe actuelle, et un projet 3D à part entière.

Prévu dans le cahier des charges :

- enregistrer une vue et la retrouver ;
- choisir le modèle affiché sur la carte, et le vent en altitude ;
- rosée, nuit claire et score de bivouac ;
- conseils vestimentaires ;
- assistant IA ;
- correction locale des prévisions ;
- prévisions au-delà de trois jours ;
- vigilance Météo-France (reportée, demande une clé d'accès).

## Fichiers de Cesium et de MapLibre

Ces deux bibliothèques chargent elles-mêmes quelques fichiers dans le navigateur. `scripts/copy-assets.mjs` les copie depuis `node_modules` vers `public/cesium/` et `public/maplibre/`, avec leur licence, avant chaque `npm run dev` et `npm run build`. Git les ignore. Il n'y a rien à faire après une mise à jour.

## Licences

Le code de MétéoGIS est sous [licence MIT](LICENSE). Tout ce qu'il utilise est ouvert et accessible sans compte.

### Logiciels

| Rôle | Bibliothèque | Licence |
| --- | --- | --- |
| Application | Next.js, React, SWR, Base UI, clsx, Tailwind CSS | MIT |
| Carte 2D et relief | MapLibre GL JS | BSD-3-Clause |
| Globe | CesiumJS | Apache-2.0 |
| Soleil et lune | SunCalc | BSD-2-Clause |
| Icônes | Lucide | ISC |
| Police | Inter | SIL Open Font License 1.1 |

Les paquets installés indirectement ont eux aussi une licence libre (MIT, ISC, BSD, Apache-2.0, MPL-2.0, LGPL-3.0 et équivalentes).

### Données et cartes

| Usage | Source | Licence |
| --- | --- | --- |
| Prévisions | Open-Meteo, avec les modèles de Météo-France, du DWD et de l'ECMWF | données CC BY 4.0, logiciel AGPL-3.0 |
| Air, UV, pollens | Copernicus CAMS, par Open-Meteo | CC BY 4.0 |
| Débit des rivières | Copernicus GloFAS, par Open-Meteo | CC BY 4.0 |
| Recherche d'un lieu | GeoNames, par Open-Meteo | CC BY 4.0 |
| Commune sous un point, en France | geo.api.gouv.fr | Licence Ouverte, logiciel MIT |
| Lieu sous un point, ailleurs | Nominatim (OpenStreetMap) | ODbL |
| Plan et photo aérienne | IGN, Géoplateforme | Licence Ouverte |
| Fond OSM | contributeurs OpenStreetMap | ODbL |
| Relief de la carte et du globe | [Mapterhorn](https://mapterhorn.com/attribution) | données publiques ouvertes, logiciel BSD-3-Clause |
| Contour des régions | IGN Admin Express, par [france-geojson](https://github.com/gregoiredavid/france-geojson) | Licence Ouverte |
| Image de la lune | [NASA, CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) | libre de droits |

Ouvert ne veut pas dire sans condition. Les attributions affichées en bas de la carte et dans les images exportées sont exigées par ces licences : ne pas les retirer. Les serveurs d'OpenStreetMap et de Nominatim sont faits pour un usage modéré.
