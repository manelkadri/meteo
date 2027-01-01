import { APP_NAME } from '@/shared/app'
import type { Texts } from './fr'

/** The interface in English. */
export const en: Texts = {
  description:
    'Layered weather map: temperature, wind, clouds, rain and humidity hour by hour, in 2D, in relief and on a 3D globe, with a comparison of four forecast models.',

  values: {
    cardinals: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    percent: '%',
    perHour: 'per hour',
    hour: (hour) => `${String(hour).padStart(2, '0')}:00`,
    duration: (hours, minutes) => `${hours} h ${minutes}`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    steps: ['None', 'Low', 'Moderate', 'High', 'Very high'],
  },

  retry: 'Try again',
  detail: (reason) => `Detail: ${reason}`,
  moreAbout: (label) => `Learn more: ${label}`,
  timeOf: (city) => `${city} time`,

  errors: {
    offline: 'Cannot reach the server. Check your Internet connection.',
    network: 'The data source cannot be reached.',
    timeout: 'The data source is taking too long to answer.',
    http: 'The data source returned an error. Try again in a moment.',
    'quota-minute': 'Request limit per minute reached. Try again in a minute.',
    'quota-hour': 'Request limit per hour reached. Try again within an hour.',
    'quota-day': 'Request limit per day reached. Try again tomorrow.',
    quota: 'Request limit reached. Try again later.',
    unavailable: 'No weather data for this place.',
    parse: 'The data source sent an answer that cannot be read.',
    invalid: 'The server refused the request.',
    unknown: 'Unknown error.',
  },

  modes: { '2d': '2D', '3d': 'Relief', immersive: 'Globe' },

  toolbar: {
    view: 'View',
    showLayers: 'Show the layers',
    hideLayers: 'Hide the layers',
    showAnalysis: 'Show the analysis of the place',
    hideAnalysis: 'Hide the analysis of the place',
    export: 'Export',
    exportTitle: 'Save the map as an image',
    language: 'Language',
    darkMode: 'Switch to dark mode',
    lightMode: 'Switch to light mode',
  },

  search: {
    label: 'Search for a place',
    clear: 'Clear the search',
    results: 'Places found',
    running: 'Searching',
    none: 'No place found.',
  },

  views: {
    button: 'Views',
    title: 'Save this view or open a saved one',
    save: 'Save this view',
    submit: 'Save',
    name: 'Name of the view',
    numbered: (number) => `View ${number}`,
    privacy: 'Area, layers, model, place and hour are kept in this browser, nowhere else.',
    list: 'Saved views',
    now: 'at the current hour',
    remove: (name) => `Delete the view ${name}`,
    refused: 'The browser refused to save the view.',
    expired: 'The hour of this view has passed: here is the current one.',
  },

  notices: {
    mapNotReady: 'The map is not loaded yet.',
    exported: 'Image saved in your downloads.',
    exportRefused: 'Export failed: the browser blocked the capture of the map.',
    profileExportFailed: 'The profile could not be exported.',
    reliefGestures:
      'Touchpad: slide two fingers to tilt or turn the view, pinch to zoom. Mouse: right button.',
    noTerrain: 'Relief unavailable: the globe stays smooth.',
  },

  loading: {
    map: 'Loading the map',
    globe: 'Loading the globe',
    forecast: 'Loading the forecast',
    layers: (names) => `Loading: ${names}`,
    clouds: 'Loading the clouds seen by satellite',
    lightning: 'Loading the lightning seen by satellite',
    place: 'Loading the forecast of this place',
    models: 'Asking the four models',
    air: 'Loading the air quality',
    sea: 'Loading the sea forecast',
    rivers: 'Loading the river flow',
    warnings: 'Loading the weather warnings',
    altitudes: (length) => `Reading the altitudes over ${length}`,
  },

  map: {
    main: 'Map',
    region: 'Weather map',
    globeRegion: 'Weather globe',
    controls: 'Map controls',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    home: 'Back to France',
    enterFullscreen: 'Full screen',
    leaveFullscreen: 'Leave full screen',
    tiltUp: 'Tilt towards the horizon',
    tiltDown: 'Tilt back towards the ground',
    wholeEarth: 'See the whole Earth',
    toggleTilt: 'Tilt or straighten the view',
    legend: 'Legend',
    windAt: (height) => `Wind at ${height}`,
    clouds: 'Clouds',
    credits: ({ source, basemap, satelliteYear, air, sea, warnings }) =>
      [
        `Data by Open-Meteo, ${source}${air ? ', Copernicus CAMS' : ''}${sea ? ', Copernicus Marine' : ''} (CC BY 4.0)`,
        satelliteYear && `modified EUMETSAT Meteosat data ${satelliteYear} (CC BY 4.0)`,
        warnings.france && 'warnings by Météo-France (Licence Ouverte)',
        warnings.world && 'warnings of the national weather services via the WMO',
        `© IGN, ${basemap === 'osm' ? 'OpenFreeMap, © OpenMapTiles, ' : ''}© OpenStreetMap, © Mapterhorn`,
      ]
        .filter(Boolean)
        .join(', '),
  },

  origins: {
    cloudsLoading: 'Satellite image on its way',
    cloudsForecast: 'Forecast clouds, drawn shapes',
    cloudsSeen: (time) => `Clouds seen by satellite at ${time}`,
    lightningLoading: 'Lightning on its way',
    lightningNone: 'Lightning: no image for this hour',
    lightningSeen: (from, to) => `Lightning seen by satellite from ${from} to ${to}`,
    lightningAbsent: (from, to) => `No lightning seen by satellite from ${from} to ${to}`,
  },

  failures: {
    page: 'The page cannot be displayed',
    notFound: 'This page does not exist',
    openMap: 'Open the map',
    map: 'The map cannot be displayed',
    mapMessage: 'Something went wrong. If trying again is not enough, update your browser.',
    globe: 'The globe cannot be displayed',
    globeMessage: 'Something went wrong. The 2D map and the relief are still available.',
    webgl:
      'This browser refuses WebGL 2, which the display needs. If trying again is not enough, turn on graphics acceleration in its settings, then close it and open it again.',
    cardLost: 'the graphics card stopped responding.',
    zoneOutdated: 'This area is not up to date',
    forecast: 'Forecast unavailable',
    uncovered: (model) => `The ${model} model stops before this hour. Choose another model or an earlier hour.`,
    place: 'Forecast of this place unavailable',
    models: 'Comparison unavailable',
    air: 'Air quality unavailable',
    sea: 'Sea forecast unavailable',
    rivers: 'River flow unavailable',
    warnings: 'Warnings unavailable',
  },

  alerts: {
    title: 'Warnings',
    heading: (country) => `Warnings: ${country}`,
    button: (count) => (count > 0 ? `Weather warnings, now in force: ${count}` : 'Weather warnings'),
    close: 'Close',
    levels: { 2: 'Yellow', 3: 'Orange', 4: 'Red' },
    hazards: {
      wind: 'violent wind',
      rain: 'heavy rain and flooding',
      storm: 'thunderstorms',
      flood: 'river floods',
      snow: 'snow and ice',
      heat: 'heatwave',
      cold: 'extreme cold',
      avalanche: 'avalanches',
      waves: 'waves and coastal flooding',
      cyclone: 'cyclone',
      tornado: 'tornadoes',
      tsunami: 'tsunami',
      landslide: 'landslide',
      fire: 'fire danger',
      dust: 'dust or sand storm',
      fog: 'fog',
      air: 'polluted air',
      dryness: 'very dry air',
      road: 'difficult driving',
      other: 'other danger',
    },
    otherNamed: (words) => `other danger (“${words}”)`,
    storm: (name) => `Storm ${name}`,
    line: (level, hazards) => `${level} warning: ${hazards}`,
    later: (hazard, start) => `${hazard} from ${start}`,
    until: (end) => `until ${end}`,
    between: (start, end) => `from ${start} to ${end}`,
    since: (start) => `since ${start}, no end given`,
    departments: (count) => `${count} departments`,
    zones: (count, more) => `${more ? 'More than ' : ''}${count} areas`,
    yellow: (count) => `In yellow only: ${count} department${count > 1 ? 's' : ''}.`,
    none: 'No orange or red warning, now or to come.',
    noneShort: 'None',
    place: (department) => `Department: ${department}`,
    nonePlace: (place) => `${place}: no warning, now or to come.`,
    vague: 'This country also has warnings without a precise outline: they are in the bell, at the top.',
    overseas: 'The Météo-France bulletin used here does not cover overseas France. See the official site.',
    unshared: (country) =>
      `${country}: this country does not share its warnings with the World Meteorological Organization. There is no way to tell whether there are any: see its weather service.`,
    atSea: 'The map is centred on the sea. Move it to a country to see its warnings.',
    noneAtSea:
      'No known warning here. Not all countries share their warnings at sea, and France does not: read the official marine bulletin.',
    elsewhere: (count) => `Elsewhere in the world: ${count} ${count > 1 ? 'countries' : 'country'}`,
    unknown: 'There is no way to tell whether there are warnings right now.',
    issued: (time, end) => `Mainland France, bulletin of ${time}, valid until ${end}.`,
    relayed: (service, time, zone) =>
      `Warnings and names of the areas: ${service}. Received by the World Meteorological Organization, read at ${time} (${zone}).`,
    anyService: 'national weather service',
    officialMap: 'Official map and advice',
    officialSite: 'Official site',
  },

  status: {
    hint: 'Click on the map to analyse a place',
    point: (coordinates) => `Place: ${coordinates}`,
    zoom: (level) => `Zoom ${level}`,
    grid: (cols, rows, step) => `Grid of ${cols} × ${rows} points, every ${step}`,
    received: (time) => `Open-Meteo, received at ${time}`,
  },

  timeline: {
    bar: 'Time bar',
    play: 'Play hour by hour',
    stop: 'Stop playing',
    now: 'Now',
    hour: 'Hour of the forecast',
    timeZone: (name) => `Time zone: ${name}`,
    noForecast: 'No forecast',
    loading: 'Loading',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
  },

  layers: {
    vigilance: {
      name: 'Warnings',
      summary:
        'Areas that the official weather services put in orange or red: Météo-France in France, and those of more than a hundred other countries. A warning for the evening shows from the morning on, and goes away once it is over. The bell at the top says why.',
    },
    temperature: {
      name: 'Temperature',
      summary:
        'Air temperature 2 m above the ground. Move the mouse over the map to read it in figures: it is an estimate between two points of the forecast. Click to get the one of the place.',
    },
    wind: {
      name: 'Wind',
      summary: 'Speed and direction of the wind. The arrow points where it blows to. The bigger and darker, the stronger.',
    },
    gusts: {
      name: 'Gusts',
      summary:
        'Strongest burst of wind in the hour, 10 m above the ground. From 60 km/h, branches can break. The chevrons grow with it, from orange to purple.',
    },
    waves: {
      name: 'Waves',
      summary:
        'Height of the waves at sea, from trough to crest. It is the average of the highest ones: now and then, a wave is almost twice as high. The crests are turned to where the waves go, and grow with them. Nothing on lakes.',
    },
    'wind-particles': {
      name: 'Animated wind',
      summary: 'The same wind, in motion: the lines move along with it, thicker and darker when it is strong.',
    },
    'clouds-high': {
      name: 'High clouds',
      summary:
        'Thin white veils (cirrus), above 8 km. The sun shines through. At 100%, they cover the whole sky. Seen by satellite up to now, then drawn from the forecast.',
    },
    'clouds-mid': {
      name: 'Mid clouds',
      summary:
        'Grey layer or small fleecy clouds (altostratus, altocumulus), between 3 and 8 km. They veil or hide the sun. At 100%, they cover the whole sky. The satellite only shows those with nothing above them.',
    },
    'clouds-low': {
      name: 'Low clouds',
      summary:
        'Grey sky, big clouds or fog (stratus, cumulus), below 3 km. They hide the sun and the summits, and can bring rain. At 100%, they cover the whole sky. The satellite only shows those with nothing above them.',
    },
    rain: {
      name: 'Rain',
      summary:
        'Water fallen in the hour, including snow once melted. 1 mm is one litre per square metre. The strokes grow with the intensity, from blue to pink.',
    },
    snow: {
      name: 'Snow',
      summary:
        'Fresh snow fallen in the hour. The flakes grow with it. The depth on the ground is in the analysis of a place.',
    },
    'storm-risk': {
      name: 'Storm risk',
      summary:
        'Energy that the air can give to a thunderstorm (CAPE). Low under 500 J/kg, high above 1500. A trigger is needed too: this is a risk, not a storm announced.',
    },
    lightning: {
      name: 'Lightning',
      summary:
        'Lightning seen by the Meteosat satellite in the past hour, day and night. The symbol grows with the number of flashes.',
    },
    visibility: {
      name: 'Visibility',
      summary:
        'How far you can see. Under 1 km, it is fog. The fog symbol grows as visibility drops, and disappears beyond 10 km.',
    },
    'freezing-level': {
      name: 'Freezing level',
      summary:
        'Height above which it freezes, written in metres on each line. Snow usually settles a few hundred metres lower.',
    },
    pressure: {
      name: 'Pressure',
      summary:
        'Lines of equal pressure, brought down to sea level. The wind roughly follows them, and blows hard where they are close together.',
    },
    humidity: {
      name: 'Humidity',
      summary:
        'Share of water vapour in the air at 2 m. The dots grow with it. Close to 100%, dew and fog are possible.',
    },
    'air-quality': {
      name: 'Air quality',
      summary:
        'European index, from 0 (clean air, in green) to more than 100 (purple). It follows the most troublesome pollutant of the hour. Above 60, the air is poor. Forecast five days ahead.',
    },
    uv: {
      name: 'UV index',
      summary:
        'Strength of the sun on the skin, from 0 to more than 10. Protect yourself from 3 up. Nothing at night, and next to nothing in winter. Forecast five days ahead.',
    },
    pollen: {
      name: 'Pollen',
      summary:
        'The most troublesome of six kinds: alder, birch, grass, mugwort, olive, ragweed. Next to nothing in winter. Europe only, forecast four days ahead. The analysis of a place has the details.',
    },
  },

  presets: {
    label: 'Suggestions',
    custom: 'Your choice',
    list: {
      essential: {
        name: 'The basics',
        summary: 'The weather at a glance: warm or cold, where the wind comes from, and whether there are clouds.',
      },
      storm: {
        name: 'Windstorm',
        summary:
          'Where the wind blows hardest and where it rains. The pressure lines get closer around the storm: that is where the wind is the most violent.',
      },
      thunder: {
        name: 'Thunderstorms',
        summary: 'Lightning already seen by satellite, and the places where a storm can form in the hours to come.',
      },
      rain: {
        name: 'Rain and clouds',
        summary: 'Where it rains, and the clouds at each height. Useful to know when to go out or when the sky clears.',
      },
      mountain: {
        name: 'Mountains and snow',
        summary: 'Falling snow, height above which it freezes, gusts and temperature. Worth a look before an outing.',
      },
      seaside: {
        name: 'Seaside',
        summary: 'Waves, wind, rain and temperature. For the beach, surfing or a walk on the coast. It is not a marine bulletin.',
      },
      road: {
        name: 'On the road',
        summary: 'Fog, rain, snow and temperature. Near 0 °C, the road can freeze: check the traffic reports too.',
      },
      health: {
        name: 'Air and health',
        summary: 'Air quality, strength of the sun and pollen. For outdoor sport, children and allergies.',
      },
    },
  },

  windHeights: {
    '10m': '10 m above ground',
    '925hPa': '750 m altitude',
    '850hPa': '1500 m altitude',
    '700hPa': '3000 m altitude',
    '500hPa': '5500 m altitude',
    '300hPa': '9000 m altitude',
  },

  basemaps: {
    'plan-ign': { name: 'IGN map, names in French', short: 'IGN map' },
    osm: { name: 'OpenStreetMap', short: 'OSM' },
    ortho: { name: 'Aerial photo', short: 'Photo' },
  },

  models: {
    best_match: {
      name: 'Automatic',
      origin:
        'The most precise one for each place. In and around France, AROME by Météo-France (1.5 km) for two days. After that and elsewhere, the global model of the European centre (9 km).',
    },
    meteofrance_seamless: { name: 'AROME and ARPEGE', origin: 'Météo-France, 1.5 to 25 km, 4 days' },
    icon_seamless: { name: 'ICON', origin: 'DWD, Germany, 2 to 11 km, 7 days' },
    ecmwf_ifs025: { name: 'IFS', origin: 'ECMWF, Europe, 25 km, 7 days' },
    gfs_seamless: { name: 'GFS', origin: 'NOAA, United States, 13 to 25 km, 7 days' },
  },

  panel: {
    label: 'Layers and settings',
    layers: 'Layers',
    layersInfo:
      'Tick a layer to see it on the map. The figures are those of the chosen place, or the average of the area on screen. A layer hides those below it: drag the handle of a layer or of a group to change the order, which is kept in this browser. The suggestions tick several layers at once and open their groups.',
    clouds: 'Clouds',
    globeOnlyClouds: 'The globe only draws clouds. The other layers can be seen in 2D and in relief.',
    chosenPlace: 'Chosen place',
    zoneMean: 'Average of the area',
    show: (name) => `Show the layer ${name}`,
    move: (name) => `Move the layer ${name} (up and down arrows)`,
    moveFamily: (name) => `Move the group ${name} and its layers (up and down arrows)`,
    moveHint: 'Drag to change the order',
    families: {
      atmosphere: 'Atmosphere',
      sea: 'Sea',
      storms: 'Thunderstorms',
      environment: 'Environment',
      clouds: 'Clouds and visibility',
      precipitation: 'Precipitation',
      temperature: 'Temperature and humidity',
    },
    shownOf: (shown, total) => `${shown} of ${total} on the map`,
    height: 'Height',
    windHeight: 'Height of the wind',
    opacity: 'Opacity',
    speed: 'Speed',
    density: 'Density',
    reducedMotion: (wind) =>
      `Your system asks for fewer animations: the animated wind is not drawn. Use “${wind}” instead.`,
    notGiven: (model) => `The ${model} model does not give this information. Choose another one.`,
    noLightning: (stormRisk) =>
      `The satellite cannot see the hours to come, nor America and Asia. For what comes next, tick “${stormRisk}”.`,
    nothingHere: 'Nothing to draw at this hour in the area on screen.',
    noAir:
      'No value here at this hour. Air quality and UV are forecast five days ahead, pollen four, in Europe only.',
    noSea: 'No sea here, or no wave forecast at this hour.',
    noBulletin: 'The bulletin goes from today to tomorrow evening: it says nothing about this hour.',
    noZone: 'No area in orange or red here for this hour. The bell tells whether the country shares its warnings.',
    model: 'Forecast model',
    modelInfo:
      'A model is a program that computes the weather to come. Each weather service has its own, more or less precise, reaching more or less far ahead. Automatic takes the best one for each place.',
    relief: 'Relief',
    exaggeration: 'Vertical exaggeration',
    exaggerationInfo: 'Stretches the mountains upwards to make the relief easier to see. On “Real”, altitudes are true.',
    actualHeight: 'Real',
    hillshade: 'Shading by the sun',
    basemap: 'Base map',
    basemapReplaced: 'The IGN map has no detail here: OpenStreetMap takes its place.',
    reset: 'Reset everything',
  },

  scene: {
    clouds: 'Clouds in volume',
    size: 'Size',
    drift: 'Drift with the wind',
    driftStopped: 'Stopped',
    cloudsSeen: 'Shape and altitude measured by the satellite. These settings are for the drawn clouds of the hours to come.',
    cloudsDrawn: (low, mid, high) =>
      `Schematic altitudes: ${low}, ${mid} and ${high}. The drift follows the wind at 10 m, as an indication.`,
    relief: 'Relief',
    terrain: '3D terrain',
    light: 'Light',
    sun: 'Show the sun',
    moon: 'Show the moon',
    shadows: 'Shadows cast by the relief',
    shadowsHint: 'Needs a good graphics card',
    sunlight: 'Sunlight',
    moonlight: 'Moonlight (simulated)',
    ambient: 'Ambient light',
    atmosphere: 'Atmosphere',
    sky: 'Sky and horizon',
    skyBrightness: 'Brightness of the sky',
    haze: 'Haze',
    halo: 'Glow on the horizon',
    hue: 'Hue of the sky',
    naturalHue: 'Natural',
    rotation: 'Rotation',
    autoRotate: 'Automatic rotation',
    speed: 'Speed',
    rotationNote: 'The clouds of the new area load once the rotation stops.',
    quality: 'Display quality',
    qualities: {
      performance: { label: 'Fast', hint: 'Less detailed relief and lighter clouds, for modest computers.' },
      realistic: { label: 'Balanced', hint: 'A good balance between detail and smoothness.' },
      scientific: { label: 'Fine', hint: 'The most detailed relief and full clouds. Needs a good graphics card.' },
    },
  },

  astronomy: {
    title: 'Sun and moon',
    fold: 'Fold the panel',
    unfold: 'Unfold the panel',
    short: (sunAltitude, moonShare) => `Sun at ${sunAltitude}, moon ${moonShare} lit`,
    sun: 'Sun',
    moon: 'Moon',
    rise: 'Rises',
    set: 'Sets',
    dayLength: 'Day length',
    sunCourse: 'Course of the sun',
    above: (angle) => `${angle} above the horizon`,
    below: (angle) => `${angle} below the horizon`,
    azimuth: (angle) => `Azimuth ${angle}`,
    fromTo: (from, to) => `${from} to ${to}`,
    civil: 'Civil twilight',
    civilInfo:
      'From dawn to dusk, as long as the sun is less than 6° below the horizon. You can still see without a lamp.',
    nautical: 'Nautical twilight',
    nauticalInfo:
      'As long as the sun is less than 12° below the horizon. The skyline can still be made out, but a lamp is useful.',
    astronomical: 'Astronomical twilight',
    astronomicalInfo:
      'As long as the sun is less than 18° below the horizon. Outside these hours the night is complete: the right time for the stars.',
    moonDetail: (share, days) => `${share} lit, ${days} days old`,
    alwaysUp: 'Above the horizon all day.',
    alwaysDown: 'Below the horizon all day.',
    phases: [
      'New moon',
      'Waxing crescent',
      'First quarter',
      'Waxing gibbous',
      'Full moon',
      'Waning gibbous',
      'Last quarter',
      'Waning crescent',
    ],
  },

  profile: {
    title: 'Elevation profile',
    close: 'Close the profile',
    failed: 'Profile unavailable',
    reasons: {
      noTerrain: 'The elevation model is not available.',
      noAltitude: 'No known altitude along this line.',
      unreadable: 'The altitudes could not be read. Check your connection.',
    },
    clearLine: 'Clear the line',
    clear: 'Clear',
    hint: 'Click on the globe to place the points of the line, two at least. Double-click to finish.',
    point: (number) => `Point ${number}`,
    compute: 'Compute the profile',
    distance: 'Distance',
    lowest: 'Lowest',
    highest: 'Highest',
    mean: 'Average',
    ascent: 'Ascent',
    descent: 'Descent',
    meanSlope: 'Mean slope',
    maxSlope: 'Max. slope',
    note: (spacing, distance) =>
      `True altitudes, one point every ${spacing}. Steepest slope ${distance} from the start.`,
    csv: 'Export as CSV',
    png: 'Export as PNG',
    readHint: 'Hover over the curve or the line to read the altitude.',
    chart: (lowest, highest) =>
      `Altitude along the line, from ${lowest} to ${highest}. The CSV export gives every value.`,
    fileName: 'elevation-profile',
    imagePoints: (distance, count, spacing) => `${distance}, ${count} points every ${spacing}`,
    imageSlopes: (ascent, descent, mean, steepest, at) =>
      `Total ascent ${ascent}, descent ${descent}. Mean slope ${mean}, steepest ${steepest} at ${at}.`,
    imageCredits: `Altitudes © Mapterhorn, without exaggeration. ${APP_NAME}.`,
  },

  analysis: {
    label: 'Analysis of the place',
    tabsLabel: 'Analysis',
    tabs: {
      hourly: 'Hours',
      night: 'Night',
      vertical: 'Altitude',
      models: 'Models',
      sea: 'Sea',
      environment: 'Environment',
    },
    removePlace: 'Remove this place from the map',
    searchingPlace: 'Looking up the place',
    unnamed: 'Unnamed place',
    atSea: 'At sea',
    noArea: 'Name of the place unavailable',
    outside: 'Outside known towns',
    altitude: (value) => `altitude ${value}`,
  },

  conditions: {
    label: 'Conditions at the chosen hour',
    felt: 'Feels like',
    feltInfo: 'Temperature felt by the skin, with the wind, the humidity and the sun.',
    model: (name) => `${name} model`,
    wind: 'Wind',
    gusts: 'Gusts',
    rain: 'Rain',
    probability: 'Chance of rain',
    probabilityInfo: 'Chance of more than 0.1 mm of rain in the hour.',
    snow: 'Snow',
    snowDepth: 'Snow depth',
    clouds: 'Clouds',
    pressure: 'Pressure',
    pressureInfo:
      'Weight of the air, brought down to sea level: 1013 hPa on average. When it drops fast, the weather often gets worse.',
    humidity: 'Humidity',
    dewPoint: 'Dew point',
    dewPointInfo:
      'Temperature at which the water in the air settles as drops. The closer it is to the air temperature, the likelier dew and fog are.',
    air: 'Air',
    airInfo:
      'European air quality index. Up to 20, the air is good. Above 60, it is poor. The detail is in the Environment tab.',
    uv: 'UV index',
    uvInfo: 'Strength of the sun on the skin, from 0 to more than 10. Protect yourself from 3 upwards.',
    visibility: 'Visibility',
    freezing: '0 °C at',
    freezingInfo: 'Altitude above which it freezes. Snow usually settles a few hundred metres lower.',
    storm: 'Storms',
    stormInfo:
      'Energy that the air can give to a thunderstorm (CAPE). Low under 500 J/kg, high above 1500. This is a risk, not a storm announced.',
    pollen: 'Pollen',
    pollenInfo: 'The most present pollen, in grains per m³ of air. The others are in the Environment tab.',
    noPollen: 'none',
  },

  card: {
    label: (place) => `Weather in ${place}`,
    next: 'Next hours',
  },

  sky: {
    clear: 'Clear sky',
    mostlyClear: 'Mostly clear',
    partlyCloudy: 'Partly cloudy',
    overcast: 'Overcast',
    fog: 'Fog',
    drizzle: 'Drizzle',
    rain: 'Rain',
    freezingRain: 'Freezing rain',
    showers: 'Showers',
    snow: 'Snow',
    snowShowers: 'Snow showers',
    thunderstorm: 'Thunderstorm',
    hail: 'Storm and hail',
  },

  chart: {
    showTable: 'Show as a table',
    hideTable: 'Hide the table',
    hour: 'Hour',
    description: (title) => `${title}, hour by hour. The values are available as a table.`,
  },

  hourly: {
    variable: 'Variable of the chart',
    metrics: { temperature: 'Temperature', wind: 'Wind', rain: 'Rain', clouds: 'Clouds' },
    temperature: 'Temperature',
    air: 'Air',
    felt: 'Feels like',
    wind: 'Wind at 10 m',
    meanWind: 'Mean wind',
    gusts: 'Gusts',
    rain: 'Rain',
    snow: 'Snow',
    rainProbability: 'Chance of rain',
    probability: 'Chance',
    clouds: 'Cloud cover',
    low: 'Low',
    mid: 'Mid',
    high: 'High',
    total: 'Total',
  },

  night: {
    none: 'The forecast of this model does not cover a single whole night.',
    title: 'Nights under the stars',
    info: 'Each night starts with 10 points and loses some to rain, wind, cold, dew and storms, between 20:00 and 08:00. From 8 up, it is a good night. Under 4, better avoided. Click on a night to see it on the map.',
    show: 'See the coldest hour of this night',
    range: (evening, morning) => `${evening} to ${morning}`,
    comfort: { good: 'Good night', fair: 'Fair night', hard: 'Hard night', avoid: 'Avoid' },
    period: '20:00 to 08:00',
    forecast: 'Forecast',
    points: 'Points',
    score: 'Camping score',
    criteria: {
      rain: 'Rain',
      gust: 'Strongest gust',
      felt: 'Coldest feel',
      dewGap: 'Gap to the dew point',
      storms: 'Storm energy',
    },
    dewGapInfo:
      'Difference between the temperature and the dew point. Close to 0, the tent and the gear will be wet in the morning.',
    stormsInfo: 'Energy that the air can give to a thunderstorm (CAPE). Low under 500 J/kg, high above 1500.',
    dew: {
      unlikely: (frost) => `${frost ? 'Frost' : 'Dew'} unlikely: the air stays dry enough.`,
      possible: (frost) => `${frost ? 'Frost' : 'Dew'} possible at the coldest of the night.`,
      likely: (frost) => `${frost ? 'Frost' : 'Dew'} likely, and fog possible: the air is almost saturated.`,
    },
    sky: (clear, clouds, wind) =>
      `${
        clear
          ? 'Clear and calm night: the temperature drops sharply, above all at the bottom of valleys.'
          : 'Not a clear and calm night.'
      } Clouds ${clouds} and wind ${wind} on average.`,
    lowest: (temperature, time) => `Lowest ${temperature} around ${time}.`,
    disclaimer:
      'For guidance only. The score knows nothing of the ground, your gear or official warnings. Check the bell of the official warnings before you go.',
  },

  vertical: {
    title: 'Vertical section',
    info: 'The air above the place, from the ground to about 9 km. Each column is an hour, each row an altitude. The level in hPa is the pressure at that height: it drops as you go up.',
    description: 'Temperature, clouds and wind by altitude, hour by hour. The table details the chosen hour.',
    level: 'Level',
    altitude: 'Altitude',
    temperature: 'Temp.',
    wind: 'Wind',
    clouds: 'Clouds',
    key: 'Background: temperature (°C). White veil: clouds. Arrows: wind direction.',
  },

  comparison: {
    variable: 'Compared variable',
    variables: {
      temperature_2m: 'Temperature',
      wind_speed_10m: 'Wind',
      wind_direction_10m: 'Direction',
      precipitation: 'Rain',
      cloud_cover: 'Clouds',
    },
    mean: 'Average',
    failed: 'Error',
    absent: 'Missing',
    notCovered: 'Outside the area covered by the model.',
    agreement: {
      single: 'At least two models are needed to compute an average and a spread.',
      circular: 'Circular average of the directions.',
      full: 'The models agree.',
      partial: 'The models partly agree.',
      none: 'The models disagree: uncertain forecast.',
    },
    spreadTitle: 'Spread between the models',
    info: 'Spread: difference between the highest and the lowest model. Standard deviation: usual distance to the average. The smaller they are, the safer the forecast.',
    spread: (count, min, max, spread, deviation) =>
      `${count} models, from ${min} to ${max}. Spread ${spread}, standard deviation ${deviation}.`,
    rainUnknown: 'No model gives the rain at this hour.',
    rainNone: (count) => `None of the ${count} models forecasts rain at this hour.`,
    rain: (wet, count, highest) =>
      `${wet} model${wet > 1 ? 's' : ''} out of ${count} forecast${wet > 1 ? '' : 's'} rain, ${highest} at most.`,
  },

  sea: {
    waves: 'Waves',
    wavesInfo:
      'Height from trough to crest: the average of the highest waves. Now and then, a wave is almost twice as high. The period is the time between two waves: the longer it is, the more power they have.',
    states: [
      'Calm sea',
      'Smooth sea',
      'Slight sea',
      'Moderate sea',
      'Rough sea',
      'Very rough sea',
      'High sea',
      'Very high sea',
      'Phenomenal sea',
    ],
    height: 'Height',
    period: 'Period',
    from: 'Coming from',
    chart: 'Height of the waves',
    swell: 'Swell',
    swellInfo:
      'Waves born from a wind that blows far away. They are long and regular, and arrive even without wind: these are the ones for surfing.',
    water: 'Water and current',
    temperature: 'Temperature',
    current: (direction) => `Current to ${direction}`,
    level: 'Level',
    levelInfo:
      'Height of the sea compared with a worldwide average level, tide included. It tells whether the sea is rising or falling, not the depth of water in a harbour.',
    tide: { up: 'The sea is rising.', down: 'The sea is falling.' },
    note: 'Computed about every 8 km: in a harbour, a bay or on a beach, the sea can be quite different. It replaces neither the tide tables nor the official marine bulletin. Do not use it to navigate.',
  },

  environment: {
    noData: 'No data',
    levels: ['Low', 'Moderate', 'High', 'Very high'],
    air: 'Air quality',
    airInfo: 'European index, from 0 (clean air) to more than 100. It follows the most troublesome pollutant of the hour.',
    airIndex: 'European index:',
    airLevels: [
      { label: 'Good', advice: 'Enjoy the outdoors without any particular care.' },
      { label: 'Fair', advice: 'Acceptable quality; very sensitive people may feel some discomfort.' },
      { label: 'Moderate', advice: 'Cut down on long intense efforts if you are sensitive.' },
      { label: 'Poor', advice: 'Limit outdoor exercise, above all in the evening when ozone is high.' },
      { label: 'Very poor', advice: 'Avoid outdoor efforts; air your home at the least polluted hours.' },
      { label: 'Extremely poor', advice: 'Stay indoors.' },
    ],
    pollutants: {
      pm2_5: {
        label: 'PM2.5',
        info: 'Particles under 2.5 thousandths of a millimetre: smoke, wood heating, engines. They reach deep into the lungs.',
      },
      pm10: {
        label: 'PM10',
        info: 'Particles under 10 thousandths of a millimetre: dust, building sites, desert sand.',
      },
      nitrogen_dioxide: { label: 'NO₂', info: 'Nitrogen dioxide, mostly from engines. It irritates the airways.' },
      ozone: {
        label: 'O₃',
        info: 'Ozone, formed when the sun heats polluted air. It rises on summer afternoons and irritates the eyes and the throat.',
      },
      sulphur_dioxide: { label: 'SO₂', info: 'Sulphur dioxide, from factories, ships and volcanoes.' },
      carbon_monoxide: { label: 'CO', info: 'Carbon monoxide, from fires and engines. Toxic in high doses.' },
    },
    uv: 'UV index',
    uvNow: 'At the chosen hour:',
    uvDay: 'UV index of the day',
    uvPeak: (value, time) => `Highest of the day: ${value} at ${time}.`,
    uvLevels: [
      { label: 'Low', advice: 'No particular protection is needed.' },
      { label: 'Moderate', advice: 'Protection advised: sun cream and a cap around noon.' },
      { label: 'High', advice: 'Protection needed: sun cream, sunglasses, look for shade.' },
      { label: 'Very high', advice: 'Avoid the sun between 11:00 and 16:00; full protection.' },
      { label: 'Extreme', advice: 'Stay in the shade; exposure not advised.' },
    ],
    pollen: 'Pollen',
    pollenInfo:
      'In grains per m³ of air. The colour goes from low (green) to very high (red), with thresholds of its own for each plant. They are indicative.',
    pollenOutside: 'Pollen forecasts only cover Europe.',
    pollens: {
      grass_pollen: 'Grass',
      birch_pollen: 'Birch',
      alder_pollen: 'Alder',
      mugwort_pollen: 'Mugwort',
      olive_pollen: 'Olive',
      ragweed_pollen: 'Ragweed',
    },
    rain: 'Rain in the next 24 hours',
    rainInfo: 'The total is the depth of water fallen. 1 mm is one litre per square metre.',
    rainLevels: ['Dry weather', 'Light to moderate rain', 'Steady rain possible', 'Heavy rain possible'],
    total24: 'Total 24 h',
    total12: 'Total 12 h',
    strongestHour: 'Strongest hour',
    rainNote: (probability, days) => `Highest chance over 12 h: ${probability}. By day: ${days}.`,
    feltAndWind: 'Feel and wind',
    felt: 'Feels like',
    wind: (direction) => `Wind ${direction}`,
    gusts12: 'Gusts over 12 h',
    feltRange: (from, to) => `Feels like over 12 h: from ${from} to ${to}.`,
    rivers: 'River flow',
    riversInfo:
      'Volume of water passing every second in the closest modelled river. 1 m³/s is 1000 litres per second.',
    noRiver: 'No modelled river near this place.',
    peak: (day) => `Peak, ${day}`,
    trend: 'Over 7 days',
    trends: { up: 'rising', down: 'falling', flat: 'steady' },
    riversChart: 'Flow forecast over seven days',
    riverDay: (day, value, highest) => `${day}: ${value} (high scenario ${highest})`,
    riversNote: 'GloFAS model, 5 km grid. For flood warnings in France, see Vigicrues.',
  },

  help: {
    button: 'Help',
    title: 'Sources, methods and limits',
    close: 'Close the help',
    topics: [
      {
        title: 'Official warnings',
        paragraphs: [
          'The bell shows the orange and red warnings of the country at the centre of the map, then those of the other countries. The figure is the number of warnings of the country. The list opens by itself once a day, and again when a new or graver warning is issued. The application checks every five minutes, as long as it is open.',
          'In mainland France, they come from Météo-France, by department. Elsewhere, they come from the national weather services, gathered by the World Meteorological Organization. Some countries do not take part: the bell says so, and never says “no warning” without knowing. Overseas France is not covered. At sea, only some countries share their warnings, and France is not one of them.',
          'The Warnings layer gives each area its colour of the chosen day, like the official French map: a warning for the evening shows from the morning on. It goes away once it is over. Yellow is not drawn: it is in the Environment tab of a place. Outside France, orange means severe danger and red extreme danger, and the outlines are simplified.',
          'In case of danger, follow the official site and the instructions of the authorities: they prevail.',
        ],
      },
      {
        title: 'Forecasts shown on the map',
        paragraphs: [
          'Hourly forecasts by Open-Meteo over seven days. In automatic mode, the map takes the finest model for each place: in and around France, AROME by Météo-France for two days, then the global model of the European centre. Beyond three or four days, trust the trend, not the exact hour.',
          'The free service of Open-Meteo has a daily limit. Once it is reached, the application reads the same models in the open files of Open-Meteo: the figures stay the same, only the first opening of an area takes longer. ICON and GFS have no such backup: go back to the automatic mode then.',
          'The choice of the model, under the list of layers, applies to the map and to the analysis of a place. Not all of them give everything: only the automatic mode and GFS have the visibility, and neither IFS nor AROME and ARPEGE have the freezing level.',
          'The map queries a grid of points that follows the area on screen and gets finer as you zoom in. Between the points, colours are interpolated: the image is smoothed, it is not more precise than the model (1.5 to 2.5 km for AROME).',
        ],
      },
      {
        title: 'Layers',
        paragraphs: [
          'The (i) beside each layer says what it shows and how to read it. The same sign appears wherever a word needs explaining.',
          'The layers are sorted into groups, which a click opens or closes. The figure tells how many layers of the group are on the map. Drag a handle to move a layer inside its group, or a group with all its layers: what is higher in the list covers the rest on the map. This order is kept in this browser.',
          'The suggestions, above the list, tick three to five layers that go well together, open their groups and highlight them for a moment. You can then add or remove some.',
          'With a mouse, a bubble follows the pointer and gives the value of the visible layers. The ≈ sign is a reminder that the temperature is an estimate between two points of the forecast, which does not know the exact relief. A click gives the forecast of the place.',
          'The wind is read 10 m above the ground or higher up, from 750 to 9000 m. These heights are rounded: they are pressure levels, which move up and down a little with the weather.',
        ],
      },
      {
        title: 'Observed clouds and forecast clouds',
        paragraphs: [
          'Up to the current hour, the clouds are those seen by the Meteosat satellite: a photo by day, heat by night, and the measured height of their tops. An image arrives about 25 minutes after the hour. Until then, the map shows the previous one. The time of the image is written at the top of the map.',
          'For the hours to come, no image exists: the amount of cloud comes from the forecast, its shape is drawn. The same goes where Meteosat cannot see, as in America.',
          'The satellite only sees from above. A low cloud hidden under a high one does not appear, and high clouds are shifted about ten kilometres to the north. The percentages in the list are still those of the forecast.',
        ],
      },
      {
        title: 'Lightning and storm risk',
        paragraphs: [
          'Lightning is observed by Meteosat, up to now, to within 5 km. The satellite misses a few flashes, above all the weakest. Nothing of the kind exists for the hours to come.',
          'The storm risk is a forecast: the energy available in the air. Neither layer is a warning. The official warnings are in the bell, at the top.',
        ],
      },
      {
        title: 'Comparison of the models',
        paragraphs: [
          'Four services are queried separately: Météo-France (AROME and ARPEGE), the German DWD (ICON), the European centre ECMWF (IFS) and the American NOAA (GFS). Each uses its finest model where it exists, then its global one.',
          'The average and the spread only use the models that give a value, and need at least two of them. Wind directions are averaged as vectors.',
        ],
      },
      {
        title: 'Camping score',
        paragraphs: [
          'It starts at 10 and loses points to the rain, the strongest gust, the coldest feel, the dew and the storm energy between 20:00 and 08:00. The table in the Night tab shows what each one takes away. The thresholds are our own: this is not an official measure.',
          'A night is called clear and calm with less than 25% of clouds and less than 10 km/h of wind on average.',
        ],
      },
      {
        title: 'Saved views',
        paragraphs: [
          'The Views button keeps the area, the layers, the model, the place and the hour. Everything stays in this browser: clearing its data also clears the views.',
        ],
      },
      {
        title: 'Environment',
        paragraphs: [
          'Air quality, UV and pollen come from Copernicus CAMS, on the map as in the analysis of a place. River flow comes from GloFAS. The colour thresholds are indicative: they replace neither medical advice nor an official warning. A missing value is shown as missing, never replaced by zero.',
        ],
      },
      {
        title: 'Sea',
        paragraphs: [
          'Waves, water temperature and currents come from Copernicus Marine, on the map as in the Sea tab of a place. That tab only appears near the sea. Lakes are not covered.',
          'The computation is done about every 8 km: it sees neither breakwaters, nor small bays, nor sandbanks. It replaces neither tide tables nor the official marine bulletin, and is not meant for navigation.',
        ],
      },
      {
        title: 'Base maps',
        paragraphs: [
          'The IGN map is only detailed in France. Elsewhere, OpenStreetMap takes its place by itself as you zoom in, and it comes back in France. To keep it all the same, click it again.',
          'The names of OpenStreetMap follow the chosen language, in 2D and in relief. Those of the IGN map are part of the image: they stay in French. On the globe, OpenStreetMap writes each name in the language of its country.',
        ],
      },
      {
        title: 'Relief and globe',
        paragraphs: [
          'In relief, slide two fingers on the touchpad: up or down to tilt the view, sideways to turn it. Pinch to zoom. With a mouse, the wheel zooms and the right button tilts and turns.',
          'The relief of the map and of the globe comes from Mapterhorn. At × 1, altitudes are true.',
          'The sun of the chosen hour lights the clouds. Those of the satellite are at their measured height, those of the forecast at a schematic one (1.4, 4.8 and 9 km). In 2D, they stay see-through so that the map can be read.',
          'On the globe, the sun and the moon are where they really are. The moonlight is a simulation.',
        ],
      },
      {
        title: 'Credits',
        paragraphs: [
          'Data by Open-Meteo, Météo-France, DWD, ECMWF, NOAA and Copernicus (CC BY 4.0). Observed clouds and lightning: modified EUMETSAT Meteosat data (CC BY 4.0). Météo-France warnings and IGN outlines of the departments (Licence Ouverte). Warnings of the other countries: national weather services, via the WMO Severe Weather Information Centre. Outlines of the countries: Natural Earth. Base maps © IGN Géoplateforme and © OpenStreetMap contributors. Relief © Mapterhorn. Picture of the moon: NASA.',
        ],
      },
    ],
  },
}
