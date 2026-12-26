'use client'

import { useDeferredValue, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import useSWR from 'swr'
import { Loader2, MapPin, Search, X } from 'lucide-react'
import { placeSubtitle, searchPlaces, type PlaceResult } from '@/lib/weather/point'
import { fmt } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

export interface PlaceSelection {
  name: string
  lng: number
  lat: number
  zoom?: number
  /** IANA time zone of the place (Open-Meteo geocoding). */
  timezone?: string
}

interface SearchBoxProps {
  onSelect: (place: PlaceSelection) => void
}

export function SearchBox({ onSelect }: SearchBoxProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  // The active option is scoped to the searched term, so a new result list starts on item 0
  // without an effect resetting state.
  const [activeState, setActiveState] = useState<{ term: string; index: number }>({ term: '', index: 0 })
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const deferred = useDeferredValue(query)
  const term = deferred.trim()
  const { data, error, isValidating } = useSWR<PlaceResult[]>(
    term.length >= 2 ? (['places', term] as [string, string]) : null,
    (key: [string, string]) => searchPlaces(key[1]),
    { keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 300_000 },
  )
  const results = data ?? []
  const showPanel = open && term.length >= 2
  const active = results.length === 0 ? 0 : Math.min(activeState.term === term ? activeState.index : 0, results.length - 1)
  const setActive = (update: number | ((previous: number) => number)) => {
    setActiveState((previous) => {
      const base = previous.term === term ? previous.index : 0
      const next = typeof update === 'function' ? update(base) : update
      const clamped = results.length === 0 ? 0 : Math.max(0, Math.min(results.length - 1, next))
      return { term, index: clamped }
    })
  }

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function pick(place: PlaceResult) {
    onSelect({ name: place.name, lng: place.longitude, lat: place.latitude, timezone: place.timezone })
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (results.length > 0) {
        setOpen(true)
        setActive((index) => (index + 1) % results.length)
      }
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length > 0) {
        setOpen(true)
        setActive((index) => (index - 1 + results.length) % results.length)
      }
      return
    }
    if (event.key === 'Enter') {
      if (showPanel && results[active]) {
        event.preventDefault()
        pick(results[active])
      }
      return
    }
    if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const loadingFirst = isValidating && results.length === 0 && !error

  return (
    <div
      ref={rootRef}
      className="relative w-full max-w-[330px]"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Rechercher un lieu, une commune…"
        aria-label="Rechercher un lieu"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="place-listbox"
        aria-autocomplete="list"
        aria-activedescendant={showPanel && results[active] ? `place-option-${results[active].id}` : undefined}
        autoComplete="off"
        spellCheck={false}
        className="h-9 w-full rounded-md border border-hairline bg-panel pl-9 pr-8 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-signal/70 focus:ring-2 focus:ring-signal/20"
      />
      {query.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setQuery('')
            setOpen(false)
            inputRef.current?.focus()
          }}
          aria-label="Effacer la recherche"
          className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-[4px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}

      {showPanel && (
        <div className="mc-enter absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border border-hairline bg-popover shadow-2xl">
          {loadingFirst ? (
            <p className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Recherche en cours…
            </p>
          ) : error ? (
            <p className="px-3 py-3 text-xs text-muted-foreground">
              Recherche indisponible pour le moment. Réessayez dans un instant.
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-xs leading-relaxed text-muted-foreground">
              Aucun lieu trouvé. Essayez « Blois », « Orléans », « Sologne »…
            </p>
          ) : (
            <>
              <ul id="place-listbox" role="listbox" aria-label="Résultats de recherche">
                {results.map((place, index) => (
                  <li key={place.id} role="presentation">
                    <button
                      type="button"
                      id={`place-option-${place.id}`}
                      role="option"
                      aria-selected={index === active}
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => pick(place)}
                      className={cn(
                        'flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors',
                        index === active ? 'bg-accent' : 'hover:bg-accent/60',
                      )}
                    >
                      <MapPin className="size-3.5 shrink-0 text-signal" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium leading-tight text-foreground">
                          {place.name}
                        </span>
                        <span className="block truncate font-mono text-[10px] text-muted-foreground">
                          {placeSubtitle(place)}
                        </span>
                      </span>
                      <span className="hidden shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground/70 sm:inline sm:flex-col sm:items-end">
                        <span>{fmt(place.latitude, 2)}° N</span>
                        <span>{fmt(place.longitude, 2)}° E</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="border-t border-hairline px-3 py-1.5 font-mono text-[9px] text-muted-foreground/70">
                Géocodage · Open-Meteo · ↑ ↓ pour parcourir, Entrée pour choisir
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
