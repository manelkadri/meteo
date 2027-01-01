import { APP_NAME } from '@/shared/app'

/**
 * Every word of the interface, in French. The other languages follow the shape of this one: a text that is missing
 * there does not compile. Values arrive already written by `createFormats`.
 */
export const fr = {
  description:
    'Carte météo par couches : température, vent, nuages, pluie et humidité heure par heure, en 2D, en relief et sur un globe 3D, avec comparaison de quatre modèles de prévision.',

  /** Words that `createFormats` puts in the values. */
  values: {
    cardinals: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
    percent: '\u00a0%',
    perHour: 'par heure',
    hour: (hour: number) => `${hour}\u00a0h`,
    duration: (hours: number, minutes: string) => `${hours} h ${minutes}`,
    today: 'Aujourd’hui',
    tomorrow: 'Demain',
    steps: ['Aucun', 'Faible', 'Modéré', 'Élevé', 'Très élevé'],
  },

  retry: 'Réessayer',
  detail: (reason: string) => `Détail : ${reason}`,
  moreAbout: (label: string) => `En savoir plus : ${label}`,
  /** Most places would need another word than "de": "du Royaume-Uni", "d’Égypte". */
  timeOf: (place: string) => (place === 'Paris' ? 'heure de Paris' : `heure locale : ${place}`),

  errors: {
    offline: 'Connexion au serveur impossible. Vérifiez votre accès à Internet.',
    network: 'La source de données est injoignable.',
    timeout: 'La source met trop de temps à répondre.',
    http: 'La source a répondu par une erreur. Réessayez dans un moment.',
    'quota-minute': 'Limite de requêtes par minute atteinte. Réessayez dans une minute.',
    'quota-hour': 'Limite de requêtes par heure atteinte. Réessayez dans une heure au plus.',
    'quota-day': 'Limite de requêtes par jour atteinte. Réessayez demain.',
    quota: 'Limite de requêtes atteinte. Réessayez plus tard.',
    unavailable: 'Aucune donnée météo pour cet endroit.',
    parse: 'Réponse illisible de la source.',
    invalid: 'Demande refusée par le serveur.',
    unknown: 'Erreur inconnue.',
  },

  modes: { '2d': '2D', '3d': 'Relief', immersive: 'Globe' },

  toolbar: {
    view: 'Vue',
    showLayers: 'Afficher les couches',
    hideLayers: 'Masquer les couches',
    showAnalysis: 'Afficher l’analyse du lieu',
    hideAnalysis: 'Masquer l’analyse du lieu',
    export: 'Exporter',
    exportTitle: 'Enregistrer la carte en image',
    language: 'Langue',
    darkMode: 'Passer en mode sombre',
    lightMode: 'Passer en mode clair',
  },

  search: {
    label: 'Rechercher un lieu',
    clear: 'Effacer la recherche',
    results: 'Lieux trouvés',
    running: 'Recherche en cours',
    none: 'Aucun lieu trouvé.',
  },

  views: {
    button: 'Vues',
    title: 'Enregistrer cette vue ou en retrouver une',
    save: 'Enregistrer cette vue',
    submit: 'Enregistrer',
    name: 'Nom de la vue',
    numbered: (number: number) => `Vue ${number}`,
    privacy: 'Zone, couches, modèle, lieu et heure sont gardés dans ce navigateur, nulle part ailleurs.',
    list: 'Vues enregistrées',
    now: 'à l’heure actuelle',
    remove: (name: string) => `Supprimer la vue ${name}`,
    refused: 'Le navigateur a refusé d’enregistrer la vue.',
    expired: 'L’heure de cette vue est passée : voici l’heure actuelle.',
  },

  notices: {
    mapNotReady: 'La carte n’est pas encore chargée.',
    exported: 'Image enregistrée dans les téléchargements.',
    exportRefused: 'Export impossible : le navigateur a bloqué la capture de la carte.',
    profileExportFailed: 'Export du profil impossible.',
    reliefGestures:
      'Pavé tactile : glissez deux doigts pour incliner ou tourner la vue, pincez pour zoomer. Souris : bouton droit.',
    noTerrain: 'Relief indisponible : le globe reste lisse.',
  },

  loading: {
    map: 'Chargement de la carte',
    globe: 'Chargement du globe',
    forecast: 'Chargement des prévisions',
    layers: (names: string) => `Chargement : ${names}`,
    clouds: 'Chargement des nuages vus par satellite',
    lightning: 'Chargement des éclairs vus par satellite',
    place: 'Chargement des prévisions du point',
    models: 'Interrogation des quatre modèles',
    air: 'Chargement de la qualité de l’air',
    sea: 'Chargement des prévisions de la mer',
    rivers: 'Chargement du débit des rivières',
    warnings: 'Chargement de la vigilance',
    altitudes: (length: string) => `Lecture des altitudes sur ${length}`,
  },

  map: {
    main: 'Carte',
    region: 'Carte météo',
    globeRegion: 'Globe météo',
    controls: 'Contrôles de la carte',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    home: 'Revenir sur la France',
    enterFullscreen: 'Plein écran',
    leaveFullscreen: 'Quitter le plein écran',
    tiltUp: 'Incliner vers l’horizon',
    tiltDown: 'Redresser vers le sol',
    wholeEarth: 'Voir la Terre entière',
    toggleTilt: 'Incliner ou redresser la vue',
    legend: 'Légende',
    windAt: (height: string) => `Vent à ${height}`,
    clouds: 'Nuages',
    credits: ({ source, basemap, satelliteYear, air, sea, warnings }: {
      source: string
      /** Null on the globe, which has its own images. */
      basemap: string | null
      satelliteYear: number | null
      air: boolean
      sea: boolean
      warnings: { france: boolean; world: boolean }
    }) =>
      [
        `Données Open-Meteo, ${source}${air ? ', Copernicus CAMS' : ''}${sea ? ', Copernicus Marine' : ''} (CC BY 4.0)`,
        satelliteYear && `données Meteosat EUMETSAT modifiées ${satelliteYear} (CC BY 4.0)`,
        warnings.france && 'vigilance Météo-France (Licence Ouverte)',
        warnings.world && 'alertes des services météo nationaux via l’OMM',
        `© IGN, ${basemap === 'osm' ? 'OpenFreeMap, © OpenMapTiles, ' : ''}© OpenStreetMap, © Mapterhorn`,
      ]
        .filter(Boolean)
        .join(', '),
  },

  origins: {
    cloudsLoading: 'Image satellite en cours de chargement',
    cloudsForecast: 'Nuages prévus, forme dessinée',
    cloudsSeen: (time: string) => `Nuages observés par satellite à ${time}`,
    lightningLoading: 'Éclairs en cours de chargement',
    lightningNone: 'Éclairs : aucune image pour cette heure',
    lightningSeen: (from: string, to: string) => `Éclairs vus par satellite de ${from} à ${to}`,
    lightningAbsent: (from: string, to: string) => `Aucun éclair vu par satellite de ${from} à ${to}`,
  },

  failures: {
    page: 'La page ne peut pas s’afficher',
    notFound: 'Cette page n’existe pas',
    openMap: 'Ouvrir la carte',
    map: 'La carte ne peut pas s’afficher',
    mapMessage: 'Une erreur est survenue. Si réessayer ne suffit pas, mettez le navigateur à jour.',
    globe: 'Le globe ne peut pas s’afficher',
    globeMessage: 'Une erreur est survenue. La carte 2D et le relief restent disponibles.',
    webgl:
      'Ce navigateur refuse WebGL 2, nécessaire à l’affichage. Si réessayer ne suffit pas, activez l’accélération graphique dans ses réglages, puis fermez-le et rouvrez-le.',
    cardLost: 'la carte graphique a cessé de répondre.',
    zoneOutdated: 'Cette zone n’est pas à jour',
    forecast: 'Prévisions indisponibles',
    uncovered: (model: string) =>
      `Le modèle ${model} s’arrête avant cette heure. Choisissez un autre modèle ou une heure plus proche.`,
    place: 'Prévisions du point indisponibles',
    models: 'Comparaison indisponible',
    air: 'Qualité de l’air indisponible',
    sea: 'Prévisions de la mer indisponibles',
    rivers: 'Débit des rivières indisponible',
    warnings: 'Vigilance indisponible',
  },

  /** Official warnings: Météo-France in France, the other weather services elsewhere. */
  alerts: {
    title: 'Vigilance',
    heading: (country: string) => `Vigilance : ${country}`,
    button: (count: number) => (count > 0 ? `Vigilance météo, alertes en cours : ${count}` : 'Vigilance météo'),
    close: 'Fermer',
    levels: { 2: 'Jaune', 3: 'Orange', 4: 'Rouge' },
    hazards: {
      wind: 'vent violent',
      rain: 'pluie et inondation',
      storm: 'orages',
      flood: 'crues',
      snow: 'neige et verglas',
      heat: 'canicule',
      cold: 'grand froid',
      avalanche: 'avalanches',
      waves: 'vagues et submersion',
      cyclone: 'cyclone',
      tornado: 'tornades',
      tsunami: 'tsunami',
      landslide: 'glissement de terrain',
      fire: 'risque de feu',
      dust: 'tempête de sable ou de poussière',
      fog: 'brouillard',
      air: 'air pollué',
      dryness: 'air très sec',
      road: 'conduite difficile',
      other: 'autre danger',
    },
    /** Followed by the words of the service, which cannot be translated. */
    otherNamed: (words: string) => `autre danger (« ${words} »)`,
    storm: (name: string) => `Tempête ${name}`,
    line: (level: string, hazards: string) => `Vigilance ${level.toLowerCase()} : ${hazards}`,
    later: (hazard: string, start: string) => `${hazard} dès ${start}`,
    until: (end: string) => `jusqu’au ${end}`,
    between: (start: string, end: string) => `du ${start} au ${end}`,
    since: (start: string) => `depuis le ${start}, fin non précisée`,
    departments: (count: number) => `${count} départements`,
    zones: (count: number, more: boolean) => `${more ? 'Plus de ' : ''}${count} zones`,
    yellow: (count: number) => `En jaune seulement : ${count} département${count > 1 ? 's' : ''}.`,
    none: 'Aucune alerte orange ou rouge, en cours ou à venir.',
    noneShort: 'Aucune',
    place: (department: string) => `Département : ${department}`,
    nonePlace: (place: string) => `${place} : aucune vigilance, en cours ou à venir.`,
    vague: 'Ce pays a aussi des alertes sans contour précis : elles sont dans la cloche, en haut.',
    overseas: 'Le bulletin de Météo-France utilisé ici ne couvre pas l’outre-mer. Voyez le site officiel.',
    unshared: (country: string) =>
      `${country} : ce pays ne partage pas ses alertes avec l’Organisation météorologique mondiale. Impossible de savoir s’il y en a : voyez son service météo.`,
    atSea: 'La carte est centrée sur la mer. Amenez-la sur un pays pour voir ses alertes.',
    noneAtSea:
      'Aucune alerte connue ici. Tous les pays ne partagent pas leurs alertes en mer, et la France n’en fait pas partie : lisez le bulletin marin officiel.',
    elsewhere: (count: number) => `Ailleurs dans le monde : ${count} pays`,
    unknown: 'Impossible de savoir s’il y a des alertes en ce moment.',
    issued: (time: string, end: string) => `France métropolitaine, bulletin du ${time}, valable jusqu’au ${end}.`,
    relayed: (service: string, time: string, zone: string) =>
      `Alertes et noms des zones : ${service}. Reçues par l’Organisation météorologique mondiale, lues à ${time} (${zone}).`,
    anyService: 'service météo national',
    officialMap: 'Carte et conseils officiels',
    officialSite: 'Site officiel',
  },

  status: {
    hint: 'Cliquez sur la carte pour analyser un point',
    point: (coordinates: string) => `Point : ${coordinates}`,
    zoom: (level: string) => `Zoom ${level}`,
    grid: (cols: number, rows: number, step: string) => `Grille ${cols} × ${rows} points, tous les ${step}`,
    received: (time: string) => `Open-Meteo, reçu à ${time}`,
  },

  timeline: {
    bar: 'Barre du temps',
    play: 'Lire heure par heure',
    stop: 'Arrêter la lecture',
    now: 'Maintenant',
    hour: 'Heure de la prévision',
    timeZone: (name: string) => `Fuseau horaire : ${name}`,
    noForecast: 'Pas de prévision',
    loading: 'Chargement',
    sunrise: 'Lever du soleil',
    sunset: 'Coucher du soleil',
  },

  layers: {
    vigilance: {
      name: 'Vigilance',
      summary:
        'Zones que les services météo officiels mettent en orange ou en rouge : Météo-France en France, et ceux de plus de cent autres pays. Une alerte du soir se voit dès le matin, et disparaît une fois finie. La cloche en haut dit pourquoi.',
    },
    temperature: {
      name: 'Température',
      summary:
        'Température de l’air à 2 m du sol. Passez la souris sur la carte pour la lire en chiffres : c’est une estimation entre deux points de la prévision. Cliquez pour avoir celle du lieu.',
    },
    wind: {
      name: 'Vent',
      summary: 'Vitesse et direction du vent. La flèche pointe là où il va. Plus elle est grande et foncée, plus il est fort.',
    },
    gusts: {
      name: 'Rafales',
      summary:
        'Coup de vent le plus fort de l’heure, à 10 m du sol. À partir de 60 km/h, des branches peuvent casser. Les chevrons grandissent avec lui, de l’orange au violet.',
    },
    waves: {
      name: 'Vagues',
      summary:
        'Hauteur des vagues en mer, du creux à la crête. C’est la moyenne des plus hautes : de temps en temps, une vague en fait presque le double. Les crêtes sont tournées vers là où vont les vagues, et grandissent avec elles. Rien sur les lacs.',
    },
    'wind-particles': {
      name: 'Vent animé',
      summary: 'Le même vent, en mouvement : les lignes avancent avec lui, plus épaisses et plus foncées quand il est fort.',
    },
    'clouds-high': {
      name: 'Nuages hauts',
      summary:
        'Voiles fins et blancs (cirrus), au-dessus de 8 km. Le soleil passe à travers. À 100 %, ils couvrent tout le ciel. Vus par satellite jusqu’à maintenant, dessinés d’après la prévision ensuite.',
    },
    'clouds-mid': {
      name: 'Nuages moyens',
      summary:
        'Couche grise ou petits moutons (altostratus, altocumulus), entre 3 et 8 km. Ils voilent ou cachent le soleil. À 100 %, ils couvrent tout le ciel. Le satellite ne montre que ceux que rien ne cache au-dessus.',
    },
    'clouds-low': {
      name: 'Nuages bas',
      summary:
        'Ciel gris, gros nuages ou brouillard (stratus, cumulus), sous 3 km. Ils cachent le soleil et les sommets, et peuvent donner de la pluie. À 100 %, ils couvrent tout le ciel. Le satellite ne montre que ceux que rien ne cache au-dessus.',
    },
    rain: {
      name: 'Pluie',
      summary:
        'Eau tombée dans l’heure, y compris la neige une fois fondue. 1 mm, c’est un litre par mètre carré. Les traits grandissent avec l’intensité, du bleu au rose.',
    },
    snow: {
      name: 'Neige',
      summary:
        'Neige fraîche tombée dans l’heure. Les flocons grandissent avec elle. L’épaisseur au sol est dans l’analyse d’un lieu.',
    },
    'storm-risk': {
      name: 'Risque d’orage',
      summary:
        'Énergie que l’air peut donner à un orage (CAPE). Faible sous 500 J/kg, forte au-delà de 1500. Il faut aussi un déclencheur : c’est un risque, pas un orage annoncé.',
    },
    lightning: {
      name: 'Éclairs',
      summary:
        'Éclairs vus par le satellite Meteosat dans l’heure qui précède, de jour comme de nuit. Le symbole grandit avec leur nombre.',
    },
    visibility: {
      name: 'Visibilité',
      summary:
        'Distance jusqu’où l’on voit. Sous 1 km, c’est du brouillard. Le signe du brouillard grandit quand elle baisse, et disparaît au-delà de 10 km.',
    },
    'freezing-level': {
      name: 'Altitude du 0 °C',
      summary:
        'Hauteur à partir de laquelle il gèle, écrite en mètres sur chaque ligne. La neige tient d’habitude quelques centaines de mètres plus bas.',
    },
    pressure: {
      name: 'Pression',
      summary:
        'Lignes d’égale pression, ramenée au niveau de la mer. Le vent les suit à peu près, et souffle fort là où elles se serrent.',
    },
    humidity: {
      name: 'Humidité',
      summary:
        'Part de vapeur d’eau dans l’air à 2 m. Les points grossissent avec elle. Proche de 100 %, rosée et brouillard sont possibles.',
    },
    'air-quality': {
      name: 'Qualité de l’air',
      summary:
        'Indice européen, de 0 (air pur, en vert) à plus de 100 (violet). Il suit le polluant le plus gênant de l’heure. Au-delà de 60, l’air est mauvais. Prévu cinq jours à l’avance.',
    },
    uv: {
      name: 'Indice UV',
      summary:
        'Force du soleil sur la peau, de 0 à plus de 10. Protégez-vous à partir de 3. Rien la nuit, et presque rien en hiver. Prévu cinq jours à l’avance.',
    },
    pollen: {
      name: 'Pollens',
      summary:
        'Le plus gênant de six pollens : aulne, bouleau, graminées, armoise, olivier, ambroisie. Presque rien en hiver. En Europe seulement, prévu quatre jours à l’avance. Le détail est dans l’analyse d’un lieu.',
    },
  },

  /** Sets of layers shown in one click. */
  presets: {
    label: 'Suggestions',
    custom: 'Votre choix',
    list: {
      essential: {
        name: 'L’essentiel',
        summary: 'Le temps qu’il fait d’un coup d’œil : chaud ou froid, d’où vient le vent, et s’il y a des nuages.',
      },
      storm: {
        name: 'Tempête',
        summary:
          'Où le vent souffle le plus fort et où il pleut. Les lignes de pression se serrent autour de la tempête : c’est là que le vent est le plus violent.',
      },
      thunder: {
        name: 'Orages',
        summary:
          'Les éclairs déjà vus par satellite, et les endroits où un orage peut se former dans les heures à venir.',
      },
      rain: {
        name: 'Pluie et nuages',
        summary: 'Où il pleut, et les nuages à chaque hauteur. Utile pour savoir quand sortir ou quand le ciel se dégage.',
      },
      mountain: {
        name: 'Montagne et neige',
        summary: 'Neige qui tombe, altitude à partir de laquelle il gèle, rafales et température. À voir avant une sortie.',
      },
      seaside: {
        name: 'Bord de mer',
        summary: 'Vagues, vent, pluie et température. Pour la plage, le surf ou une balade sur la côte. Ce n’est pas un bulletin marin.',
      },
      road: {
        name: 'Sur la route',
        summary:
          'Brouillard, pluie, neige et température. Près de 0 °C, la route peut geler : vérifiez aussi l’état du trafic.',
      },
      health: {
        name: 'Air et santé',
        summary: 'Qualité de l’air, force du soleil et pollens. Pour le sport dehors, les enfants et les allergies.',
      },
    },
  },

  windHeights: {
    '10m': '10 m du sol',
    '925hPa': '750 m d’altitude',
    '850hPa': '1500 m d’altitude',
    '700hPa': '3000 m d’altitude',
    '500hPa': '5500 m d’altitude',
    '300hPa': '9000 m d’altitude',
  },

  basemaps: {
    'plan-ign': { name: 'Plan IGN', short: 'Plan IGN' },
    osm: { name: 'OpenStreetMap', short: 'OSM' },
    ortho: { name: 'Photo aérienne', short: 'Photo' },
  },

  models: {
    best_match: {
      name: 'Automatique',
      origin:
        'Le plus précis de chaque lieu. En France et autour, AROME de Météo-France (1,5 km) pendant deux jours. Ensuite et ailleurs, le modèle mondial du centre européen (9 km).',
    },
    meteofrance_seamless: { name: 'AROME et ARPEGE', origin: 'Météo-France, 1,5 à 25 km, 4 jours' },
    icon_seamless: { name: 'ICON', origin: 'DWD, Allemagne, 2 à 11 km, 7 jours' },
    ecmwf_ifs025: { name: 'IFS', origin: 'ECMWF, Europe, 25 km, 7 jours' },
    gfs_seamless: { name: 'GFS', origin: 'NOAA, États-Unis, 13 à 25 km, 7 jours' },
  },

  panel: {
    label: 'Couches et réglages',
    layers: 'Couches',
    layersInfo:
      'Cochez une couche pour la voir sur la carte. Les chiffres sont ceux du lieu choisi, ou la moyenne de la zone affichée. Une couche cache celles qui sont plus bas : glissez la poignée d’une couche ou d’une famille pour changer l’ordre, qui est gardé dans ce navigateur. Les suggestions cochent plusieurs couches d’un coup et ouvrent leurs familles.',
    clouds: 'Nuages',
    globeOnlyClouds: 'Le globe ne dessine que les nuages. Les autres couches se voient en 2D et en relief.',
    chosenPlace: 'Point choisi',
    zoneMean: 'Moyenne de la zone',
    show: (name: string) => `Afficher la couche ${name}`,
    move: (name: string) => `Déplacer la couche ${name} (flèches haut et bas)`,
    moveFamily: (name: string) => `Déplacer la famille ${name} et ses couches (flèches haut et bas)`,
    moveHint: 'Glisser pour changer l’ordre',
    families: {
      atmosphere: 'Atmosphère',
      sea: 'Mer',
      storms: 'Orages',
      environment: 'Environnement',
      clouds: 'Nuages et visibilité',
      precipitation: 'Précipitations',
      temperature: 'Température et humidité',
    },
    shownOf: (shown: number, total: number) => `${shown} sur ${total} sur la carte`,
    height: 'Hauteur',
    windHeight: 'Hauteur du vent',
    opacity: 'Opacité',
    speed: 'Vitesse',
    density: 'Densité',
    reducedMotion: (wind: string) =>
      `Votre système demande de réduire les animations : le vent animé n’est pas dessiné. Utilisez « ${wind} ».`,
    notGiven: (model: string) => `Le modèle ${model} ne donne pas cette information. Choisissez-en un autre.`,
    noLightning: (stormRisk: string) =>
      `Le satellite ne voit pas les heures à venir, ni l’Amérique et l’Asie. Pour la suite, cochez « ${stormRisk} ».`,
    nothingHere: 'Rien à dessiner à cette heure dans la zone affichée.',
    noAir:
      'Pas de valeur ici à cette heure. La qualité de l’air et l’UV sont prévus cinq jours à l’avance, les pollens quatre, en Europe seulement.',
    noSea: 'Pas de mer ici, ou pas de prévision de vagues à cette heure.',
    noBulletin: 'Le bulletin va d’aujourd’hui à demain soir : il ne dit rien de cette heure.',
    noZone: 'Aucune zone en orange ou en rouge ici pour cette heure. La cloche dit si le pays partage ses alertes.',
    model: 'Modèle de prévision',
    modelInfo:
      'Un modèle est un programme qui calcule le temps à venir. Chaque service météo a le sien, plus ou moins précis, et qui va plus ou moins loin. Automatique prend le meilleur de chaque lieu.',
    relief: 'Relief',
    exaggeration: 'Exagération verticale',
    exaggerationInfo: 'Étire les montagnes en hauteur pour mieux voir le relief. À « Réelle », les altitudes sont les vraies.',
    actualHeight: 'Réelle',
    hillshade: 'Ombrage par le soleil',
    basemap: 'Fond de carte',
    basemapReplaced: 'Le Plan IGN n’est pas détaillé ici : OpenStreetMap le remplace.',
    reset: 'Tout réinitialiser',
  },

  scene: {
    clouds: 'Nuages en volume',
    size: 'Taille',
    drift: 'Dérive avec le vent',
    driftStopped: 'Arrêtée',
    cloudsSeen: 'Forme et altitude mesurées par le satellite. Ces réglages servent aux nuages dessinés des heures à venir.',
    cloudsDrawn: (low: string, mid: string, high: string) =>
      `Altitudes schématiques : ${low}, ${mid} et ${high}. La dérive suit le vent à 10 m, elle est indicative.`,
    relief: 'Relief',
    terrain: 'Terrain en 3D',
    light: 'Lumière',
    sun: 'Soleil visible',
    moon: 'Lune visible',
    shadows: 'Ombres portées du relief',
    shadowsHint: 'Demande une bonne carte graphique',
    sunlight: 'Lumière du soleil',
    moonlight: 'Clair de lune (simulé)',
    ambient: 'Lumière ambiante',
    atmosphere: 'Atmosphère',
    sky: 'Ciel et horizon',
    skyBrightness: 'Luminosité du ciel',
    haze: 'Brume',
    halo: 'Halo à l’horizon',
    hue: 'Teinte du ciel',
    naturalHue: 'Naturelle',
    rotation: 'Rotation',
    autoRotate: 'Rotation automatique',
    speed: 'Vitesse',
    rotationNote: 'Les nuages de la nouvelle zone se chargent à l’arrêt de la rotation.',
    quality: 'Qualité d’affichage',
    qualities: {
      performance: { label: 'Rapide', hint: 'Relief moins détaillé et nuages allégés, pour les machines modestes.' },
      realistic: { label: 'Équilibrée', hint: 'Bon compromis entre le détail et la fluidité.' },
      scientific: {
        label: 'Fine',
        hint: 'Relief le plus détaillé et nuages pleins. Demande une bonne carte graphique.',
      },
    },
  },

  astronomy: {
    title: 'Soleil et lune',
    fold: 'Réduire le panneau',
    unfold: 'Déplier le panneau',
    short: (sunAltitude: string, moonShare: string) => `Soleil à ${sunAltitude}, lune éclairée à ${moonShare}`,
    sun: 'Soleil',
    moon: 'Lune',
    rise: 'Lever',
    set: 'Coucher',
    dayLength: 'Durée du jour',
    sunCourse: 'Course du soleil',
    above: (angle: string) => `${angle} au-dessus de l’horizon`,
    below: (angle: string) => `${angle} sous l’horizon`,
    azimuth: (angle: string) => `Azimut ${angle}`,
    fromTo: (from: string, to: string) => `${from} à ${to}`,
    civil: 'Crépuscule civil',
    civilInfo: 'De l’aube au soir, tant que le soleil est à moins de 6° sous l’horizon. On y voit encore sans lampe.',
    nautical: 'Crépuscule nautique',
    nauticalInfo:
      'Tant que le soleil est à moins de 12° sous l’horizon. On distingue encore la ligne d’horizon, mais une lampe est utile.',
    astronomical: 'Crépuscule astronomique',
    astronomicalInfo:
      'Tant que le soleil est à moins de 18° sous l’horizon. En dehors de ces heures, la nuit est complète : le bon moment pour les étoiles.',
    moonDetail: (share: string, days: string) => `Éclairée à ${share}, ${days} jours`,
    alwaysUp: 'Au-dessus de l’horizon toute la journée.',
    alwaysDown: 'Sous l’horizon toute la journée.',
    phases: [
      'Nouvelle lune',
      'Premier croissant',
      'Premier quartier',
      'Gibbeuse croissante',
      'Pleine lune',
      'Gibbeuse décroissante',
      'Dernier quartier',
      'Dernier croissant',
    ],
  },

  profile: {
    title: 'Profil topographique',
    close: 'Fermer le profil',
    failed: 'Profil indisponible',
    reasons: {
      noTerrain: 'Le modèle d’altitude n’est pas disponible.',
      noAltitude: 'Aucune altitude connue le long de ce tracé.',
      unreadable: 'Les altitudes n’ont pas pu être lues. Vérifiez votre connexion.',
    },
    clearLine: 'Effacer le tracé',
    clear: 'Effacer',
    hint: 'Cliquez sur le globe pour poser les points du tracé, deux au minimum. Double-cliquez pour terminer.',
    point: (number: number) => `Point ${number}`,
    compute: 'Calculer le profil',
    distance: 'Distance',
    lowest: 'Minimum',
    highest: 'Maximum',
    mean: 'Moyenne',
    ascent: 'Montée',
    descent: 'Descente',
    meanSlope: 'Pente moyenne',
    maxSlope: 'Pente max.',
    note: (spacing: string, distance: string) =>
      `Altitudes réelles, un point tous les ${spacing}. Pente la plus forte à ${distance} du départ.`,
    csv: 'Exporter en CSV',
    png: 'Exporter en PNG',
    readHint: 'Survolez la courbe ou le tracé pour lire l’altitude.',
    chart: (lowest: string, highest: string) =>
      `Altitude le long du tracé, de ${lowest} à ${highest}. L’export CSV donne toutes les valeurs.`,
    fileName: 'profil-topographique',
    imagePoints: (distance: string, count: number, spacing: string) => `${distance}, ${count} points tous les ${spacing}`,
    imageSlopes: (ascent: string, descent: string, mean: string, steepest: string, at: string) =>
      `Dénivelé positif ${ascent}, négatif ${descent}. Pente moyenne ${mean}, la plus forte ${steepest} à ${at}.`,
    imageCredits: `Altitudes © Mapterhorn, sans exagération. ${APP_NAME}.`,
  },

  analysis: {
    label: 'Analyse du point',
    tabsLabel: 'Analyse',
    tabs: {
      hourly: 'Heures',
      night: 'Nuit',
      vertical: 'Altitude',
      models: 'Modèles',
      sea: 'Mer',
      environment: 'Environnement',
    },
    removePlace: 'Retirer ce lieu de la carte',
    searchingPlace: 'Recherche du lieu',
    unnamed: 'Point sans nom',
    atSea: 'En mer',
    noArea: 'Nom du lieu indisponible',
    outside: 'Hors des communes connues',
    altitude: (value: string) => `altitude ${value}`,
  },

  conditions: {
    label: 'Conditions à l’heure choisie',
    felt: 'Ressenti',
    feltInfo: 'Température que ressent la peau, avec le vent, l’humidité et le soleil.',
    model: (name: string) => `Modèle ${name}`,
    wind: 'Vent',
    gusts: 'Rafales',
    rain: 'Pluie',
    probability: 'Probabilité',
    probabilityInfo: 'Chance qu’il tombe plus de 0,1 mm de pluie dans l’heure.',
    snow: 'Neige',
    snowDepth: 'Neige au sol',
    clouds: 'Nuages',
    pressure: 'Pression',
    pressureInfo:
      'Poids de l’air, ramené au niveau de la mer : 1013 hPa en moyenne. Quand elle baisse vite, le temps se dégrade souvent.',
    humidity: 'Humidité',
    dewPoint: 'Point de rosée',
    dewPointInfo:
      'Température à laquelle l’eau de l’air se dépose en gouttes. Plus elle est proche de celle de l’air, plus la rosée et le brouillard sont probables.',
    air: 'Air',
    airInfo:
      'Indice européen de qualité de l’air. Jusqu’à 20, l’air est bon. Au-delà de 60, il est mauvais. Le détail est dans l’onglet Environnement.',
    uv: 'Indice UV',
    uvInfo: 'Force du soleil sur la peau, de 0 à plus de 10. Protégez-vous à partir de 3.',
    visibility: 'Visibilité',
    freezing: '0 °C à',
    freezingInfo: 'Altitude à partir de laquelle il gèle. La neige tient d’habitude quelques centaines de mètres plus bas.',
    storm: 'Orage',
    stormInfo:
      'Énergie que l’air peut donner à un orage (CAPE). Faible sous 500 J/kg, forte au-delà de 1500. C’est un risque, pas un orage annoncé.',
    pollen: 'Pollens',
    pollenInfo: 'Pollen le plus présent, en grains par m³ d’air. Les autres sont dans l’onglet Environnement.',
    noPollen: 'aucun',
  },

  /** Card on the map, beside the selected point. */
  card: {
    label: (place: string) => `Météo de ${place}`,
    next: 'Prochaines heures',
  },

  sky: {
    clear: 'Ciel dégagé',
    mostlyClear: 'Peu nuageux',
    partlyCloudy: 'Éclaircies',
    overcast: 'Couvert',
    fog: 'Brouillard',
    drizzle: 'Bruine',
    rain: 'Pluie',
    freezingRain: 'Pluie verglaçante',
    showers: 'Averses',
    snow: 'Neige',
    snowShowers: 'Averses de neige',
    thunderstorm: 'Orage',
    hail: 'Orage et grêle',
  },

  chart: {
    showTable: 'Voir en tableau',
    hideTable: 'Masquer le tableau',
    hour: 'Heure',
    description: (title: string) => `${title}, heure par heure. Les valeurs sont disponibles en tableau.`,
  },

  hourly: {
    variable: 'Variable du graphique',
    metrics: { temperature: 'Température', wind: 'Vent', rain: 'Pluie', clouds: 'Nuages' },
    temperature: 'Température',
    air: 'Air',
    felt: 'Ressentie',
    wind: 'Vent à 10 m',
    meanWind: 'Vent moyen',
    gusts: 'Rafales',
    rain: 'Pluie',
    snow: 'Neige',
    rainProbability: 'Probabilité de pluie',
    probability: 'Probabilité',
    clouds: 'Couverture nuageuse',
    low: 'Bas',
    mid: 'Moyens',
    high: 'Hauts',
    total: 'Total',
  },

  night: {
    none: 'La prévision de ce modèle ne couvre aucune nuit entière.',
    title: 'Nuits à la belle étoile',
    info: 'Chaque nuit part de 10 points et en perd selon la pluie, le vent, le froid, la rosée et l’orage, entre 20 h et 8 h. À partir de 8, c’est une bonne nuit. Sous 4, à éviter. Cliquez sur une nuit pour la voir sur la carte.',
    show: 'Voir l’heure la plus froide de cette nuit',
    range: (evening: string, morning: string) => `${evening} au ${morning}`,
    comfort: { good: 'Bonne nuit', fair: 'Nuit correcte', hard: 'Nuit difficile', avoid: 'À éviter' },
    period: 'De 20 h à 8 h',
    forecast: 'Prévu',
    points: 'Points',
    score: 'Note de bivouac',
    criteria: {
      rain: 'Pluie',
      gust: 'Rafale la plus forte',
      felt: 'Ressenti le plus froid',
      dewGap: 'Écart au point de rosée',
      storms: 'Énergie orageuse',
    },
    dewGapInfo:
      'Différence entre la température et le point de rosée. Près de 0, la tente et le matériel seront mouillés au matin.',
    stormsInfo: 'Énergie que l’air peut donner à un orage (CAPE). Faible sous 500 J/kg, forte au-delà de 1500.',
    dew: {
      unlikely: (frost: boolean) => `${frost ? 'Givre' : 'Rosée'} peu probable : l’air reste assez sec.`,
      possible: (frost: boolean) => `${frost ? 'Givre' : 'Rosée'} possible au plus froid de la nuit.`,
      likely: (frost: boolean) =>
        `${frost ? 'Givre' : 'Rosée'} probable, et brouillard possible : l’air est presque saturé.`,
    },
    sky: (clear: boolean, clouds: string, wind: string) =>
      `${
        clear
          ? 'Nuit claire et calme : la température chute fortement, surtout au fond des vallées.'
          : 'Pas de nuit claire et calme.'
      } Nuages ${clouds} et vent ${wind} en moyenne.`,
    lowest: (temperature: string, time: string) => `Minimum ${temperature} vers ${time}.`,
    disclaimer:
      'Note indicative. Elle ne connaît ni le terrain, ni votre matériel, ni les alertes officielles. Regardez la cloche de vigilance avant de partir.',
  },

  vertical: {
    title: 'Coupe verticale',
    info: 'L’air au-dessus du lieu, du sol à 9 km environ. Chaque colonne est une heure, chaque ligne une altitude. Le niveau en hPa est la pression à cette hauteur : elle baisse quand on monte.',
    description: 'Température, nuages et vent par altitude, heure par heure. Le tableau détaille l’heure choisie.',
    level: 'Niveau',
    altitude: 'Altitude',
    temperature: 'Temp.',
    wind: 'Vent',
    clouds: 'Nuages',
    key: 'Fond : température (°C). Voile blanc : nuages. Flèches : direction du vent.',
  },

  comparison: {
    variable: 'Variable comparée',
    variables: {
      temperature_2m: 'Température',
      wind_speed_10m: 'Vent',
      wind_direction_10m: 'Direction',
      precipitation: 'Pluie',
      cloud_cover: 'Nuages',
    },
    mean: 'Moyenne',
    failed: 'Erreur',
    absent: 'Absent',
    notCovered: 'Hors de la zone couverte par le modèle.',
    agreement: {
      single: 'Il faut au moins deux modèles pour calculer une moyenne et un écart.',
      circular: 'Moyenne circulaire des directions.',
      full: 'Les modèles sont d’accord.',
      partial: 'Les modèles sont partiellement d’accord.',
      none: 'Les modèles divergent : prévision incertaine.',
    },
    spreadTitle: 'Écart entre les modèles',
    info: 'Écart : différence entre le modèle le plus haut et le plus bas. Écart-type : distance habituelle à la moyenne. Plus ils sont petits, plus la prévision est sûre.',
    spread: (count: number, min: string, max: string, spread: string, deviation: string) =>
      `${count} modèles, de ${min} à ${max}. Écart ${spread}, écart-type ${deviation}.`,
    rainUnknown: 'Aucun modèle ne donne la pluie à cette heure.',
    rainNone: (count: number) => `Aucun des ${count} modèles ne prévoit de pluie à cette heure.`,
    rain: (wet: number, count: number, highest: string) =>
      `${wet} modèle${wet > 1 ? 's' : ''} sur ${count} prévoi${wet > 1 ? 'en' : ''}t de la pluie, au plus ${highest}.`,
  },

  /** Analysis of a place at sea or on the coast. */
  sea: {
    waves: 'Vagues',
    wavesInfo:
      'Hauteur du creux à la crête : la moyenne des vagues les plus hautes. De temps en temps, une vague en fait presque le double. La période est le temps entre deux vagues : plus elle est longue, plus elles ont de force.',
    /** From the calmest to the worst, on the scale of the World Meteorological Organization. */
    states: [
      'Mer calme',
      'Mer belle',
      'Mer peu agitée',
      'Mer agitée',
      'Mer forte',
      'Mer très forte',
      'Mer grosse',
      'Mer très grosse',
      'Mer énorme',
    ],
    height: 'Hauteur',
    period: 'Période',
    from: 'Viennent de',
    chart: 'Hauteur des vagues',
    swell: 'Houle',
    swellInfo:
      'Vagues nées d’un vent qui souffle au loin. Elles sont longues et régulières, et arrivent même sans vent : ce sont celles du surf.',
    water: 'Eau et courant',
    temperature: 'Température',
    current: (direction: string) => `Courant vers ${direction}`,
    level: 'Niveau',
    levelInfo:
      'Hauteur de la mer par rapport à un niveau moyen mondial, marée comprise. Elle dit si la mer monte ou descend, pas la hauteur d’eau dans un port.',
    tide: { up: 'La mer monte.', down: 'La mer descend.' },
    note: 'Calcul tous les 8 km environ : dans un port, une baie ou sur une plage, la mer peut être bien différente. Ne remplace ni les horaires des marées, ni le bulletin marin officiel. Ne vous en servez pas pour naviguer.',
  },

  environment: {
    noData: 'Pas de donnée',
    levels: ['Faible', 'Modéré', 'Élevé', 'Très élevé'],
    air: 'Qualité de l’air',
    airInfo: 'Indice européen, de 0 (air pur) à plus de 100. Il suit le polluant le plus gênant de l’heure.',
    airIndex: 'Indice européen :',
    airLevels: [
      { label: 'Bonne', advice: 'Profitez de l’extérieur sans précaution particulière.' },
      { label: 'Moyenne', advice: 'Qualité acceptable ; les personnes très sensibles peuvent être incommodées.' },
      { label: 'Dégradée', advice: 'Réduisez les efforts intenses prolongés si vous êtes sensible.' },
      { label: 'Mauvaise', advice: 'Limitez les activités physiques en plein air, surtout le soir en cas d’ozone.' },
      { label: 'Très mauvaise', advice: 'Évitez les efforts en extérieur ; aérez aux heures les moins polluées.' },
      { label: 'Extrêmement mauvaise', advice: 'Restez à l’intérieur.' },
    ],
    pollutants: {
      pm2_5: {
        label: 'PM2,5',
        info: 'Particules de moins de 2,5 millièmes de millimètre : fumées, chauffage au bois, moteurs. Elles vont au fond des poumons.',
      },
      pm10: {
        label: 'PM10',
        info: 'Particules de moins de 10 millièmes de millimètre : poussières, chantiers, sable du désert.',
      },
      nitrogen_dioxide: { label: 'NO₂', info: 'Dioxyde d’azote, surtout émis par les moteurs. Il irrite les bronches.' },
      ozone: {
        label: 'O₃',
        info: 'Ozone, formé quand le soleil chauffe l’air pollué. Il monte les après-midi d’été et irrite les yeux et la gorge.',
      },
      sulphur_dioxide: { label: 'SO₂', info: 'Dioxyde de soufre, émis par les usines, les navires et les volcans.' },
      carbon_monoxide: { label: 'CO', info: 'Monoxyde de carbone, émis par les feux et les moteurs. Toxique à forte dose.' },
    },
    uv: 'Indice UV',
    uvNow: 'À l’heure choisie :',
    uvDay: 'Indice UV de la journée',
    uvPeak: (value: string, time: string) => `Maximum du jour : ${value} à ${time}.`,
    uvLevels: [
      { label: 'Faible', advice: 'Aucune protection particulière n’est nécessaire.' },
      { label: 'Modéré', advice: 'Protection conseillée : crème solaire et casquette vers midi.' },
      { label: 'Élevé', advice: 'Protection nécessaire : crème solaire, lunettes, recherche d’ombre.' },
      { label: 'Très élevé', advice: 'Évitez le soleil entre 11 h et 16 h ; protection complète.' },
      { label: 'Extrême', advice: 'Restez à l’ombre ; exposition déconseillée.' },
    ],
    pollen: 'Pollens',
    pollenInfo:
      'En grains par m³ d’air. La couleur va de faible (vert) à très élevé (rouge), avec des seuils propres à chaque plante. Ils sont indicatifs.',
    pollenOutside: 'Les prévisions de pollens ne couvrent que l’Europe.',
    pollens: {
      grass_pollen: 'Graminées',
      birch_pollen: 'Bouleau',
      alder_pollen: 'Aulne',
      mugwort_pollen: 'Armoise',
      olive_pollen: 'Olivier',
      ragweed_pollen: 'Ambroisie',
    },
    rain: 'Pluie des 24 prochaines heures',
    rainInfo: 'Le cumul est la hauteur d’eau tombée. 1 mm, c’est un litre par mètre carré.',
    rainLevels: ['Temps sec', 'Pluie faible à modérée', 'Pluie soutenue possible', 'Fortes pluies possibles'],
    total24: 'Cumul 24 h',
    total12: 'Cumul 12 h',
    strongestHour: 'Heure la plus forte',
    rainNote: (probability: string, days: string) => `Probabilité maximale sur 12 h : ${probability}. Par jour : ${days}.`,
    feltAndWind: 'Ressenti et vent',
    felt: 'Ressenti',
    wind: (direction: string) => `Vent ${direction}`,
    gusts12: 'Rafales sur 12 h',
    feltRange: (from: string, to: string) => `Ressenti sur 12 h : de ${from} à ${to}.`,
    rivers: 'Débit des rivières',
    riversInfo:
      'Volume d’eau qui passe chaque seconde dans la rivière modélisée la plus proche. 1 m³/s, c’est 1000 litres par seconde.',
    noRiver: 'Aucun cours d’eau modélisé près de ce point.',
    peak: (day: string) => `Pic, ${day}`,
    trend: 'Sur 7 jours',
    trends: { up: 'en hausse', down: 'en baisse', flat: 'stable' },
    riversChart: 'Débit prévu sur sept jours',
    riverDay: (day: string, value: string, highest: string) => `${day} : ${value} (scénario haut ${highest})`,
    riversNote: 'Modèle GloFAS, maille de 5 km. Pour une alerte de crue, consultez Vigicrues.',
  },

  help: {
    button: 'Aide',
    title: 'Sources, méthodes et limites',
    close: 'Fermer l’aide',
    topics: [
      {
        title: 'Vigilance officielle',
        paragraphs: [
          'La cloche montre les alertes orange et rouge du pays au centre de la carte, puis celles des autres pays. Le chiffre est le nombre d’alertes du pays. La liste s’ouvre toute seule une fois par jour, et de nouveau quand une alerte nouvelle ou plus grave arrive. L’application vérifie toutes les cinq minutes, tant qu’elle est ouverte.',
          'En France métropolitaine, elles viennent de Météo-France, par département. Ailleurs, elles viennent des services météo nationaux, réunis par l’Organisation météorologique mondiale. Certains pays n’y participent pas : la cloche le dit, et ne dit jamais « aucune alerte » sans le savoir. L’outre-mer n’est pas couvert. En mer, seuls certains pays partagent leurs alertes, et la France n’en fait pas partie.',
          'La couche Vigilance donne à chaque zone sa couleur du jour choisi, comme la carte officielle française : une alerte du soir se voit dès le matin. Elle disparaît une fois finie. Le jaune n’est pas dessiné : il est dans l’onglet Environnement d’un lieu. Hors de France, orange veut dire danger sévère et rouge danger extrême, et les contours sont simplifiés.',
          'En cas de danger, suivez le site officiel et les consignes des autorités : ils font foi.',
        ],
      },
      {
        title: 'Prévisions affichées sur la carte',
        paragraphs: [
          'Prévisions horaires d’Open-Meteo sur sept jours. En mode automatique, la carte prend le modèle le plus fin de chaque lieu : en France et autour, AROME de Météo-France pendant deux jours, puis le modèle mondial du centre européen. Au-delà de trois ou quatre jours, retenez la tendance, pas l’heure exacte.',
          'Le service gratuit d’Open-Meteo a une limite par jour. Quand elle est atteinte, l’application lit les mêmes modèles dans les fichiers ouverts d’Open-Meteo : les chiffres restent les mêmes, seule la première ouverture d’une zone est plus longue. ICON et GFS n’ont pas ce relais : revenez alors au mode automatique.',
          'Le choix du modèle, sous la liste des couches, vaut pour la carte et pour l’analyse d’un lieu. Tous ne donnent pas tout : seuls le mode automatique et GFS ont la visibilité, et ni IFS ni AROME et ARPEGE n’ont l’altitude du 0 °C.',
          'La carte interroge une grille de points qui suit la zone affichée et se resserre avec le zoom. Entre les points, les couleurs sont interpolées : l’image est lissée, elle n’est pas plus précise que le modèle (1,5 à 2,5 km pour AROME).',
        ],
      },
      {
        title: 'Couches',
        paragraphs: [
          'Le (i) à côté de chaque couche dit ce qu’elle montre et comment la lire. Le même signe se trouve partout où un mot demande une explication.',
          'Les couches sont rangées par familles, qu’un clic ouvre ou ferme. Le chiffre dit combien de couches de la famille sont sur la carte. Glissez une poignée pour déplacer une couche dans sa famille, ou une famille avec toutes ses couches : ce qui est plus haut dans la liste couvre le reste sur la carte. Cet ordre est gardé dans ce navigateur.',
          'Les suggestions, au-dessus de la liste, cochent trois à cinq couches qui vont bien ensemble, ouvrent leurs familles et les surlignent un instant. Vous pouvez ensuite en ajouter ou en retirer.',
          'Avec une souris, une bulle suit le pointeur et donne la valeur des couches visibles. Le signe ≈ rappelle que la température y est une estimation entre deux points de la prévision, qui ne connaît pas le relief exact. Un clic donne la prévision du lieu.',
          'Le vent se lit à 10 m du sol ou en altitude, de 750 à 9000 m. Ces hauteurs sont arrondies : ce sont des niveaux de pression, qui montent et descendent un peu avec le temps qu’il fait.',
        ],
      },
      {
        title: 'Nuages observés et nuages prévus',
        paragraphs: [
          'Jusqu’à l’heure actuelle, les nuages sont ceux vus par le satellite Meteosat : photo le jour, chaleur la nuit, hauteur mesurée du sommet. Une image arrive environ 25 minutes après l’heure ronde. En attendant, la carte montre la précédente. L’heure de l’image est écrite en haut de la carte.',
          'Pour les heures à venir, aucune image n’existe : la quantité de nuages vient de la prévision, leur forme est dessinée. C’est aussi le cas là où Meteosat ne voit pas, comme en Amérique.',
          'Le satellite ne voit que le dessus. Un nuage bas caché sous un nuage haut n’apparaît pas, et les nuages hauts sont décalés d’une dizaine de kilomètres vers le nord. Les pourcentages de la liste restent ceux de la prévision.',
        ],
      },
      {
        title: 'Éclairs et risque d’orage',
        paragraphs: [
          'Les éclairs sont observés par Meteosat, jusqu’à maintenant, à 5 km près. Le satellite en manque quelques-uns, surtout les plus faibles. Il n’existe rien de tel pour les heures à venir.',
          'Le risque d’orage est une prévision : l’énergie disponible dans l’air. Aucune des deux couches n’est une alerte. Les alertes officielles sont dans la cloche, en haut.',
        ],
      },
      {
        title: 'Comparaison des modèles',
        paragraphs: [
          'Quatre services sont interrogés séparément : Météo-France (AROME et ARPEGE), le DWD allemand (ICON), le centre européen ECMWF (IFS) et la NOAA américaine (GFS). Chacun prend son modèle le plus fin là où il existe, puis son modèle mondial.',
          'La moyenne et l’écart n’utilisent que les modèles qui donnent une valeur, et demandent au moins deux modèles. Les directions de vent sont moyennées en vecteurs.',
        ],
      },
      {
        title: 'Note de bivouac',
        paragraphs: [
          'Elle part de 10 et perd des points selon la pluie, la rafale la plus forte, le ressenti le plus froid, la rosée et l’énergie orageuse entre 20 h et 8 h. Le tableau de l’onglet Nuit montre ce que chacun retire. Les seuils sont les nôtres : ce n’est pas une mesure officielle.',
          'Une nuit est dite claire et calme avec moins de 25 % de nuages et moins de 10 km/h de vent en moyenne.',
        ],
      },
      {
        title: 'Vues enregistrées',
        paragraphs: [
          'Le bouton Vues garde la zone, les couches, le modèle, le lieu et l’heure. Tout reste dans ce navigateur : effacer ses données efface aussi les vues.',
        ],
      },
      {
        title: 'Environnement',
        paragraphs: [
          'Qualité de l’air, UV et pollens viennent de Copernicus CAMS, sur la carte comme dans l’analyse d’un lieu. Le débit des rivières vient de GloFAS. Les seuils de couleur sont indicatifs : ils ne remplacent ni un avis médical, ni une vigilance officielle. Une valeur absente est affichée comme absente, jamais remplacée par zéro.',
        ],
      },
      {
        title: 'Mer',
        paragraphs: [
          'Vagues, température de l’eau et courants viennent de Copernicus Marine, sur la carte comme dans l’onglet Mer d’un lieu. Cet onglet n’apparaît que près de la mer. Les lacs ne sont pas couverts.',
          'Le calcul se fait tous les 8 km environ : il ne voit ni les digues, ni les petites baies, ni les bancs de sable. Il ne remplace ni les horaires des marées, ni le bulletin marin officiel, et ne sert pas à naviguer.',
        ],
      },
      {
        title: 'Fonds de carte',
        paragraphs: [
          'Le Plan IGN n’est détaillé qu’en France. Ailleurs, OpenStreetMap le remplace tout seul dès qu’on zoome, et il revient en France. Pour le garder quand même, recliquez dessus.',
          'Les noms d’OpenStreetMap suivent la langue choisie, en 2D et en relief. Ceux du Plan IGN font partie de l’image : ils restent en français. Sur le globe, OpenStreetMap écrit chaque nom dans la langue de son pays.',
        ],
      },
      {
        title: 'Relief et globe',
        paragraphs: [
          'En relief, glissez deux doigts sur le pavé tactile : vers le haut ou le bas pour incliner la vue, sur le côté pour la tourner. Pincez pour zoomer. À la souris, la molette zoome et le bouton droit incline et tourne.',
          'Le relief de la carte et du globe vient de Mapterhorn. À l’échelle × 1, les altitudes sont réelles.',
          'Le soleil de l’heure choisie éclaire les nuages. Ceux du satellite sont à leur hauteur mesurée, ceux de la prévision à une hauteur schématique (1,4, 4,8 et 9 km). En 2D, ils restent transparents pour laisser lire la carte.',
          'Sur le globe, le soleil et la lune sont à leur place réelle. Le clair de lune est une simulation d’éclairage.',
        ],
      },
      {
        title: 'Attributions',
        paragraphs: [
          'Données Open-Meteo, Météo-France, DWD, ECMWF, NOAA et Copernicus (CC BY 4.0). Nuages observés et éclairs : données Meteosat EUMETSAT modifiées (CC BY 4.0). Vigilance Météo-France et contours des départements IGN (Licence Ouverte). Alertes des autres pays : services météo nationaux, via le Severe Weather Information Centre de l’OMM. Contours des pays : Natural Earth. Fonds de carte © IGN Géoplateforme et © contributeurs OpenStreetMap. Relief © Mapterhorn. Image de la lune : NASA.',
        ],
      },
    ],
  },
}

export type Texts = typeof fr
