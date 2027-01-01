'use client'

import { useDeferredValue, useRef, useState, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import { Search, X } from 'lucide-react'
import { usePlaceSearch } from '@/frontend/api/hooks'
import { useLanguage } from '@/frontend/language/language-context'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import type { Place } from '@/shared/forecast'

export function SearchField() {
  const { selectPlace } = useWorkspace()
  const { id: language, text, describeError } = useLanguage()
  const words = text.search
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const term = useDeferredValue(query).trim()
  const { data: places = [], error, isLoading } = usePlaceSearch(term)
  const expanded = open && term.length >= 2
  const current = Math.min(active, Math.max(0, places.length - 1))

  function pick(place: Place) {
    const { id, name, longitude: lng, latitude: lat, timeZone } = place
    selectPlace({ id, name, language, lng, lat, timeZone })
    setQuery('')
    setOpen(false)
    input.current?.blur()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'Enter' && expanded && places[current]) {
      event.preventDefault()
      pick(places[current])
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && places.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActive((current + (event.key === 'ArrowDown' ? 1 : -1) + places.length) % places.length)
    }
  }

  let message: string | null = null
  if (error) message = describeError(error)
  else if (isLoading && places.length === 0) message = words.running
  else if (places.length === 0) message = words.none

  return (
    <div className="relative w-full sm:max-w-64" onBlur={() => setOpen(false)}>
      <Search
        className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
        aria-hidden
      />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={words.label}
        aria-expanded={expanded}
        aria-controls="place-list"
        aria-autocomplete="list"
        aria-activedescendant={expanded && places[current] ? `place-${places[current].id}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={words.label}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        className="h-7 w-full text-ellipsis rounded-md bg-surface pl-7 pr-7 shadow-control outline-none placeholder:text-ink-3 focus:ring-3 focus:ring-accent/35"
      />
      {query && (
        <button
          type="button"
          aria-label={words.clear}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setQuery('')}
          className="absolute right-1.5 top-1/2 grid size-4 -translate-y-1/2 place-items-center rounded-full bg-ink-3 text-window"
        >
          <X className="size-3" aria-hidden />
        </button>
      )}

      {expanded && (
        // Keeps the focus in the field while the list is clicked.
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute right-0 top-full z-50 mt-1.5 w-full rounded-lg bg-surface/95 p-1 shadow-menu backdrop-blur-xl sm:w-80"
        >
          {message ? (
            <p className="px-2 py-1.5 text-ink-2">{message}</p>
          ) : (
            <ul id="place-list" role="listbox" aria-label={words.results}>
              {places.map((place, index) => (
                <li
                  key={place.id}
                  id={`place-${place.id}`}
                  role="option"
                  aria-selected={index === current}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => pick(place)}
                  className={clsx('cursor-default rounded-[5px] px-2 py-1', index === current && 'bg-accent text-white')}
                >
                  <span className="block truncate">{place.name}</span>
                  <span className={clsx('block truncate text-xs', index === current ? 'text-white' : 'text-ink-2')}>
                    {place.area}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
