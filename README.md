# MétéoGIS — météo cartographique par couches, du sol à l’altitude

Application web open source de visualisation et d’analyse météorologique cartographique (Next.js 16, React 19, TypeScript, Tailwind CSS 4, MapLibre GL JS 6, Open-Meteo). Elle empile des couches météo sur une carte 2D / relief 3D, suit la zone affichée avec une grille adaptative, compare quatre modèles numériques et affiche un tableau de bord environnemental (air, UV, pollens, pluie, hydrologie).

Cette version est issue d’un audit technique de l’application existante : l’architecture, le thème sombre et les composants ont été conservés, les fonctionnalités existantes ont été fiabilisées et complétées.

## Démarrage

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm lint         # ESLint (config Next 16, 0 erreur / 0 avertissement)
pnpm typecheck    # tsc --noEmit
pnpm build        # build de production
pnpm start        # serveur de production
```

Aucune variable d’environnement n’est nécessaire : toutes les API utilisées sont publiques et sans clé. Le fichier `.env.example` n’est donc pas requis. Les commandes `npm run lint`, `npx tsc --noEmit` et `npm run build` fonctionnent également (npm lit les mêmes scripts).

Déploiement Vercel : le projet est prêt (Next.js App Router, `@vercel/analytics` activé avec `<Analytics />` dans `app/layout.tsx`). Le worker MapLibre est servi statiquement depuis `public/maplibre/maplibre-gl-worker.mjs`.

## Fonctionnalités

- **Carte** : MapLibre GL JS, fonds Plan IGN / OpenStreetMap / BD ORTHO (IGN, OSM), relief 3D Mapterhorn avec exagération réglable (0,5× à 5×) et ombrage solaire calculé par SunCalc, contour France métropolitaine.
- **Vue immersive CesiumJS** : globe 3D réel (imagerie Plan IGN, relief ArcGIS World Elevation 3D sans clé), caméra orbitale (rotation, zoom, inclinaison, panoramique), contrôles de caméra (réinitialiser, vues globale/régionale/oblique/verticale, rotation automatique avec vitesse, plein écran), nuages 3D par étage (bas/moyens/hauts) pilotés par Open-Meteo à altitudes schématiques avec taille/densité/dérive indicative réglables, atmosphère et éclairage réglables (intensité, diffusion, teinte, horizon, soleil, lune, clair de lune simulé, ambiant, contraste, ombres portées Cesium), 3 modes de qualité graphique, panneau Soleil & Lune (lever/coucher, crépuscules, azimut/élévation, trajectoire solaire, phase lunaire, illumination, âge, lever/coucher de la lune) et **profil topographique interactif** (tracé multi-points, altitudes réelles échantillonnées sur le MNT, statistiques D+/D−/pentes, curseur synchronisé carte ↔ graphique, export CSV et PNG). Synchronisée avec la recherche, le point sélectionné (altitude MNT réelle), la barre du temps et les couches.
- **Couches météo (8)** : Vent animé (particules), Vent à 10 m (flèches), Nuages hauts / moyens / bas, Pluie, Humidité, Température 2 m. Empilement, ordre, visibilité et opacité réglables ; légende dynamique ; moyenne régionale par couche à l’heure choisie.
- **Grille adaptative** : la couverture suit la vue (déplacement, zoom, recherche) et s’adapte au zoom (vue nationale / régionale / locale), avec debounce 550 ms, réutilisation de la grille tant qu’elle couvre la vue et cache 25 min (16 entrées).
- **Barre du temps** : 72 h au pas horaire, lecture animée, jour/nuit calculés à partir de la position réelle du soleil, lever/coucher.
- **Recherche** : géocodage Open-Meteo, navigation clavier, survol du lieu, mise à jour immédiate des données.
- **Point d’analyse** (clic carte ou recherche) :
  - Graphique horaire (température/ressenti, vent/rafales, pluie/probabilité, nuages).
  - Coupe verticale heure × altitude (1000 → 300 hPa : température, nuages, vent).
  - Comparaison AROME HD, AROME, ICON-D2, ECMWF IFS sur 5 variables (température, vent, direction, pluie, nuages) avec moyenne, min, max, écart, écart-type, effectif, disponibilité par modèle, moyenne circulaire pour la direction.
  - Tableau de bord environnemental : qualité de l’air (EAQI + PM2,5, PM10, NO₂, O₃, SO₂, CO), indice UV (niveau, maximum du jour, évolution horaire), pollens, précipitations (cumuls 12/24 h, intensité, risque indicatif, cumuls journaliers), débit fluvial GloFAS 7 jours, ressenti/vent, vigilance (explicitement indisponible).
- **Export PNG** de la carte (Fichier → Exporter) et réinitialisation de la vue.

## Sources de données et API utilisées

| Usage | API / endpoint | Paramètres clés | Limites / remarques |
| --- | --- | --- | --- |
| Grille météo | `GET https://api.open-meteo.com/v1/forecast` | `latitude`/`longitude` multi-points (une requête groupée), `hourly=temperature_2m,relative_humidity_2m,precipitation,cloud_cover_low/mid/high,wind_speed_10m,wind_direction_10m,wind_gusts_10m`, `forecast_days=3`, `timezone=Europe/Paris`, `wind_speed_unit=kmh` | Modèle `best_match` ; 126 à 180 points par requête ; cache 25 min ; temporisation des déplacements ; erreur 400/limite de débit traduite |
| Point (surface + altitude) | `GET https://api.open-meteo.com/v1/forecast` | 13 variables de surface + 5 variables × 6 niveaux de pression (1000, 925, 850, 700, 500, 300 hPa) | 72 h, Europe/Paris |
| Modèles comparés | `GET https://api.open-meteo.com/v1/forecast` (un appel par modèle) | `models=arome_france_hd`, `arome_france`, `icon_d2`, `ecmwf_ifs025` ; `hourly=temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,cloud_cover` | Permet de distinguer hors-couverture, erreur API et valeur manquante ; 4 appels comptés dans le quota |
| Qualité de l’air, UV, pollens | `GET https://air-quality-api.open-meteo.com/v1/air-quality` | `hourly=european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,uv_index,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen` | CAMS Europe ; pollens affichés uniquement dans la couverture Europe |
| Crues / débit | `GET https://flood-api.open-meteo.com/v1/flood` | `daily=river_discharge,river_discharge_mean,river_discharge_max`, `forecast_days=7` | GloFAS (~5 km), indicateur non officiel |
| Géocodage | `GET https://geocoding-api.open-meteo.com/v1/search` | `name`, `count=7`, `language=fr` | — |
| Commune (France) / secours | `GET https://geo.api.gouv.fr/communes` puis `https://nominatim.openstreetmap.org/reverse` | `lat`, `lon` | Bascule Nominatim hors France ou en cas d’échec |
| Fonds de carte | `https://data.geopf.fr/wmts` (Plan IGN v2, BD ORTHO), `https://tile.openstreetmap.org`, `https://tiles.mapterhorn.com/tilejson.json` | WMTS / raster-dem terrarium | Licence Ouverte IGN, OSM, Mapterhorn |
| Relief 3D immersif | `https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer` (ArcGIS World Elevation 3D) | `ArcGISTiledElevationTerrainProvider.fromUrl`, échantillonnage `sampleTerrain` pour l’altitude au point (niveau 12) et pour le profil topographique (niveau adapté 10/11/12 selon la longueur, 2 à 360 points) | Aucune clé ni compte Cesium ion ; attribution Esri/Vantor… affichée ; tuiles réelles, altitudes en mètres, sans exagération |
| Éphémérides | SunCalc (npm) | lever/coucher, azimut/hauteur du soleil | Ombrage 3D |

Attribution obligatoire affichée sur la carte : « Données Open-Meteo, Météo-France » (CC BY 4.0) · © OpenStreetMap · © IGN · © Mapterhorn. Usage non commercial.

## Architecture

```
app/                     layout (polices, métadonnées, Analytics), page, styles globaux
components/weather/      weather-app (orchestrateur), map-view (MapLibre), wind-particles,
                         layers-panel, legend, time-bar, top-bar, search-box, point-panel,
                         hourly-chart, vertical-section, models-chart, environment-tab, help-dialog
                         immersive-view (chargement dynamique client de Cesium), cesium-viewer (globe, relief,
                         nuages 3D, atmosphère/éclairage, caméra, profil topographique), astronomy-panel,
                         immersive-controls (atmosphère, éclairage, nuages 3D, qualité, caméra),
                         topographic-profile (graphique du profil, statistiques, curseur, export CSV/PNG)
lib/weather/astronomy.ts  calculs SunCalc v2 (soleil, lune, phase, crépuscules) + cache + estimation clair de lune
lib/weather/immersion.ts  réglages immersifs, altitudes schématiques des nuages, source MNT, altitude/zoom
public/cesium/            assets CesiumJS copiés depuis node_modules (Workers, ThirdParty, Assets, Widgets)
lib/weather/             grid.ts (grille adaptative, cache, échantillonnage), point.ts (point, 4 modèles,
                         statistiques, air, crues, géocodage), environment.ts (seuils et niveaux),
                         http.ts (timeout, reprise, catégories d’erreur), palette.ts (palettes,
                         rendu raster interpolé), catalog.ts (couches), chart.ts, time.ts, basemaps.ts
public/geo/              contour France métropolitaine (simplifié, 13 régions)
public/maplibre/         worker MapLibre servi statiquement
public/thumbs/           vignettes des fonds de carte (tuiles réelles)
```

Principes clés :

- **Un seul point d’entrée réseau** (`fetchJson`) : délai d’attente 20–25 s, une reprise contrôlée sur erreur réseau/timeout/HTTP, catégories d’erreur (`network`, `timeout`, `http`, `unavailable`, `parse`) et messages lisibles.
- **Grille adaptative** (`computeGridRequest`, `gridRequestCoversView`) : la résolution est choisie par bande de zoom et par dimensions physiques de la vue, avec espacement minimal pour ne pas simuler une fausse haute résolution ; la grille n’est rechargée que si la vue sort de la zone couverte ou change de bande.
- **Cache** : cache mémoire LRU de 16 grilles, TTL 25 min (`GRID_CACHE_TTL_MS`) + déduplication SWR ; les données de point, d’air et de crues sont dédupliquées 10 min par coordonnée.
- **Rendu météo** : interpolation bilinéaire des champs sur un canvas (recoloration après interpolation) puis source image MapLibre ; bords estompés ; jamais de couleurs d’une ancienne zone pendant le chargement d’une nouvelle grille.
- **Vent animé** : moteur canvas dans `wind-particles.tsx` (requestAnimationFrame, traînées par effacement progressif, vecteurs issus du champ réel, couleur selon la vitesse, vitesse/densité/opacité réglables, densité adaptée à la surface visible, nettoyage au démontage, respect de `prefers-reduced-motion`).
- **Statistiques des modèles** (`statsForModels`) : uniquement les valeurs finies réellement renvoyées ; moyenne, min, max, écart max−min et écart-type (population) uniquement à partir de 2 modèles ; direction du vent = moyenne circulaire (vecteurs unitaires), écart/écart-type non calculés pour une variable circulaire ; aucun modèle disponible ou un seul → message explicite, pas de moyenne inventée.

## Modifications réalisées (audit)

1. **Couverture géographique** : suppression de la région fixe Centre-Val de Loire et de son masque ; carte par défaut France métropolitaine, grille recalculée selon la vue ; recherche Paris, Lyon, Marseille, Bordeaux, Alger, Annaba testée (données et grille changent sans reste de l’ancienne zone) ; message explicite hors couverture des modèles.
2. **Résolution adaptative** : grille dynamique nationale/régionale/locale (6×6 à 26×22, ~110–180 points), minimisation des appels (regroupement multi-coordonnées, debounce, réutilisation, cache), interpolation bilinéaire avec bords fondus, métadonnées de grille (bande, maille, modèle, source, fraîcheur) affichées et documentées ; distinction claire entre interpolation graphique et résolution modèle.
3. **Quatre modèles** : identifiants et variables vérifiés, appels séparés, harmonisation temporelle, disponibilité par modèle, sélecteur de variable, statistiques complètes, moyenne circulaire, dernière actualisation, erreurs API vs hors couverture vs valeurs manquantes.
4. **Environnement** : qualité de l’air complète avec seuils et niveaux, UV (niveau, max du jour, évolution), pollens (source réelle CAMS Europe, seuils indicatifs, indisponible hors couverture), précipitations (cumuls, intensité, probabilité, risque indicatif), débit GloFAS, ressenti/vent, vigilance Météo-France explicitement non disponible (aucune donnée simulée).
5. **Vent animé** : particules WebGL-like en canvas (rAF), traînées, couleurs par vitesse, contrôles lecture/pause, vitesse, densité, opacité, synchronisation avec la barre du temps et la grille.
6. **Qualité** : accès HTTP centralisés, délais/reprises, cache, gestion des grilles lentes ou hors ligne, états de chargement/erreur, lint ESLint 10 actif, typage strict, réduction des rendus inutiles.

## Tests effectués

| # | Test | Résultat |
| --- | --- | --- |
| 1 | Recherche Paris | Données Paris (ex. 9,0 °C, 48,8534 N / 2,3488 E), grille passée en vue régionale (16×7, ~0,19°), aucun reste de la zone précédente |
| 2 | Recherche Lyon | Données Lyon (8,0 °C, 45,7491 N / 4,8479 E), grille régionale rechargée |
| 3 | Recherche Marseille | Données Marseille (15,5 °C), grille régionale rechargée |
| 4 | Recherche Bordeaux | Données Bordeaux (6,3 °C), grille rechargée |
| 5 | Déplacement de la carte | Glisser-déposer : message « Chargement des prévisions pour la zone affichée… », nouvelle grille et nouvelles moyennes (vent 19 → 14 km/h, nuages 85 → 17 %) |
| 6 | Zoom | Recherche (régionale 16×7, ~0,19°) puis zoom +2 (locale 17×9, ~0,08°, z 10,5) ; la résolution suit le niveau |
| 7 | Couches simultanées | 6 couches actives (vent animé, nuages hauts/bas, pluie, température, humidité) affichées et légendées |
| 8 | Opacité | Curseur clavier : température 80 % → 55 %, rendu mis à jour |
| 9 | Ordre | « Monter la couche Température » : ordre du panneau et de la légende mis à jour |
| 10 | Quatre modèles | Paris : 4/4 modèles, moyenne 8,9 °C, écart 0,5 °C, σ 0,2 °C ; Alger : ECMWF seul, AROME HD/AROME/ICON-D2 « Hors couverture », moyenne non affichée (n = 1) |
| 11 | Statistiques | Valeurs recalculées à la main ; direction du vent : moyenne circulaire 206° (206/206/202/210), écart/σ non définis ; seuil n ≥ 2 respecté |
| 12 | Indicateurs environnementaux | Air : EAQI 35 (Moyenne), 6 polluants avec niveaux ; UV 0,0 (Faible), max 2,0 à 13:00 ; pollens 0 (faible) ; pluie 0 mm (temps sec) ; GloFAS 56,7 m³/s en baisse ; vigilance « non disponible » |
| 13 | Animation de vent | Particules visibles, direction/vitesse cohérentes avec le champ, pause/reprise et vitesse ×1,3 testés |
| 14 | Synchronisation timeline | Lecture 19:00 → 22:00 en 3,2 s ; panneau, graphique, légende et moyennes suivent l’heure |
| 15 | Export PNG | Message « Image de la carte exportée en PNG. » |
| 16 | Hors connexion | Requêtes Open-Meteo bloquées : carte et fonds conservés, message « Prévisions indisponibles pour cette zone — Réseau indisponible » + Réessayer, panneau point « Prévisions du point momentanément indisponibles » ; reprise OK après rétablissement |
| 17 | Build de production | Voir section « Vérifications » ci-dessous |

Vérifications automatiques : `pnpm lint` → 0 problème ; `pnpm typecheck` → 0 erreur ; `pnpm build` → build Next.js réussi.

## Limitations restantes

- **Vigilance météorologique** : aucune source officielle gratuite sans clé n’a été retenue ; la carte Vigilance Météo-France est affichée « Données non disponibles » avec la raison (clé d’accès requise). Aucune donnée non officielle ne la remplace.
- **Crues** : le débit GloFAS est un indicateur hydrologique indicatif (~5 km, journalier), pas une prévision officielle de crue ni Vigicrues.
- **Pollens** : fournis par CAMS Europe ; hors de cette couverture, « Données non disponibles ». Les seuils de risque sont indicatifs.
- **Résolution** : la grille est un échantillonnage pour l’interpolation visuelle ; la résolution native des modèles (1,5–2,5 km pour AROME) n’est pas atteinte par une grille de ~110–180 points. Les minima d’espacement évitent de suggérer une fausse précision.
- **Quotas Open-Meteo** : 10 000 appels/jour, 5 000/heure, 600/minute ; une requête groupée de N points compte N appels. Le cache, la réutilisation de grille et le debounce limitent la consommation ; une limite atteinte affiche un message dédié. Une diffusion à forte audience nécessiterait un cache serveur.
- **Export PNG** : la capture inclut la carte, les couches raster, les flèches et le relief, mais pas le calque de particules de vent (canvas d’animation séparé).
- **Hors-ligne** : pas de mode hors-ligne complet (tuiles et données non mises en cache persistante) ; l’application reste utilisable avec ses fonds et ses messages d’erreur.
- **Territoires** : la grille `best_match` d’Open-Meteo fonctionne mondialement (Alger, Annaba testés) mais AROME/ICON-D2 ne couvrent que la France/Europe centrale ; la comparaison affiche alors uniquement ECMWF. Les DOM ne sont pas couverts par le contour métropolitain mais restent consultables par recherche.
- **Vent animé** : projection des particules en 2D (sans relief 3D), sans WebGL dédié ; 1 400 particules maximum pour préserver la fluidité.

## Crédits

Données : Open-Meteo (prévisions, qualité de l’air CAMS Europe, crues GloFAS, géocodage) — CC BY 4.0, usage non commercial. Fonds : Plan IGN v2 et BD ORTHO (Géoplateforme IGN, Licence Ouverte), OpenStreetMap. Relief : Mapterhorn. Éphémérides : SunCalc. Worker MapLibre : `public/maplibre/maplibre-gl-worker.mjs` (BSD-3-Clause, © MapLibre).


## V2 — Fonctionnalités SIG avancées (vue immersive CesiumJS)

### Ce qui a été ajouté

1. **Vue immersive CesiumJS** (`components/weather/immersive-view.tsx`, `cesium-viewer.tsx`, chargée via `next/dynamic` avec `ssr: false`) : globe 3D, imagerie Plan IGN (WMTS IGN), terrain réel ArcGIS World Elevation 3D, caméra libre (rotation/zoom/inclinaison/panoramique), clic sur le globe → point d’analyse + altitude MNT réelle. Un seul viewer à la fois, détruit et nettoyé au démontage ; bascule **2D / Relief 3D / Immersif** directement dans la pastille de mode de la carte (bouton « Immersif »), dans la barre « Carte » et dans la pastille de la vue immersive. **Responsive** : sous 768 px le panneau gauche (qui contient « Vue immersive », Atmosphère, Éclairage, Nuages 3D, Qualité) est masqué par la mise en page mobile ; les mêmes réglages sont alors accessibles via le bouton « Réglages » (icône curseurs, en haut à droite de la vue immersive) qui ouvre un tiroir latéral scrollable (fermeture par bouton, fond cliquable ou Échap). Le panneau « Soleil & lune » est repliable et replié par défaut sous 768 px (ligne de résumé déployable) pour ne pas masquer le globe ; il reste déployé par défaut sur grand écran.
2. **Contrôles de caméra** : réinitialiser, vue globale (globe), vue régionale, vue oblique, vue verticale, rotation automatique + vitesse (0,1–2), plein écran. La caméra s’adapte à l’altitude (pitch plus vertical en vue locale pour garder la zone et ses nuages dans le champ). La vue s’ouvre sur le point recherché ou la zone affichée en 2D.
3. **Relief 3D et exagération** : terrain ArcGIS (sans clé), activation/désactivation (ellipsoïde plat), exagération native Cesium `scene.verticalExaggeration` de 0,5× à 5× (presets 0,5/1/1,5/2/3/5) partagée avec le relief MapLibre ; ×1 = altitudes réelles ; l’altitude affichée provient du MNT ArcGIS (`sampleTerrain`, niveau 12), pas de valeur arbitraire. Le panneau du point affiche « Relief MNT : … m (ArcGIS World Elevation 3D) » en mode immersif.
4. **Nuages 3D** : trois couches indépendantes (bas/moyens/hauts) rendues par volumes translucides (billboards dimensionnés en mètres) aux altitudes schématiques 1,4 / 4,8 / 9,0 km, opacité proportionnelle à la couverture Open-Meteo de l’heure sélectionnée, teinte et visibilité atténuées la nuit (convention d’affichage documentée). Reconstruits à chaque changement d’heure/couche ; ils utilisent les interrupteurs et l’opacité des couches « Nuages bas / moyens / hauts » existantes. Aucune hauteur observée n’est inventée ; pas d’advection horizontale inventée.
5. **Simulation solaire** : SunCalc v2 (angles en degrés, azimut nord) ; position, azimut, élévation, lever/coucher, durée du jour, crépuscules civil/nautique/astronomique ; horloge Cesium synchronisée avec la timeline, éclairage jour/nuit continu (y compris zoomé, grâce au réglage des distances de fondu), panneau « Soleil & lune » avec trajectoire solaire.
6. **Simulation lunaire** : position (azimut/élévation), phase réelle à la date, % d’illumination, âge (jours depuis la nouvelle lune), lever/coucher, icône de phase dessinée ; lune Cesium éclairée par le soleil ; **clair de lune** optionnel = lumière directionnelle simulée (intensité = fraction éclairée × hauteur de la lune, uniquement de nuit, lune au-dessus de l’horizon et option active), clairement étiqueté comme simulation.
7. **Synchronisation** : contexte partagé dans `WeatherApp` (heure/timeline, point, couches, exagération, réglages immersifs, centre de vue Cesium, résultat de sonde MNT). Rechercher une ville en immersif fait voler la caméra sur le lieu ; la barre du temps met à jour météo (nuages 3D), soleil, lune, éclairage et panneau astronomique ; le clic globe alimente le panneau d’analyse existant.
8. **Performance / compatibilité Vercel** : Cesium importé dynamiquement côté client ; assets statiques dans `public/cesium` avec `window.CESIUM_BASE_URL = '/cesium'` ; rendu à la demande (`requestRenderMode`) ; détail du terrain piloté par le mode de qualité (`maximumScreenSpaceError` 6 / 4 / 2), cache de tuiles réduit, nuages sans doublons, aucun shadow map par défaut ; aucun compte Cesium ion ni variable d’environnement. `pnpm lint`, `pnpm typecheck` et `pnpm build` passent.
9. **Atmosphère réglable** (`immersive-controls.tsx`, panneau gauche « Atmosphère ») : interrupteur ciel + atmosphère du globe, intensité lumineuse (`skyAtmosphere.atmosphereLightIntensity` / `globe.atmosphereLightIntensity`), diffusion (coefficients Rayleigh/Mie du ciel et du globe multipliés), teinte du ciel (`hueShift`), effet d’horizon (brillance de l’atmosphère au sol). Toutes ces valeurs sont de vrais réglages Cesium appliqués à la scène (aucun filtre CSS).
10. **Éclairage fin** (panneau « Éclairage ») : Soleil/Lune affichés ou masqués, clair de lune simulé, intensité solaire (multiplie `SunLight`), intensité lunaire (lumière directionnelle simulée), intensité ambiante (multiplie `globe.lambertDiffuseMultiplier` et ajoute un éclairage de nuit résiduel), contraste jour/nuit (multiplie l’intensité solaire et la lumière lunaire), ombres portées Cesium optionnelles (`viewer.shadows`, `terrainShadows = ENABLED`). L’heure reste calculée dans le fuseau IANA du lieu (`timeZone`), pas seulement l’heure de Paris.
11. **Nuages 3D avancés** (panneau « Nuages 3D ») : échelle (taille des volumes), densité (alpha + seuil de couverture), dérive indicative optionnelle le long du vent 10 m de la grille (composantes u/v, bouclage sur la maille, désactivée par défaut = aucun mouvement inventé). Les volumes utilisent deux textures procédurales (amas dense bas/moyen, voile haut), sont pondérés par la couverture Open-Meteo et atténués la nuit par un facteur jour/lune explicite.
12. **Qualité graphique** : trois modes réels — Performance (SSE 6, nuages allégés), Réaliste (SSE 4, référence), Scientifique (SSE 2, nuages pleins). Le mode agit sur la finesse du terrain (donc le temps de chargement des tuiles) et la densité des volumes, sans changer les données.
13. **Profil topographique interactif** (`topographic-profile.tsx`, bouton « Profil topographique » dans les contrôles caméra) : mode tracé sur le globe (clic = sommet ajouté, double-clic = validation, glisser = caméra toujours manipulable), ligne et sommets dessinés sur le relief, échantillonnage du MNT ArcGIS World Elevation 3D (`sampleTerrain`) le long du tracé (niveau 12 ≤ 15 km, 11 ≤ 80 km, 10 au-delà ; 2 à 360 points, espacement ≥ 100 m), statistiques distance / altitude min-max-moyenne / D+ / D− / pente moyenne / pente max (avec localisation), graphique alterné avec zones min/max, curseur synchronisé **carte → graphique** (survol de la ligne 3D, tolérance 14 px, marqueur blanc sur le globe) et **graphique → carte** (survol/épinglage du profil, marqueur 3D), export **CSV** (distance, lon, lat, altitude) et **PNG** (graphique, min/max, curseur, statistiques, attribution), effacer/fermer. Les altitudes du profil sont les altitudes réelles du MNT, jamais multipliées par l’exagération visuelle.

### Tests de la vue immersive

| # | Test | Résultat |
| --- | --- | --- |
| 1 | Ouvrir la vue immersive | Menu Carte → Vue immersive : globe CesiumJS chargé, panneau Soleil & lune visible, aucun compte ion requis |
| 2 | Chargement du globe | Canvas Cesium 966×636, tuiles IGN 200 et tuiles de terrain ArcGIS 200 (vérifiées dans le journal réseau) |
| 3 | Naviguer vers Paris | Recherche Paris en 2D puis bascule immersif : caméra à 221 km au-dessus de Paris ; recherche en immersif : vol vers 48,85 N / 2,35 E à 110→221 km, astronomie recentrée sur Paris |
| 4 | Naviguer vers Alger / Annaba | Couverts par la recherche et le panneau d’analyse (grille et modèles déjà testés en V1) ; la caméra Cesium se positionne sur le point recherché |
| 5 | Zoom et rotation | Molette : 221 km → 107 km → 51 km → 42 km ; rotation auto activée : longitude caméra +2,57° en 3 s, arrêt : 0,000° ; vitesse réglable (curseur visible) |
| 6 | Contrôles de caméra | Vue globale : 19 000 km, pitch −90° ; vue régionale : 442 km, pitch −68° ; oblique −40° ; verticale ; réinitialiser : retour à 221 km, pitch −76° ; plein écran activé (document.fullscreenElement) |
| 7 | Terrain 3D | ArcGISTiledElevationTerrainProvider actif ; désactivation → EllipsoidTerrainProvider ; réactivation OK ; relief alpin visible (Mont-Blanc) au zoom 42 km |
| 8 | Exagération 0,5× / 1× / 2× / 5× / 3× | `scene.verticalExaggeration` = 0.5, 3, 5 testés via presets ; libellé ×3.00 affiché ; partagé avec MapLibre |
| 9 | Altitude au point | Paris : 35 m (MNT) ; Chamonix-Mont-Blanc : 1 037 m (MNT) contre 1 041 m (élévation modèle), affichage « Relief MNT » |
| 10–12 | Nuages bas / moyens / hauts | Couches indépendantes : bas 66 volumes, hauts 4, moyens 0 à 13:00 (couverture < seuil, donnée réelle) ; seuil 8 % pour inclure les faibles couvertures ; nombre total recalculé à chaque heure (178 à 22:00, 103 depuis la vue nationale) |
| 13 | Valeurs météo associées | Nuages pilotés par cloud_cover_low/mid/high de la grille Open-Meteo à l’heure choisie ; légende et notes dans le panneau gauche |
| 14 | Animation temporelle des nuages | Déplacement de la timeline : nuages reconstruits à chaque pas (19:00 → 13:00 → 22:00 vérifiés) |
| 15–16 | Soleil (lever/coucher, heures) | Paris 26/12 : lever 08:45, coucher 16:56, jour 8 h 11, crépuscule civil 08:07→17:34 ; 13:00 : élévation 17,3°, azimut 182° ; 22:00 : élévation −47,2° (sous l’horizon) ; éclairage Cesium synchronisé |
| 17 | Phase lunaire | 26/12 : gibbeuse décroissante, 89–91 % éclairée, âge 17,6–18,0 j (SunCalc), icône de phase cohérente |
| 18 | Position de la lune | 22:00 Paris : azimut 83° E, élévation +15,3° (au-dessus de l’horizon), lever 20:10, coucher 10:4x |
| 19 | Clair de lune | 22:00 : `scene.light` = DirectionalLight, intensité 0,72 (fraction × hauteur) ; 19:00 lune sous l’horizon → SunLight ; désactivation de l’option → SunLight |
| 20 | Synchronisation timeline | Heure 19:00 → 13:00 → 22:00 : horloge Cesium, astronomie, éclairage, nuages et panneau mis à jour (vérifié par lecture de l’état Cesium) |
| 21 | Performances | Rendu à la demande, nuages sans doublons, terrain moins détaillé (SSE 4), pas de shadow map ; le navigateur de test logiciel (SwiftShader) reste lent sur les tuiles 3D, un GPU matériel est recommandé |
| 22 | Build Vercel | `pnpm lint` 0 problème, `pnpm typecheck` 0 erreur, `pnpm build` réussi (voir ci-dessous) |
| 23 | Atmosphère | Panneau « Atmosphère » visible (ciel + horizon, intensité, diffusion Rayleigh/Mie, teinte, effet d’horizon) ; valeurs par défaut 1,00 / 1,00 / 0,00 / 1,00 ; réglages appliqués aux propriétés Cesium de la scène |
| 24 | Éclairage | Panneau « Éclairage » : Soleil, Lune, Clair de lune, intensités solaire/lunaire/ambiante, contraste jour/nuit ; à 13:00 le soleil est au-dessus de l’horizon, à 19:00 sous l’horizon (soleil masqué dans le panneau astronomique) ; heure locale correcte (13:00 UTC+1 en décembre) |
| 25 | Qualité graphique | 3 modes présents dans le panneau gauche (Performance / Réaliste / Scientifique) avec description ; le mode pilote `maximumScreenSpaceError` et la densité des volumes |
| 26 | Nuages 3D — évolution | Volumes 3D visibles sur le globe à 13:00 (couverture réelle de la grille) ; la nuit (19:00) ils sont atténués par le facteur jour/lune ; reconstruction à chaque changement d’heure/couche ; dérive indicative désactivée par défaut |
| 27 | Profil — tracé | Clics sur le globe : 2 points tracés, ligne + sommets visibles sur le relief, 492,0 km entre 58,0093 N / 4,5590 E et 55,0429 N / 10,5194 E (distance haversine vérifiée) ; caméra toujours manipulable (glisser) |
| 28 | Profil — statistiques MNT | Validation : 420 points échantillonnés (niveau L10, 1 174 m d’espacement), altitudes réelles : min −1 m, max 83 m, moy. 14 m, D+ 587 m, D− 568 m, pente moy. +0,0 %, pente max +4,3 % (à 391,6 km) ; second tracé maritime 274,9 km : altitudes 0/−1 m, D+ 0 m, pente max −0,1 % (cohérent avec la mer, aucune valeur inventée) |
| 29 | Profil — curseur carte ↔ graphique | Survol du graphique à 68 % : curseur 322,9 km · 71 m · 56,0624 N / 8,4710 E, ligne verticale + point et marqueur blanc sur le globe au même endroit ; survol de la ligne 3D (mousemove à 920,396) : curseur 143,7 km · 0 m · 56,0099 N / 6,6138 E et curseur déplacé dans le graphique |
| 30 | Profil — exports | CSV : 12 305 octets, en-tête `distance_km,longitude,latitude,altitude_m`, première ligne `0.000,4.55903,58.00930,0.0` (420 lignes) ; PNG : 89 788 octets, signature PNG valide, nom `profil-topographique-10-492km.png` |
| 31 | Profil — effacer / fermer | « Effacer » vide le tracé et réinitialise le panneau ; la croix ferme l’outil, retire les entités 3D et réaffiche le panneau Soleil & lune |
| 32 | Bascule Immersif visible sur la carte | La pastille de mode de la carte 2D affiche désormais « 2D · Relief 3D · Immersif » (bouton avec icône globe, aria-label « Vue immersive (globe Cesium) ») en plus du menu Carte ; clic → vue immersive CesiumJS chargée |
| 33 | Mobile 390×844 — accès aux réglages | Panneau gauche masqué (md) ; bouton « Réglages » visible en haut à droite ; le tiroir s’ouvre et contient Vue immersive (Terrain 3D, exagération), Atmosphère, Éclairage, Nuages 3D, Qualité graphique (7 interrupteurs, 5 sections) ; « Rotation automatique » activée depuis le tiroir → bouton caméra en surbrillance et globe en rotation ; « Scientifique » sélectionnable ; fermeture par la croix (ou Échap) |
| 34 | Mobile 390×844 — Soleil & lune repliable | À l’ouverture, panneau replié par défaut (« Soleil −35,7° · Lune 89 % (gibbeuse décroissante) », aria-expanded=false) ; le bouton « Déployer Soleil & Lune » affiche tout le contenu (azimut/élévation, lever/coucher, crépuscule civil, trajectoire, lune) sans masquer tout le globe ; aria-expanded passe à true |
| 35 | Desktop 966×636 — non-régression | Panneau gauche toujours affiché (Vue immersive, Atmosphère, Éclairage…) ; bouton « Réglages » masqué (display:none, md:hidden) ; Soleil & lune déployé par défaut avec bouton « Réduire Soleil & Lune » ; tiroir mobile absent |

### Limites connues de la vue immersive

- **Nuages** : altitudes schématiques (convention d’affichage), pas des hauteurs observées ; couverture limitée à la zone de la grille météo chargée ; la « dérive » optionnelle (désactivée par défaut, curseur 0→1) est une approximation indicative (les volumes suivent le vent 10 m de la grille, ce n’est ni une vitesse observée ni une advection réaliste) ; pas de rendu volumétrique réaliste (approximation par volumes translucides texturés). La couche Température n’est pas drapée sur le globe immersif (elle reste disponible en 2D/Relief 3D et dans le panneau d’analyse) : le drapeau de température ajouté en SingleTileImageryProvider n’était pas assombri par l’éclairage Cesium et a été retiré pour ne pas afficher de couleurs diurnes la nuit.
- **Ombres portées** : les ombres dynamiques du relief (shadow maps Cesium) sont désactivées par défaut (option « Ombres portées » dans Éclairage) car elles sont coûteuses sur GPU logiciel ; l’éclairage jour/nuit et le relief ombré par le soleil restent actifs. Le rendu de test (SwiftShader) reste lent ; un GPU matériel est recommandé.
- **Atmosphère / éclairage** : les réglages sont des multiplicateurs visuels de propriétés Cesium (pas des mesures physiques d’éclairement) ; le « contraste » et l’« ambiant » sont des conventions d’affichage.
- **Clair de lune** : simulation d’éclairage (fraction éclairée × hauteur de la lune), pas une mesure physique d’éclairement.
- **Profil topographique** : altitudes issues du MNT ArcGIS World Elevation 3D (modèle numérique de surface, précision variable selon la zone, mer ≈ 0/−1 m) ; pas de correction de géoïde (altitudes orthométriques du service) ; échantillonnage limité à 360 points (espacement ≥ 100 m, jusqu’à 360 km puis jusqu’à ~667 m à 240 km avec le plafond) ; l’échantillonnage enchaîne les requêtes de tuiles (quelques secondes, plus long que le rendu 2D) ; pentes calculées entre échantillons successifs (bruit du MNT possible) ; aucun profil vertical d’atmosphère.
- **CesiumJS** : nécessite WebGL2 ; vue chargée uniquement côté client (premier affichage un peu plus long) ; les assets statiques (`public/cesium`) pèsent ~7,5 Mo ; aucun compte Cesium ion n’est requis (terrain ArcGIS public, attribution obligatoire).
- **Captures** : l’export PNG de la carte MapLibre 2D / relief ne couvre pas la vue immersive ; le profil topographique dispose de ses propres exports CSV et PNG (profil seul, pas une capture du globe).

### Sources et attributions ajoutées

- Relief 3D : ArcGIS World Elevation 3D — © Esri ; sources : Vantor, Airbus DS, USGS, NGA, NASA, CGIAR, GEBCO, N Robinson, NCEAS, NLS, OS, NMA, Geodatastyrelsen and the GIS User Community (affichage dans la barre d’attribution de la vue immersive).
- Globe : CesiumJS (Apache 2.0). Éphémérides : SunCalc v2 (BSD). Imagerie : © IGN – Géoplateforme (Licence Ouverte).
- Aucune variable d’environnement n’est nécessaire pour cette version ; le fichier `.env.example` n’est donc pas requis.
