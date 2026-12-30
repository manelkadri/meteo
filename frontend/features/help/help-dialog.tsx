'use client'

import type { ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { CircleHelp, X } from 'lucide-react'
import { LAYERS, STACK_ORDER } from '@/frontend/domain/layers'
import { Button } from '@/frontend/ui/button'
import { PaletteBar } from '@/frontend/ui/palette-scale'

const LINKS = [
  { label: 'Open-Meteo', href: 'https://open-meteo.com/' },
  { label: 'EUMETSAT', href: 'https://view.eumetsat.int/' },
  { label: 'Géoplateforme IGN', href: 'https://geoservices.ign.fr/' },
  { label: 'OpenStreetMap', href: 'https://www.openstreetmap.org/' },
  { label: 'Mapterhorn', href: 'https://mapterhorn.com/' },
  { label: 'CesiumJS', href: 'https://cesium.com/platform/cesiumjs/' },
]

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <div className="space-y-1.5 text-ink-2">{children}</div>
    </section>
  )
}

/** The button and the window it opens. */
export function HelpDialog() {
  return (
    <Dialog.Root>
      <Dialog.Trigger
        render={<Button variant="plain" className="max-lg:px-1.5" />}
        title="Sources, méthodes et limites"
      >
        <CircleHelp className="size-4" aria-hidden />
        <span className="max-lg:sr-only">Aide</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/25" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[84vh] w-[600px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-window shadow-menu outline-none">
          <header className="flex items-center justify-between border-b border-line py-2.5 pl-5 pr-3">
            <Dialog.Title className="text-base font-semibold">Sources, méthodes et limites</Dialog.Title>
            <Dialog.Close
              aria-label="Fermer l’aide"
              className="grid size-7 place-items-center rounded-md text-ink-2 hover:bg-black/5"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </header>
          <div className="space-y-5 overflow-y-auto px-5 py-4">
            <Topic title="Prévisions affichées sur la carte">
              <p>
                Prévisions horaires d’Open-Meteo sur sept jours. En mode automatique, Open-Meteo prend le meilleur modèle
                de chaque lieu : en France, AROME et ARPEGE de Météo-France pendant quatre jours, puis un modèle mondial.
                Au-delà de trois ou quatre jours, retenez la tendance, pas l’heure exacte.
              </p>
              <p>
                Le choix du modèle, sous la liste des couches, vaut pour la carte et pour l’analyse d’un lieu. Tous ne
                donnent pas tout : seuls le mode automatique et GFS ont la visibilité, et ni IFS ni AROME et ARPEGE n’ont
                l’altitude du 0 °C.
              </p>
              <p>
                La carte interroge une grille de points qui suit la zone affichée et se resserre avec le zoom. Entre les
                points, les couleurs sont interpolées : l’image est lissée, elle n’est pas plus précise que le modèle
                (1,5 à 2,5 km pour AROME).
              </p>
            </Topic>

            <Topic title="Couches">
              <ul className="space-y-1.5">
                {STACK_ORDER.map((id) => {
                  const { name, summary } = LAYERS[id]
                  return (
                    <li key={id} className="flex gap-2.5">
                      <PaletteBar palette={LAYERS[id]} className="mt-0.5 h-3.5 w-8 shrink-0" />
                      <span>
                        <span className="text-ink">{name}.</span> {summary}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <p>
                Le vent se lit à 10 m du sol ou en altitude, de 750 à 9000 m. Ces hauteurs sont arrondies : ce sont des
                niveaux de pression, qui montent et descendent un peu avec le temps qu’il fait.
              </p>
            </Topic>

            <Topic title="Nuages observés et nuages prévus">
              <p>
                Jusqu’à l’heure actuelle, les nuages sont ceux vus par le satellite Meteosat : photo le jour, chaleur la
                nuit, hauteur mesurée du sommet. Une image arrive environ 25 minutes après l’heure ronde. En attendant,
                la carte montre la précédente. L’heure de l’image est écrite en haut de la carte.
              </p>
              <p>
                Pour les heures à venir, aucune image n’existe : la quantité de nuages vient de la prévision, leur forme
                est dessinée. C’est aussi le cas là où Meteosat ne voit pas, comme en Amérique.
              </p>
              <p>
                Le satellite ne voit que le dessus. Un nuage bas caché sous un nuage haut n’apparaît pas, et les nuages
                hauts sont décalés d’une dizaine de kilomètres vers le nord. Les pourcentages de la liste restent ceux de
                la prévision.
              </p>
            </Topic>

            <Topic title="Éclairs et risque d’orage">
              <p>
                Les éclairs sont observés par Meteosat, jusqu’à maintenant, à 5 km près. Le satellite en manque
                quelques-uns, surtout les plus faibles. Il n’existe rien de tel pour les heures à venir.
              </p>
              <p>
                Le risque d’orage est une prévision : l’énergie disponible dans l’air. Aucune des deux couches n’est une
                alerte. En montagne ou en mer, suivez la vigilance officielle.
              </p>
            </Topic>

            <Topic title="Comparaison des modèles">
              <p>
                Quatre services sont interrogés séparément : Météo-France (AROME et ARPEGE), le DWD allemand (ICON), le
                centre européen ECMWF (IFS) et la NOAA américaine (GFS). Chacun prend son modèle le plus fin là où il
                existe, puis son modèle mondial.
              </p>
              <p>
                La moyenne et l’écart n’utilisent que les modèles qui donnent une valeur, et demandent au moins deux
                modèles. Les directions de vent sont moyennées en vecteurs.
              </p>
            </Topic>

            <Topic title="Note de bivouac">
              <p>
                Elle part de 10 et perd des points selon la pluie, la rafale la plus forte, le ressenti le plus froid,
                la rosée et l’énergie orageuse entre 20 h et 8 h. Le tableau de l’onglet Nuit montre ce que chacun
                retire. Les seuils sont les nôtres : ce n’est pas une mesure officielle.
              </p>
              <p>
                Une nuit est dite claire et calme avec moins de 25 % de nuages et moins de 10 km/h de vent en moyenne.
              </p>
            </Topic>

            <Topic title="Vues enregistrées">
              <p>
                Le bouton Vues garde la zone, les couches, le modèle, le lieu et l’heure. Tout reste dans ce navigateur :
                effacer ses données efface aussi les vues.
              </p>
            </Topic>

            <Topic title="Environnement">
              <p>
                Qualité de l’air, UV et pollens viennent de Copernicus CAMS, le débit des rivières de GloFAS. Les seuils
                de couleur sont indicatifs : ils ne remplacent ni un avis médical, ni une vigilance officielle. Une
                valeur absente est affichée comme absente, jamais remplacée par zéro.
              </p>
            </Topic>

            <Topic title="Fonds de carte">
              <p>
                Le Plan IGN n’est détaillé qu’en France. À l’étranger, il devient flou ou blanc quand on zoome :
                choisissez OpenStreetMap ou la photo aérienne.
              </p>
            </Topic>

            <Topic title="Relief et globe">
              <p>
                En relief, glissez deux doigts sur le pavé tactile : vers le haut ou le bas pour incliner la vue, sur le
                côté pour la tourner. Pincez pour zoomer. À la souris, la molette zoome et le bouton droit incline et
                tourne.
              </p>
              <p>
                Le relief de la carte et du globe vient de Mapterhorn. À l’échelle × 1, les altitudes sont réelles.
              </p>
              <p>
                Le soleil de l’heure choisie éclaire les nuages. Ceux du satellite sont à leur hauteur mesurée, ceux de
                la prévision à une hauteur schématique (1,4, 4,8 et 9 km). En 2D, ils restent transparents pour laisser
                lire la carte.
              </p>
              <p>
                Sur le globe, le soleil et la lune sont à leur place réelle. Le clair de lune est une simulation
                d’éclairage.
              </p>
            </Topic>

            <Topic title="Attributions">
              <p>
                Données Open-Meteo, Météo-France, DWD, ECMWF et NOAA (CC BY 4.0). Nuages observés et éclairs : données
                Meteosat EUMETSAT modifiées (CC BY 4.0). Fonds de carte © IGN Géoplateforme et © contributeurs
                OpenStreetMap. Relief © Mapterhorn. Image de la lune : NASA.
              </p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {LINKS.map(({ label, href }) => (
                  <li key={href}>
                    <a href={href} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </Topic>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
