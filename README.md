# Embellie

Une carte météo dans le navigateur, heure par heure sur sept jours. Elle sert à voir le temps qu'il fait et celui qui arrive : température, vent, nuages, pluie, neige, orages, alertes officielles du monde entier. La carte s'affiche à plat, en relief ou sur un globe, et un clic donne la météo complète d'un lieu.

Jusqu'à l'heure actuelle, les nuages et les éclairs sont les vrais, vus par satellite. L'application est gratuite, sans compte, en français et en anglais.

![Carte 2D de la France à 11 h pendant la tempête Eric : température en couleurs, vent animé, départements en vigilance orange et rouge, bulle de la souris avec 11 degrés et 28 km/h de vent](docs/images/carte.jpg)

## À quoi ça sert

### Être prévenu en cas de danger

La cloche, en haut à droite, montre les alertes orange et rouge du pays qui est au centre de la carte : le danger, les zones, les heures, et en France le nom de la tempête s'il y en a une. La liste s'ouvre toute seule une fois par jour, puis de nouveau si une alerte nouvelle ou plus grave arrive. L'application vérifie toutes les cinq minutes, tant qu'elle est ouverte.

En bas de la liste, « Ailleurs dans le monde » donne les autres pays en alerte, du plus proche au plus lointain. Un clic y emmène la carte.

Sur la carte, les zones touchées sont rayées en orange ou en rouge. Elles ont la couleur du jour choisi : une alerte du soir se voit dès le matin, et disparaît une fois finie. L'onglet Environnement d'un lieu ajoute les vigilances jaunes.

![Liste ouverte sous la cloche : tempête Eric et son résumé, pluie et inondation en rouge en Gironde et dans les Landes, vent violent en orange dans 47 départements, et le nombre de pays en alerte ailleurs dans le monde](docs/images/alertes.jpg)

En France métropolitaine, les alertes viennent de Météo-France, département par département. Ailleurs, elles viennent des services météo nationaux, réunis par l'Organisation météorologique mondiale (OMM). Environ 140 pays et territoires y participent. D'autres non, comme le Maroc, le Japon ou la Turquie : la cloche dit alors qu'on ne peut pas savoir. L'outre-mer n'est pas couvert, et en mer seuls certains pays partagent leurs alertes. En cas de danger, le site officiel du pays fait foi.

![Carte de l'Espagne avec les zones en vigilance orange, et la liste de la cloche : vent violent, pluie et inondation, puis les autres pays en alerte](docs/images/monde.jpg)

### Voir la météo sur une carte

Vingt couches se cochent et s'empilent. Elles sont rangées en sept familles, qu'un clic ouvre ou ferme :

- Atmosphère : vent animé, vent, rafales, pression, altitude du 0 °C
- Mer : vagues
- Orages : éclairs, risque d'orage
- Environnement : indice UV, pollens, qualité de l'air, vigilance
- Nuages et visibilité : nuages hauts, moyens et bas, visibilité
- Précipitations : pluie, neige
- Température et humidité : humidité, température

Le chiffre à côté d'une famille dit combien de ses couches sont sur la carte. Chaque couche a son opacité. Glissez une poignée pour déplacer une couche dans sa famille, ou une famille entière : ce qui est plus haut dans la liste passe par-dessus sur la carte. Le navigateur garde cet ordre.

![Panneau des couches : familles ouvertes et fermées avec leur nombre de couches actives, et la famille Température et humidité en cours de déplacement](docs/images/couches.jpg)

La barre du bas choisit l'heure, et le bouton de lecture fait défiler les heures.

Avec une souris, une bulle suit le pointeur et donne en chiffres la température, le vent et les autres couches visibles. Le signe ≈ rappelle que c'est une estimation entre deux points de la prévision. Un clic donne la prévision du lieu.

### Choisir ses couches en un clic

La liste Suggestions, au-dessus des couches, en affiche plusieurs qui vont bien ensemble : l'essentiel, tempête, orages, pluie et nuages, montagne et neige, bord de mer, sur la route, air et santé. Les familles concernées s'ouvrent et les couches activées sont surlignées un instant. Le (i) dit à quoi sert chaque suggestion. On peut ensuite cocher ou décocher ce qu'on veut.

![Liste des suggestions ouverte avec l'explication de Montagne et neige : rafales, altitude du 0 degré, neige et température sur la carte](docs/images/suggestions.jpg)

### Voir l'air, les UV et les pollens

Ces trois couches forment la suggestion Air et santé. La couleur va du vert au violet, du meilleur au pire. L'air et les UV sont prévus cinq jours à l'avance, les pollens quatre, en Europe seulement. En hiver, les UV et les pollens sont presque absents.

![Carte de la qualité de l'air en hexagones verts, jaunes et orange, soleils verts des UV sur l'Italie et l'Espagne, bulle de la souris avec les trois valeurs](docs/images/air.jpg)

### Voir l'état de la mer

La couche Vagues dessine des crêtes tournées vers là où vont les vagues, plus grandes et plus foncées quand la mer grossit. Près de la côte, l'analyse d'un lieu a un onglet Mer : hauteur des vagues, houle, température de l'eau, courant et niveau de la mer. Le calcul se fait tous les 8 km environ. Il ne remplace ni les horaires des marées ni le bulletin marin, et ne sert pas à naviguer.

![Carte des vagues dans l'Atlantique et le golfe de Gascogne, et onglet Mer de Biarritz avec la hauteur des vagues sur sept jours](docs/images/mer.jpg)

### Comprendre ce qu'on voit

Le (i) à côté d'une couche explique ce qu'elle montre et comment la lire. On le retrouve partout où un mot n'est pas évident.

![Bulle d'explication ouverte à côté de la couche Nuages moyens, avec l'analyse de Chamonix à droite](docs/images/infos.jpg)

### Connaître la météo d'un lieu

Tapez un nom dans la recherche ou cliquez sur la carte. Le panneau de droite donne les conditions à l'heure choisie, puis le détail par onglets : heures, nuit, altitude, modèles, mer pour les lieux proches de la côte, environnement (vigilance, qualité de l'air, UV, pollens, pluie cumulée, débit des rivières).

![Analyse de Lyon : 6,5 degrés, ressenti 0,7, vent, pression, qualité de l'air et courbe de température sur sept jours](docs/images/analyse.jpg)

Repliez ce panneau avec le bouton en haut à droite : une bulle reste sur le point, en 2D, en relief et sur le globe. Elle montre la température, l'état du ciel, le vent, la pluie, l'humidité et les cinq heures suivantes. Le ressenti est dans un encadré de couleur : bleu sous 10 degrés, vert de 10 à 24, jaune à partir de 25. Une vigilance orange ou rouge s'affiche sous le nom du lieu.

![Bulle météo sur Blois à 11 h : vigilance orange pour vent violent, 9 degrés, pluie, ressenti 2 degrés dans un encadré bleu, vent, humidité et températures de 12 h à 16 h](docs/images/bulle.jpg)

L'onglet Altitude montre le vent, la température et les nuages du sol jusqu'à 9 km environ.

![Coupe verticale au-dessus de Lyon : flèches de vent et couleurs de température sur six niveaux, puis le tableau des valeurs](docs/images/altitude.jpg)

L'onglet Modèles compare les prévisions de quatre services : Météo-France, l'Allemagne (DWD), l'Europe (ECMWF) et les États-Unis (NOAA). Quand elles s'écartent, la prévision est moins sûre.

### Choisir une nuit dehors

L'onglet Nuit note chaque nuit sur 10 pour un bivouac, selon la pluie, les rafales, le froid, la rosée et l'orage entre 20 h et 8 h. Le tableau montre ce que chacun retire. C'est un repère, pas un conseil de sécurité.

![Onglet Nuit à Chamonix : six nuits notées sur 10, quatre à éviter et deux difficiles, puis le détail des points perdus](docs/images/nuit.jpg)

### Suivre un orage

La couche Éclairs montre ceux que le satellite Meteosat a vus dans l'heure qui précède, de jour comme de nuit. Pour les heures à venir, la couche Risque d'orage prend le relais. Ni l'une ni l'autre n'est une alerte : les alertes officielles sont dans la cloche.

![Éclairs vus par satellite entre 10 h et 11 h sur le Botswana, le Zimbabwe et l'Afrique du Sud, sur photo aérienne](docs/images/eclairs.jpg)

### Voir les nuages en volume

En vue Relief, les nuages flottent au-dessus des montagnes, éclairés par le soleil de l'heure choisie. Une mention en haut de la carte dit toujours s'ils ont été vus par le satellite ou s'ils sont dessinés d'après la prévision.

![Nuages observés par satellite à 11 h, en volume sur la France et arrêtés par les Alpes, sur photo aérienne en relief](docs/images/relief.jpg)

La vue Globe montre les mêmes nuages de plus haut, avec le soleil et la lune à leur place réelle.

![Globe : nuages observés par satellite sur la Corse, l'Italie et la mer Tyrrhénienne, avec le panneau du soleil et de la lune](docs/images/globe.jpg)

### Lire le vent et la pression

Chaque ligne relie les lieux de même pression. Plus les lignes se serrent, plus le vent est fort. Le vent se lit au sol ou en altitude, jusqu'à 9000 m.

![Carte de la France pendant la tempête Eric : lignes de pression de 975 à 1015 hPa, flèches de vent et température](docs/images/pression.jpg)

### Tracer un profil topographique

Sur le globe, quelques clics posent un tracé. L'application donne l'altitude tout du long, la montée, la descente et les pentes. Le résultat s'exporte en CSV ou en PNG.

![Profil de 192 km du Jura au Valais par la Haute-Savoie : altitude de 306 à 2994 m, montée, descente et pentes](docs/images/profil.jpg)

### Garder une carte

Le marque-page enregistre ce qui est à l'écran sous un nom, dans le navigateur. Dans le menu à trois points, Exporter la carte en image donne un fichier PNG.

### En français ou en anglais

Le bouton avec la Terre change la langue. Le français est la langue de départ, et le navigateur retient le choix.

La carte change aussi : en anglais, elle passe sur OpenStreetMap, où Londres devient London. Les noms du plan IGN sont dessinés dans l'image, ils restent donc en français. Sur le globe, OpenStreetMap écrit chaque nom dans la langue de son pays. Dans la cloche, les noms des zones à l'étranger sont ceux du service météo qui a émis l'alerte.

![Interface et carte en anglais avec le menu des langues ouvert : drapeau français et drapeau britannique, noms London, Germany et Switzerland sur la carte](docs/images/langue.jpg)

### Le fond de carte

Trois fonds au choix : plan IGN, OpenStreetMap et photo aérienne. Le plan IGN n'est détaillé qu'en France : ailleurs, OpenStreetMap prend sa place tout seul dès qu'on zoome.

### En clair ou en sombre

Le menu à trois points passe l'application en gris foncé, ou la remet en clair. Les deux fonds dessinés, le plan IGN et OpenStreetMap, changent aussi de couleur ; la photo aérienne reste la même. Le navigateur retient le choix.

![Carte de la France en mode sombre : panneaux gris foncé, fond de carte sombre, traits de vent blancs et départements en vigilance orange et rouge](docs/images/sombre.jpg)

### Sur téléphone

<img src="docs/images/mobile.jpg" alt="Carte de la France avec les départements en vigilance orange et rouge, et barre du temps, sur un écran de téléphone" width="260">

## Appels d'API

### L'API de l'application

Elle répond en JSON, sans clé. Avec Node.js 22 ou plus récent, `npm install` puis `npm run dev` lancent la carte et l'API sur `http://localhost:3000`.

| Adresse | Réponse | Paramètres |
| --- | --- | --- |
| `/api/forecast/point` | prévisions d'un lieu, au sol et sur six niveaux d'altitude | `lat`, `lng`, `model` |
| `/api/forecast/models` | les quatre modèles côte à côte pour un lieu | `lat`, `lng` |
| `/api/forecast/grid` | prévisions sur une zone de la carte | `west`, `south`, `east`, `north`, `level`, `timeZone`, `group`, `model` |
| `/api/vigilance` | vigilances jaunes, orange et rouges de Météo-France, par département | aucun |
| `/api/vigilance/world` | alertes des autres pays, avec le contour des zones | `level` |
| `/api/air-quality` | polluants, UV, pollens | `lat`, `lng` |
| `/api/sea` | vagues, houle, eau et courants, ou `null` loin de la mer | `lat`, `lng` |
| `/api/flood` | débit des rivières | `lat`, `lng` |
| `/api/places/search` | lieux qui portent un nom | `q`, `language` |
| `/api/places/name` | nom d'un lieu déjà trouvé, dans une autre langue | `id`, `language` |
| `/api/places/reverse` | commune sous un point | `lat`, `lng`, `language` |

- `model` vaut `best_match` (le meilleur modèle de chaque lieu, par défaut), `meteofrance_seamless`, `icon_seamless`, `ecmwf_ifs025` ou `gfs_seamless`.
- `language` vaut `fr` (par défaut) ou `en`.
- `group` vaut `base` (par défaut), `hazards` (rafales, orage, visibilité, 0 °C), `upperWind` (vent en altitude), `environment` (qualité de l'air, UV, pollens) ou `sea` (vagues).
- `level`, pour les prévisions d'une zone, va de 0 à 8, du plus large au plus fin. Les bords de la zone doivent tomber sur les points du niveau choisi.
- `level`, pour les alertes du monde, vaut `alerts` (orange et rouge, par défaut) ou `yellow` (jaune).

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

Les vigilances en cours en France :

```bash
curl "http://localhost:3000/api/vigilance"
```

Les dates sont en millisecondes depuis 1970. `level` vaut 2 pour jaune, 3 pour orange, 4 pour rouge (extrait, une seule vigilance montrée) :

```json
{
  "issuedAt": 1798799424000,
  "from": 1798799400000,
  "to": 1798930800000,
  "summary": ["Tempête hivernale, dénommée \"Eric\", à l'origine de fortes rafales de vent, des pluies marquées et de forts cumuls de neige sur les Alpes."],
  "warnings": [{ "department": "33", "hazard": "rain", "level": 4, "from": 1798822800000, "to": 1798873200000 }]
}
```

Les alertes des autres pays :

```bash
curl "http://localhost:3000/api/vigilance/world"
```

Chaque alerte donne la position de ses contours dans la liste `zones` (extrait, un seul service et une seule alerte montrés) :

```json
{
  "readAt": 1798804535407,
  "services": { "ES": { "name": { "fr": "Agencia Estatal de Meteorología", "en": "Agencia Estatal de Meteorología" }, "link": "http://www.aemet.es" } },
  "zones": [],
  "warnings": [{ "country": "ES", "hazard": "wind", "level": 3, "from": 1798858800000, "to": 1798880399000, "areas": ["Prelitoral sur de Tarragona"], "zones": [62] }]
}
```

Une erreur garde toujours la même forme :

```json
{ "error": { "kind": "invalid", "message": "Paramètre « lat » absent ou invalide." } }
```

### Les services appelés

Tous sont ouverts et sans clé.

| Service | Ce qu'il donne | Licence des données |
| --- | --- | --- |
| [Open-Meteo](https://open-meteo.com/) | prévisions, qualité de l'air et pollens (Copernicus CAMS), mer (Copernicus Marine), rivières (Copernicus GloFAS), recherche d'un lieu (GeoNames) | CC BY 4.0 |
| [Fichiers ouverts d'Open-Meteo](https://github.com/open-meteo/open-data) | les mêmes prévisions de Météo-France et du centre européen (ECMWF), lues sans passer par le service | CC BY 4.0 |
| [Météo-France](https://www.data.gouv.fr/datasets/vigilance-meteorologique/) | vigilance officielle en France métropolitaine | Licence Ouverte |
| [OMM](https://severeweather.wmo.int/) | alertes officielles des autres pays, émises par leurs services météo | réutilisation libre en citant ces services |
| [EUMETSAT](https://view.eumetsat.int/) | nuages et éclairs vus par les satellites Meteosat, images modifiées | CC BY 4.0 |
| [Géoplateforme IGN](https://geoservices.ign.fr/) | plan et photo aérienne | Licence Ouverte |
| [OpenStreetMap](https://www.openstreetmap.org/) | fond de carte du globe, et nom d'un lieu hors de France (Nominatim) | ODbL |
| [OpenFreeMap](https://openfreemap.org/) | fond OpenStreetMap en 2D et en relief, avec les noms en français et en anglais (schéma OpenMapTiles) | ODbL |
| [Mapterhorn](https://mapterhorn.com/attribution) | relief | données publiques ouvertes |
| [geo.api.gouv.fr](https://geo.api.gouv.fr/) | nom des communes françaises | Licence Ouverte |

L'accès gratuit d'Open-Meteo est réservé à un usage non commercial et limité à 600 appels par minute, 5 000 par heure et 10 000 par jour. Chaque point de la carte compte pour un appel : le serveur garde donc les prévisions une heure et les noms de lieux 24 heures. Quand la limite est atteinte, il lit les mêmes modèles dans les fichiers ouverts d'Open-Meteo : la carte et les lieux continuent de s'afficher avec les mêmes chiffres. Les modèles ICON et GFS, et la comparaison des modèles, n'ont pas ce relais.

Les contours des départements (IGN, Licence Ouverte) et des pays (Natural Earth, domaine public) sont fournis avec l'application.

Le code est sous [licence MIT](LICENSE).
