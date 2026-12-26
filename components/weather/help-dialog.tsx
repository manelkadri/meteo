'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { LAYERS, STACK_ORDER } from '@/lib/weather/catalog'
import { layerGradient, layerHasAlpha } from '@/lib/weather/palette'

interface HelpDialogProps {
  onClose: () => void
}

const EXTERNAL_LINKS = [
  { label: 'Open-Meteo', href: 'https://open-meteo.com/' },
  { label: 'Géoplateforme IGN', href: 'https://geoservices.ign.fr/' },
  { label: 'OpenStreetMap', href: 'https://www.openstreetmap.org/' },
  { label: 'Mapterhorn', href: 'https://mapterhorn.com/' },
]

export function HelpDialog({ onClose }: HelpDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        className="mc-enter mc-scroll max-h-[82vh] w-full max-w-[620px] overflow-y-auto rounded-xl border border-hairline bg-panel shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-signal">Aide</p>
            <h2 id="help-title" className="mt-1 text-lg font-semibold text-foreground">
              Sources, légende & crédits
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d’aide"
            className="grid size-8 shrink-0 place-items-center rounded-md border border-hairline text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-5 px-5 py-4 text-[12.5px] leading-relaxed text-foreground/85">
          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Données météo & grille adaptative
            </h3>
            <p className="mt-1.5">
              Prévisions horaires <strong className="font-medium text-foreground">Open-Meteo</strong> (modèle
              « best match », AROME France en priorité sur les premières 48 h). La carte est couverte sur toute la
              France métropolitaine et au-delà : la grille météo suit la zone affichée et s’adapte au zoom (vue
              nationale, régionale, locale, de 6×6 à 26×22 points). Les points sont regroupés en une seule requête
              multi-coordonnées, mise en cache 25 minutes par zone, et les déplacements de carte sont temporisés.
            </p>
            <p className="mt-1.5 text-muted-foreground">
              L’affichage lisse les valeurs par interpolation bilinéaire entre les points de la grille : c’est une
              amélioration graphique, pas une résolution supplémentaire du modèle météo (AROME France : 1,5 à 2,5 km).
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Quatre modèles comparés
            </h3>
            <p className="mt-1.5">
              AROME HD (Météo-France, 1,5 km), AROME (2,5 km), ICON-D2 (DWD, 2 km) et ECMWF IFS (25 km). Chaque modèle
              est interrogé séparément pour distinguer une absence de couverture, une erreur d’API ou une valeur
              manquante. Les statistiques (moyenne, min, max, écart, écart-type) n’utilisent que les valeurs
              réellement disponibles et ne sont calculées que si au moins deux modèles sont présents ; la direction
              du vent est moyennée en vecteurs unitaires (moyenne circulaire). Hors de France, AROME et ICON-D2 ne
              couvrent généralement pas le lieu : seul ECMWF est alors comparé.
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Environnement
            </h3>
            <p className="mt-1.5">
              Qualité de l’air (EAQI, PM2,5, PM10, NO₂, O₃, SO₂, CO), indice UV et pollens : Open-Meteo Air Quality
              (Copernicus CAMS Europe ; pollens limités à l’Europe). Rivières et crues : Open-Meteo Flood (GloFAS,
              débit journalier ~5 km sur 7 jours), indicateur non officiel. Vigilance météorologique : la source
              officielle Météo-France nécessite une clé d’accès non configurée ; l’application affiche « Données non
              disponibles » plutôt qu’une donnée simulée.
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Vue immersive (CesiumJS)
            </h3>
            <p className="mt-1.5">
              Globe 3D à chargement différé (client uniquement) avec imagerie Plan IGN, relief réel
              <strong className="font-medium text-foreground"> ArcGIS World Elevation 3D</strong> (sans clé ni compte
              Cesium ion) et exagération verticale native de 0,5× à 5×, partagée avec le relief 3D MapLibre (×1 =
              altitudes réelles). Les nuages bas, moyens et hauts sont des volumes translucides pilotés par la
              couverture Open-Meteo, placés à des altitudes schématiques (1,4 / 4,8 / 9,0 km) : ce ne sont pas des
              hauteurs observées. Le soleil et la lune sont calculés par SunCalc (azimut, élévation, lever, coucher,
              crépuscules, phase, illumination, âge) et pilotent l’éclairage jour/nuit ; le clair de lune est une
              simulation d’éclairage (fraction éclairée × hauteur de la lune), pas une mesure d’éclairement.
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Vent animé
            </h3>
            <p className="mt-1.5">
              Les particules suivent le champ de vent réel à 10 m (direction et vitesse interpolées). Vitesse
              d’animation, densité, lecture/pause et opacité se règlent dans le panneau des couches. La couleur suit
              l’échelle de vitesse (km/h). En cas de préférence système « réduire les animations », l’animation reste
              en pause.
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Fonds de carte & relief
            </h3>
            <p className="mt-1.5">
              Plan IGN et photo aérienne BD ORTHO : Géoplateforme de l’IGN (Licence Ouverte). Fond routier :
              OpenStreetMap. Relief 3D : tuiles Mapterhorn (encodage terrarium). Position du soleil pour l’ombrage :
              SunCalc.
            </p>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Légende des couches
            </h3>
            <ul className="mt-2 space-y-1.5">
              {STACK_ORDER.map((id) => {
                const def = LAYERS[id]
                return (
                  <li key={id} className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-1 h-3 w-5 shrink-0 rounded-[2px] border border-black/50"
                      style={
                        layerHasAlpha(def)
                          ? { backgroundColor: '#22323c', backgroundImage: layerGradient(def) }
                          : { backgroundImage: layerGradient(def) }
                      }
                    />
                    <span>
                      <span className="font-medium text-foreground">{def.name}</span>
                      <span className="text-muted-foreground"> — {def.summary}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>

          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Limites connues
            </h3>
            <p className="mt-1.5">
              Les seuils de polluants, pollens, UV et pluie sont indicatifs et ne remplacent ni un avis médical, ni une
              vigilance officielle. L’export PNG capture la carte 2D / relief MapLibre, sans les particules de vent
              (calque séparé). En vue immersive, les nuages 3D couvrent la zone de la grille météo chargée et les
              ombres portées dynamiques du relief sont désactivées par défaut (performance) ; le rendu nécessite WebGL2.
              La vigilance Météo-France et les prévisions de crues officielles ne sont pas disponibles dans cette
              version. Usage non commercial, attribution obligatoire.
            </p>
          </section>

          <section className="rounded-lg border border-hairline bg-raised/50 p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Attribution</p>
            <p className="mt-1 font-mono text-[11px] text-foreground/85">
              « Données Open-Meteo, Météo-France » (CC BY 4.0) · © OpenStreetMap · © IGN · © Mapterhorn
            </p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px]">
              {EXTERNAL_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-signal underline decoration-signal/40 underline-offset-2 transition-colors hover:decoration-signal"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
