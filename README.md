# MétéoGIS

Une carte météo dans le navigateur, heure par heure sur sept jours. Elle sert à voir le temps qu'il fait et celui qui arrive : température, vent, nuages, pluie, neige, orages. La carte s'affiche à plat, en relief ou sur un globe, et un clic donne la météo complète d'un lieu.

Jusqu'à l'heure actuelle, les nuages et les éclairs sont les vrais, vus par satellite. L'application est gratuite, sans compte, en français et en anglais.

![Carte 2D de la France à midi : température en couleurs, vent animé, nuages observés par satellite, barre du temps sur sept jours](docs/images/carte.jpg)

## À quoi ça sert

### Voir la météo sur une carte

Quinze couches se cochent et s'empilent : vent animé, vent, rafales, éclairs, risque d'orage, pression, altitude du 0 °C, nuages hauts, moyens et bas, pluie, neige, visibilité, humidité, température. Chacune a son opacité et sa place dans la pile. La barre du bas choisit l'heure, et le bouton de lecture fait défiler les heures.

Le (i) à côté d'une couche explique ce qu'elle montre et comment la lire. On le retrouve partout où un mot n'est pas évident.

![Bulle d'explication ouverte à côté de la couche Nuages moyens, avec l'analyse de Chamonix à droite](docs/images/infos.jpg)

### Connaître la météo d'un lieu

Tapez un nom dans la recherche ou cliquez sur la carte. Le panneau de droite donne les conditions à l'heure choisie, puis le détail en cinq onglets : heures, nuit, altitude, modèles, environnement (qualité de l'air, UV, pollens, pluie cumulée, débit des rivières).

![Analyse de Lyon : 6,2 degrés, ressenti 3,5, vent, pression, qualité de l'air et courbe de température sur sept jours](docs/images/analyse.jpg)

Repliez ce panneau avec le bouton en haut à droite : une bulle reste sur le point, en 2D, en relief et sur le globe. Elle montre la température, l'état du ciel, le vent, la pluie, l'humidité et les cinq heures suivantes. Le ressenti est dans un encadré de couleur : bleu sous 10 degrés, vert de 10 à 24, jaune à partir de 25.

![Bulle météo sur Blois à midi : 9,1 degrés, ciel couvert, ressenti 6 degrés dans un encadré bleu, vent, pluie, humidité et températures de 13 h à 17 h](docs/images/bulle.jpg)

L'onglet Altitude montre le vent, la température et les nuages du sol jusqu'à 9 km environ.

![Coupe verticale au-dessus de Lyon : flèches de vent et couleurs de température sur six niveaux, puis le tableau des valeurs](docs/images/altitude.jpg)

L'onglet Modèles compare les prévisions de quatre services : Météo-France, l'Allemagne (DWD), l'Europe (ECMWF) et les États-Unis (NOAA). Quand elles s'écartent, la prévision est moins sûre.

### Choisir une nuit dehors

L'onglet Nuit note chaque nuit sur 10 pour un bivouac, selon la pluie, les rafales, le froid, la rosée et l'orage entre 20 h et 8 h. Le tableau montre ce que chacun retire. C'est un repère, pas un conseil de sécurité.

![Onglet Nuit à Chamonix : six nuits notées sur 10, quatre à éviter et deux difficiles, puis le détail des points perdus](docs/images/nuit.jpg)

### Suivre un orage

La couche Éclairs montre ceux que le satellite Meteosat a vus dans l'heure qui précède, de jour comme de nuit. Pour les heures à venir, la couche Risque d'orage prend le relais. Ni l'une ni l'autre ne remplace une alerte officielle.

![Éclairs vus par satellite entre 16 h et 17 h sur le nord et l'ouest de l'Irak, sur photo aérienne](docs/images/eclairs.jpg)

### Voir les nuages en volume

En vue Relief, les nuages flottent au-dessus des montagnes, éclairés par le soleil de l'heure choisie. Une mention en haut de la carte dit toujours s'ils ont été vus par le satellite ou s'ils sont dessinés d'après la prévision.

![Nuages observés par satellite autour des Alpes à 10 h, en volume sur photo aérienne en relief](docs/images/relief.jpg)

La vue Globe montre les mêmes nuages de plus haut, avec le soleil et la lune à leur place réelle.

![Globe : nuages observés par satellite sur l'Italie et la mer Tyrrhénienne, avec le panneau du soleil et de la lune](docs/images/globe.jpg)

### Lire le vent et la pression

Chaque ligne relie les lieux de même pression. Plus les lignes se serrent, plus le vent est fort. Le vent se lit au sol ou en altitude, jusqu'à 9000 m.

![Carte de la France : lignes de pression de 996 à 1020 hPa, flèches de vent et température](docs/images/pression.jpg)

### Tracer un profil topographique

Sur le globe, quelques clics posent un tracé. L'application donne l'altitude tout du long, la montée, la descente et les pentes. Le résultat s'exporte en CSV ou en PNG.

![Profil de 192 km du Jura au Valais par la Haute-Savoie : altitude de 315 à 3168 m, montée, descente et pentes](docs/images/profil.jpg)

### Garder une carte

Le bouton Vues enregistre ce qui est à l'écran sous un nom, dans le navigateur. Le bouton Exporter donne une image PNG de la carte.

### En français ou en anglais

Le bouton avec la Terre change la langue. Le français est la langue de départ, et le navigateur retient le choix.

![Interface en anglais avec le menu des langues ouvert : drapeau français et drapeau britannique](docs/images/langue.jpg)

### Sur téléphone

<img src="docs/images/mobile.jpg" alt="Carte de la France et barre du temps sur un écran de téléphone" width="260">

## Appels d'API

### L'API de l'application

Elle répond en JSON, sans clé. Avec Node.js 22 ou plus récent, `npm install` puis `npm run dev` lancent la carte et l'API sur `http://localhost:3000`.

| Adresse | Réponse | Paramètres |
| --- | --- | --- |
| `/api/forecast/point` | prévisions d'un lieu, au sol et sur six niveaux d'altitude | `lat`, `lng`, `model` |
| `/api/forecast/models` | les quatre modèles côte à côte pour un lieu | `lat`, `lng` |
| `/api/forecast/grid` | prévisions sur une zone de la carte | `west`, `south`, `east`, `north`, `level`, `timeZone`, `group`, `model` |
| `/api/air-quality` | polluants, UV, pollens | `lat`, `lng` |
| `/api/flood` | débit des rivières | `lat`, `lng` |
| `/api/places/search` | lieux qui portent un nom | `q`, `language` |
| `/api/places/reverse` | commune sous un point | `lat`, `lng`, `language` |

- `model` vaut `best_match` (le meilleur modèle de chaque lieu, par défaut), `meteofrance_seamless`, `icon_seamless`, `ecmwf_ifs025` ou `gfs_seamless`.
- `language` vaut `fr` (par défaut) ou `en`.
- `group` vaut `base` (par défaut), `hazards` (rafales, orage, visibilité, 0 °C) ou `upperWind` (vent en altitude).
- `level` va de 0 à 8, du plus large au plus fin. Les bords de la zone doivent tomber sur les points du niveau choisi.

Les prévisions d'un lieu :

```bash
curl "http://localhost:3000/api/forecast/point?lat=45.7491&lng=4.8479"
```

La réponse contient 168 heures. Chaque liste de `hourly` suit l'ordre de `times` (extrait, une seule heure et trois valeurs montrées) :

```json
{
  "latitude": 45.755363,
  "longitude": 4.852546,
  "elevation": 176,
  "timeZone": "Europe/Paris",
  "times": ["2026-12-30T14:00"],
  "hourly": {
    "temperature_2m": [6.2],
    "apparent_temperature": [3.5],
    "wind_speed_10m": [6.1]
  }
}
```

La recherche d'un lieu :

```bash
curl "http://localhost:3000/api/places/search?q=Lyon"
```

```json
[
  {
    "id": 2996944,
    "name": "Lyon",
    "latitude": 45.74906,
    "longitude": 4.84789,
    "area": "Rhône, Auvergne-Rhône-Alpes",
    "timeZone": "Europe/Paris"
  }
]
```

Une zone de la carte, ici la France :

```bash
curl "http://localhost:3000/api/forecast/grid?west=-9&south=40.5&east=13.5&north=52.5&level=3&timeZone=Europe/Paris"
```

Une erreur garde toujours la même forme :

```json
{ "error": { "kind": "invalid", "message": "Paramètre « lat » absent ou invalide." } }
```

### Les services appelés

Tous sont ouverts et sans clé.

| Service | Ce qu'il donne | Licence des données |
| --- | --- | --- |
| [Open-Meteo](https://open-meteo.com/) | prévisions, qualité de l'air et pollens (Copernicus CAMS), rivières (Copernicus GloFAS), recherche d'un lieu (GeoNames) | CC BY 4.0 |
| [EUMETSAT](https://view.eumetsat.int/) | nuages et éclairs vus par les satellites Meteosat, images modifiées | CC BY 4.0 |
| [Géoplateforme IGN](https://geoservices.ign.fr/) | plan et photo aérienne | Licence Ouverte |
| [OpenStreetMap](https://www.openstreetmap.org/) | fond de carte, et nom d'un lieu hors de France (Nominatim) | ODbL |
| [Mapterhorn](https://mapterhorn.com/attribution) | relief | données publiques ouvertes |
| [geo.api.gouv.fr](https://geo.api.gouv.fr/) | nom des communes françaises | Licence Ouverte |

L'accès gratuit d'Open-Meteo est réservé à un usage non commercial et limité à 600 appels par minute, 5 000 par heure et 10 000 par jour. Chaque point de la carte compte pour un appel : le serveur garde donc les prévisions une heure et les noms de lieux 24 heures.

Le code est sous [licence MIT](LICENSE).
