# MétéoGIS

Un logiciel météo dans le navigateur. La carte empile quinze couches (vent, rafales, pression, nuages, pluie, neige, éclairs, température...) en 2D, en relief ou sur un globe, heure par heure sur sept jours. Jusqu'à l'heure actuelle, les nuages et les éclairs sont les vrais, vus par satellite. Un clic sur la carte ouvre l'analyse complète du lieu.

Le code est libre, sous [licence MIT](LICENSE). Les bibliothèques, les cartes et les données sont ouvertes elles aussi : la liste complète est [plus bas](#licences). Aucune clé ni variable d'environnement n'est nécessaire.

![Carte 2D de la France : température en couleurs, vent animé, nuages observés par satellite, barre du temps sur sept jours](docs/images/carte.jpg)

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

Tapez `Lyon` dans la recherche, ou cliquez sur la carte. Le panneau de droite donne les conditions à l'heure choisie, puis le détail en cinq onglets. La liste des couches, à gauche, passe elle aussi aux valeurs de ce lieu. Les deux panneaux se replient avec les boutons aux deux bouts de la barre du haut, pour laisser la place à la carte.

![Analyse de Lyon : 8,7 degrés, ressenti, vent, neige, pression, qualité de l'air et courbe de température sur sept jours](docs/images/analyse.jpg)

L'onglet Altitude montre le vent, la température et les nuages du sol jusqu'à 9 km environ. L'onglet Modèles compare quatre prévisions du même lieu : quand elles s'écartent, la prévision est moins sûre.

![Coupe verticale au-dessus de Lyon : flèches de vent et couleurs de température sur six niveaux](docs/images/altitude.jpg)

### Choisir une nuit dehors

L'onglet Nuit note chaque nuit sur 10 pour un bivouac. La note part de 10 et perd des points selon la pluie, la rafale la plus forte, le ressenti le plus froid, la rosée et l'énergie orageuse entre 20 h et 8 h. Le tableau montre ce que chacun retire. Cliquez sur une nuit : la carte passe à son heure la plus froide. Quand vous quittez l'onglet, elle revient à l'heure d'avant.

![Onglet Nuit à Chamonix : six nuits notées sur 10, trois correctes puis trois à éviter](docs/images/nuit.jpg)

Les seuils sont ceux du projet, dans `frontend/domain/night.ts`. Ce n'est ni une mesure officielle, ni un conseil de sécurité.

### Suivre un orage

Cochez Éclairs. La carte montre ceux que le satellite Meteosat a vus dans l'heure qui précède, de jour comme de nuit. Pour les heures à venir, Risque d'orage prend le relais : c'est l'énergie que l'air peut donner à un orage (CAPE), pas un orage annoncé.

![Éclairs vus par satellite sur la côte sud de la Turquie, au milieu des nuages observés à la même heure](docs/images/eclairs.jpg)

### Voir les nuages en volume

Passez en vue Relief, choisissez le fond Photo, puis décochez Température et Vent animé. Les nuages flottent au-dessus des montagnes, éclairés par le soleil de l'heure choisie. Le bouton de lecture fait défiler les heures. Sur un pavé tactile, glissez deux doigts pour incliner et tourner la vue, pincez pour zoomer. À la souris, le bouton droit incline et tourne.

![Nuages observés par satellite autour des Alpes à midi, en volume sur photo aérienne en relief](docs/images/relief.jpg)

Une mention en haut de la carte dit toujours d'où viennent les nuages :

| Heure choisie | Nuages affichés |
| --- | --- |
| passée ou en cours | ceux vus par le satellite Meteosat : forme et hauteur mesurées |
| à venir, ou zone hors de vue de Meteosat | quantité prévue, forme dessinée |

La vue Globe montre les mêmes nuages de plus haut, avec le soleil et la lune à leur place réelle.

![Globe : nuages observés par satellite sur la France et les Alpes, photo aérienne, panneau du soleil et de la lune](docs/images/globe.jpg)

### Lire le vent et la pression

Cochez Pression et Vent, puis décochez les nuages. Chaque ligne relie les lieux de même pression, écrite en hPa. Plus les lignes se serrent, plus le vent est fort. Cliquez sur le nom Vent : sous la liste, le menu Hauteur le montre à 10 m du sol ou en altitude, de 750 à 9000 m.

![Carte de la France : lignes de pression de 1016 à 1032 hPa, flèches de vent et température](docs/images/pression.jpg)

### Changer de modèle de prévision

Sous la liste des couches, un menu choisit le modèle de la carte et de l'analyse. Automatique prend le meilleur de chaque lieu.

| Modèle | Service | Détail | Durée |
| --- | --- | --- | --- |
| AROME et ARPEGE | Météo-France | 1,5 à 25 km | 4 jours |
| ICON | DWD, Allemagne | 2 à 11 km | 7 jours |
| IFS | ECMWF, Europe | 25 km | 7 jours |
| GFS | NOAA, États-Unis | 13 à 25 km | 7 jours |

Tous ne donnent pas tout. La visibilité n'existe qu'en Automatique et avec GFS, l'altitude du 0 °C manque avec IFS et avec AROME et ARPEGE. La couche concernée le dit.

### Retrouver une vue

Le bouton Vues enregistre ce qui est à l'écran sous un nom : zone, couches, modèle, lieu, heure, relief ou globe. Un clic ramène tout. Les vues restent dans le navigateur (30 au plus), rien ne part vers le serveur. Une vue enregistrée à l'heure actuelle suit l'heure actuelle ; si son heure est passée, l'application le signale et montre maintenant.

### Tracer un profil topographique

Sur le globe, activez Profil topographique, cliquez pour poser les points du tracé et double-cliquez pour finir. Le résultat s'exporte en CSV ou en PNG.

![Profil de 302 km de la Bresse aux Alpes suisses, par le Jura et le Léman : altitude de 215 à 3091 m, montée, descente et pentes](docs/images/profil.jpg)

### Interroger l'API

```bash
curl "http://localhost:3000/api/forecast/point?lat=45.7491&lng=4.8479"
```

Ajoutez `&model=icon_seamless` pour choisir un modèle (identifiants dans `shared/forecast.ts`). La réponse contient 168 heures. Chaque liste de `hourly` suit l'ordre de `times` (extrait, un seul pas de temps montré) :

```json
{
  "latitude": 45.755363,
  "longitude": 4.852546,
  "elevation": 176,
  "timeZone": "Europe/Paris",
  "times": ["2026-12-27T14:00"],
  "hourly": {
    "temperature_2m": [8.7],
    "apparent_temperature": [6.7],
    "wind_speed_10m": [4.7]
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

Seules les tuiles de carte, le relief et les images du satellite sont chargés sans passer par le serveur.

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
| `workspace/` | la fenêtre et l'état partagé : point choisi, heure, couches, modèle, vue, fuseau horaire, vues enregistrées |
| `features/` | un dossier par zone de l'écran : `map`, `immersive`, `layers`, `inspector`, `timeline`, `toolbar`, `search`, `help` |
| `domain/` | calculs sans interface : palettes, soleil et lune, lecture des images du satellite (nuages et éclairs), statistiques des modèles, note des nuits, profil topographique, heures |
| `ui/` | contrôles réutilisables : bouton, curseur, sélecteur, menu, graphique horaire |
| `api/` | seul endroit qui parle au serveur (`client.ts`) et au satellite (`satellite.ts`) |

Les couleurs, tailles de texte et ombres sont définies en tête de `app/globals.css`.

### API

| Route | Contenu |
| --- | --- |
| `/api/forecast/grid` | prévisions sur la zone affichée. `group` choisit les variables (`base`, `hazards`, `upperWind`), `model` le modèle |
| `/api/forecast/point` | prévisions d'un point, au sol et sur 6 niveaux d'altitude, avec `model` au choix |
| `/api/forecast/models` | les quatre modèles côte à côte pour un point |
| `/api/air-quality` | polluants, UV, pollens |
| `/api/flood` | débit des rivières sur 7 jours |
| `/api/places/search` | recherche par nom |
| `/api/places/reverse` | commune sous un point |

Les prévisions restent une heure en cache, les noms de lieux 24 heures.

### La grille météo

Open-Meteo compte un appel par point demandé. Tous les points de la carte sont donc pris sur un réseau fixe (`shared/grid.ts`), et le serveur les garde un par un. Déplacer la carte ne demande que les points nouveaux. Changer de fuseau horaire ou revenir en arrière ne demande rien.

Le réseau a 9 niveaux de finesse, chacun deux fois plus serré que le précédent. Les points d'un niveau appartiennent aussi à tous les niveaux plus fins. Le niveau choisi est le plus fin qui tient en 220 points.

Les variables sont demandées par groupes de dix au plus, et sur moins de deux semaines : au-delà, Open-Meteo compte chaque point plusieurs fois. Le groupe `base` est toujours chargé. Les deux autres attendent qu'une couche en ait besoin : `hazards` pour les rafales, l'orage, la visibilité et le 0 °C, `upperWind` pour le vent en altitude.

### Les images du satellite

EUMETSAT publie ses images sur [EUMETView](https://view.eumetsat.int/), sans clé. Pour les nuages de chaque heure ronde, `frontend/domain/satellite.ts` en combine deux ou trois sur la zone affichée :

- la photo en couleurs (Meteosat de troisième génération), quand il fait jour ;
- l'image de chaleur, la nuit et au crépuscule ;
- la hauteur du sommet des nuages, qui les range en bas, moyens et hauts.

L'image d'une heure paraît environ 25 minutes plus tard. En attendant, l'application montre celle d'avant et l'indique. Pour les nuages, seules les heures rondes sont utilisées, parce que ce sont elles qu'EUMETSAT place sous licence CC BY 4.0. Les images plus rapprochées et récentes ont d'autres conditions.

Les éclairs viennent du Lightning Imager de Meteosat. Chaque image compte les éclairs de cinq minutes. `frontend/domain/lightning.ts` en additionne douze pour couvrir une heure. Il arrive qu'une image manque pour de bon chez EUMETSAT : jusqu'à deux absentes, l'heure reste affichée. Ce produit est en CC BY 4.0, images de cinq minutes comprises, selon la [politique de données d'EUMETSAT](https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf) (articles 4 et 5).

### Ajouter une couche

1. Ajouter la variable dans un groupe de `GRID_GROUPS` (`shared/forecast.ts`). `base` en contient déjà dix, le maximum : prendre `hazards`, qui a encore de la place.
2. Décrire la couche dans `LAYERS` (`frontend/domain/layers.ts`) : nom, dessin, palette, unité. Lui donner une place dans `STACK_ORDER`.

Chaque type de couche a son propre dessin (`drawing`), pour rester lisible quand plusieurs sont empilées. Seule la température remplit la carte de couleurs. L'humidité se lit en points, la pluie en traits inclinés, la neige en flocons, la visibilité avec le signe du brouillard, la pression et le 0 °C en lignes, le vent en traînées ou en flèches foncées, les rafales en chevrons, l'orage en éclairs, les nuages en volumes blancs. Une nouvelle couche en aplat (`fill`) se mélangerait à la température : préférer un symbole.

La liste, la légende et l'aide lisent cette description.

### Règle d'interface

Une action a un seul bouton, placé à côté de ce qu'elle change : les couches, le modèle et le fond dans le panneau de gauche, l'heure dans la barre du temps, le cadrage sur la carte, l'analyse dans le panneau de droite. La barre du haut garde ce qui touche toute la fenêtre : 2D, relief ou globe, recherche, panneaux, vues enregistrées, export et aide.

## Ce que fait l'application

**Carte.** Vues 2D, relief et globe. Fonds Plan IGN, OpenStreetMap ou photo aérienne. Relief de 0,5 à 5 fois la hauteur réelle, ombré selon le soleil. Quatre modèles de prévision au choix, ou le meilleur de chaque lieu. Vues enregistrées dans le navigateur. Export en PNG.

**Couches.** Vent animé, vent, rafales, éclairs, risque d'orage, pression, altitude du 0 °C, nuages hauts, moyens et bas, pluie, neige, visibilité, humidité, température. Le vent se lit à 10 m du sol ou à cinq altitudes. Chacune a son opacité et sa place dans la pile (glisser la poignée, ou flèches du clavier). Une couche cache celles qui sont plus bas dans la liste. La liste affiche les valeurs du lieu choisi, ou la moyenne de la zone tant qu'aucun lieu n'est choisi. Les symboles grandissent avec la valeur. Les nuages viennent du satellite jusqu'à l'heure actuelle, puis de la prévision.

**Temps.** Sept jours, soit 168 heures, lecture animée, périodes de jour, lever et coucher du soleil.

**Analyse d'un point.**

- Conditions à l'heure choisie, avec la neige au sol, la pression, la visibilité, l'altitude du 0 °C et l'énergie orageuse.
- Heures : température et ressenti, vent et rafales, pluie et neige, nuages.
- Nuit : note de bivouac, rosée ou givre, nuit claire, minimum et son heure.
- Altitude : coupe verticale de 1000 à 300 hPa.
- Modèles : quatre modèles comparés, avec moyenne, minimum, maximum, écart et écart-type.
- Environnement : qualité de l'air, UV, pollens, cumuls de pluie, débit des rivières.

**Globe.** Nuages en volume, soleil et lune à leur place réelle, clair de lune, atmosphère et lumière réglables, rotation automatique. Le profil topographique donne les altitudes le long d'un tracé (un clic par sommet, double-clic pour finir) et s'exporte en CSV ou en PNG.

## Limites connues

- **Quota Open-Meteo.** L'accès gratuit est limité à 600 appels par minute, 5 000 par heure et 10 000 par jour, pour tout le serveur. Une vue entièrement nouvelle en demande au plus 220, un déplacement quelques dizaines. Autant s'ajoutent à la première couche de rafales, d'orage, de visibilité ou de 0 °C, puis au premier vent en altitude, et à chaque changement de modèle. Le cache est propre à chaque instance du serveur et se vide au redémarrage. Sur Vercel, l'adresse de sortie peut être partagée avec d'autres projets, et la limite tomber plus tôt.
- **Usage non commercial.** C'est la condition de l'accès gratuit au serveur d'Open-Meteo. Les données et le logiciel restent libres : pour un usage commercial, prenez leur offre payante ou installez leur serveur chez vous, puis changez les adresses dans `backend/weather/open-meteo.ts`.
- **Vigilance.** Météo-France demande une clé d'accès. L'onglet Environnement renvoie vers la carte officielle.
- **Précision.** Les couleurs sont interpolées entre les points de la grille. L'image est plus lisse que le modèle, pas plus précise.
- **Modèles.** Les versions fines d'AROME et d'ICON ne couvrent que l'Europe de l'Ouest et du centre. Ailleurs, chaque service répond avec son modèle mondial, moins détaillé.
- **Jours lointains.** Au-delà de trois ou quatre jours, une prévision donne une tendance. L'heure exacte d'une averse au sixième jour ne veut rien dire.
- **Éclairs.** Le satellite les place à 5 km près et en manque une partie, surtout les plus faibles. Ce n'est pas un système d'alerte.
- **Risque d'orage.** Il ne tient compte que de l'énergie de l'air. Sans déclencheur, une valeur forte peut ne rien donner.
- **Vent en altitude.** Les hauteurs sont arrondies : ce sont des niveaux de pression (925 à 300 hPa), qui montent et descendent avec le temps.
- **Note de bivouac.** Elle ignore le terrain, l'exposition, le matériel et les alertes officielles.
- **Plan IGN.** Il n'est détaillé qu'en France. À l'étranger, il devient flou ou blanc au-delà du zoom 7 : prendre OpenStreetMap ou la photo aérienne.
- **Nuages observés.** Le satellite ne voit que le dessus : un nuage bas caché sous un nuage haut manque. Le détail est de 1 à 2 km, l'image devient donc un voile flou quand on zoome sur une ville. Les nuages hauts sont décalés d'une dizaine de kilomètres vers le nord, parce que Meteosat regarde depuis l'équateur. Leur épaisseur est supposée. Les pourcentages de la liste restent ceux de la prévision et peuvent différer de l'image.
- **Nuages prévus.** La quantité vient de la prévision, la forme est calculée, l'altitude est schématique (1,4, 4,8 et 9 km sur le globe).
- **Nuages vus de loin.** Ils sont relevés et épaissis : à l'échelle, ils feraient moins d'un pixel.
- **Pluie et neige.** La couche Pluie compte toute l'eau tombée, neige fondue comprise. La couche Neige donne les centimètres frais de l'heure.
- **WebGL 2.** La carte et le globe en ont besoin. Si le message "La carte ne peut pas s'afficher" apparaît, activer l'accélération graphique dans les réglages du navigateur, puis le fermer et le rouvrir. Dans Chrome, la page `chrome://gpu` dit si WebGL est actif.
- **Globe.** Il ne dessine que les nuages. Pendant la rotation automatique, la nouvelle zone n'est chargée qu'à l'arrêt.
- **Crues et pollens.** Les niveaux de couleur sont indicatifs. Pour une alerte de crue, consulter Vigicrues.

## Pas encore fait

- vue immersive : se placer debout à un endroit précis et voir autour de soi le ciel, les nuages, la pluie et le vent de l'heure choisie, avec les mesures en surimpression, puis dans un casque de réalité virtuelle. C'est la vraie destination de la vue Globe actuelle, et un projet 3D à part entière.

Prévu dans le cahier des charges :

- conseils vestimentaires ;
- assistant IA ;
- correction locale des prévisions ;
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
| Prévisions | Open-Meteo, avec les modèles de Météo-France, du DWD, de l'ECMWF et de la NOAA | données CC BY 4.0, logiciel AGPL-3.0 |
| Nuages observés | [EUMETSAT](https://view.eumetsat.int/), satellites Meteosat, images modifiées | CC BY 4.0 (images des heures rondes) |
| Éclairs | [EUMETSAT](https://view.eumetsat.int/), Lightning Imager de Meteosat, images modifiées | CC BY 4.0 |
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
