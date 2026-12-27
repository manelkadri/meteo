# MétéoGIS

Un logiciel météo dans le navigateur. La carte empile des couches (vent, nuages, pluie, humidité, température) en 2D, en relief ou sur un globe, heure par heure sur trois jours. Un clic sur la carte ouvre l'analyse complète du lieu.

Les données viennent d'Open-Meteo. Aucune clé ni variable d'environnement n'est nécessaire.

## Démarrer

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Avant de livrer :

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm start        # sert le résultat de build
```

`npm install` et `npm run ...` marchent aussi : les deux fichiers de verrouillage sont à jour. Si vous changez une dépendance, mettez à jour les deux.

## Organisation du code

```
app/          routes Next.js : la page et les points d'entrée de l'API
backend/      code serveur : appels aux sources, cache, mise en forme
frontend/     interface
shared/       types et règles communs aux deux côtés
public/       fichiers servis tels quels (Cesium, MapLibre, contour de la France, vignettes)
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
| `cache/` | cache en mémoire avec durée de vie, partagé entre les requêtes simultanées |
| `weather/` | un service par sujet : grille, point, modèles, environnement |
| `places/` | recherche d'un lieu, nom du lieu sous un point |

### frontend/

| Dossier | Rôle |
| --- | --- |
| `workspace/` | la fenêtre et l'état partagé : point choisi, heure, couches, vue, raccourcis clavier |
| `features/` | un dossier par zone de l'écran : `map`, `immersive`, `layers`, `inspector`, `timeline`, `menubar`, `toolbar`, `search`, `help` |
| `domain/` | calculs sans interface : palettes, soleil et lune, statistiques des modèles, profil topographique, heures |
| `ui/` | contrôles réutilisables : bouton, menu, curseur, sélecteur, graphique horaire |
| `api/` | seul endroit qui parle au serveur |

Les couleurs, tailles de texte et ombres sont définies en tête de `app/globals.css`.

### API

| Route | Contenu | Cache |
| --- | --- | --- |
| `/api/forecast/grid` | prévisions sur la zone affichée | 25 min |
| `/api/forecast/point` | prévisions d'un point, au sol et sur 6 niveaux d'altitude | 10 min |
| `/api/forecast/models` | AROME HD, AROME, ICON-D2 et ECMWF IFS | 10 min |
| `/api/air-quality` | polluants, UV, pollens | 20 min |
| `/api/flood` | débit des rivières sur 7 jours | 1 h |
| `/api/places/search` | recherche par nom | 24 h |
| `/api/places/reverse` | commune sous un point | 24 h |

### Ajouter une couche

1. Ajouter la variable dans `GRID_VARIABLES` (`shared/forecast.ts`).
2. Décrire la couche dans `LAYERS` (`frontend/domain/layers.ts`) : nom, palette, unité. Lui donner une place dans `STACK_ORDER`.

La liste, les menus, la légende et l'aide lisent cette description.

## Ce que fait l'application

**Carte.** Vues 2D, relief et globe. Fonds Plan IGN, OpenStreetMap ou photo aérienne. Relief de 0,5 à 5 fois la hauteur réelle, ombré selon le soleil. Export en PNG.

**Couches.** Vent animé, vent à 10 m, nuages hauts, moyens et bas, pluie, humidité, température. Chacune a son opacité et sa place dans la pile (glisser la poignée, ou flèches du clavier). La liste affiche la moyenne de la zone.

**Temps.** 72 heures, lecture animée, périodes de jour, lever et coucher du soleil.

**Analyse d'un point.**

- Heures : température et ressenti, vent et rafales, pluie, nuages.
- Altitude : coupe verticale de 1000 à 300 hPa.
- Modèles : quatre modèles comparés, avec moyenne, minimum, maximum, écart et écart-type.
- Environnement : qualité de l'air, UV, pollens, cumuls de pluie, débit des rivières.

**Globe.** Nuages en volume, soleil et lune à leur place réelle, clair de lune, atmosphère et lumière réglables, rotation automatique. Le profil topographique donne les altitudes le long d'un tracé (un clic par sommet, double-clic pour finir) et s'exporte en CSV ou en PNG.

**Clavier.** `Espace` lit ou arrête, `P` et `S` changent d'heure, `M` revient à maintenant, `1` `2` `3` changent de vue, `/` va à la recherche.

## Limites connues

- **Quota Open-Meteo.** L'accès gratuit est limité à 600 appels par minute et 10 000 par jour, et chaque point d'une grille compte pour un appel. Une grille en demande environ 170, soit à peu près 58 zones différentes par jour pour tout le serveur. Le cache évite de redemander une zone déjà vue. Il est propre à chaque instance du serveur et se vide au redémarrage. Pour un public large, il faut une offre payante.
- **Usage non commercial.** C'est la condition de l'accès gratuit à Open-Meteo.
- **Vigilance.** Météo-France demande une clé d'accès. L'onglet Environnement renvoie vers la carte officielle.
- **Précision.** Les couleurs sont interpolées entre les points de la grille. L'image est plus lisse que le modèle, pas plus précise.
- **Modèles.** AROME et ICON-D2 ne couvrent que l'Europe de l'Ouest et du centre. Ailleurs, seul ECMWF répond et aucune moyenne n'est calculée.
- **Plan IGN.** Il n'est détaillé qu'en France. À l'étranger, il devient flou ou blanc au-delà du zoom 7 : prendre OpenStreetMap ou la photo aérienne.
- **Globe.** Il ne dessine que les nuages, à des altitudes schématiques (1,4, 4,8 et 9 km). Pendant la rotation automatique, la nouvelle zone n'est chargée qu'à l'arrêt. WebGL 2 est nécessaire.
- **Crues et pollens.** Les niveaux de couleur sont indicatifs. Pour une alerte de crue, consulter Vigicrues.

## Fichiers copiés dans public/

`public/cesium/` et `public/maplibre/` contiennent des fichiers issus des paquets `cesium` et `maplibre-gl`. Après une mise à jour d'un de ces paquets, il faut les recopier depuis `node_modules`.

## Sources et attributions

| Usage | Source |
| --- | --- |
| Prévisions | Open-Meteo et Météo-France, CC BY 4.0 |
| Air, UV, pollens | Copernicus CAMS, par Open-Meteo |
| Débit des rivières | GloFAS, par Open-Meteo |
| Noms de lieux | Open-Meteo, geo.api.gouv.fr, Nominatim (OpenStreetMap) |
| Fonds de carte | IGN Géoplateforme (Licence Ouverte), contributeurs OpenStreetMap |
| Relief de la carte | Mapterhorn |
| Relief du globe | ArcGIS World Elevation 3D, Esri |
| Moteurs | MapLibre GL JS, CesiumJS |
| Soleil et lune | SunCalc |

Les attributions affichées en bas de la carte et dans les images exportées sont exigées par ces licences. Ne pas les retirer.
