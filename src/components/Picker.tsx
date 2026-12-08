import { useEffect, useId, useState, type ReactNode } from 'react'
import { GlassInput } from '@zakisheriff/liquid-glass'

interface PickerProps<T> {
  label: string
  placeholder: string
  value: T | null
  getText: (item: T) => string
  getKey: (item: T) => string
  search: (query: string) => T[]
  renderItem: (item: T) => ReactNode
  onChange: (item: T | null) => void
}

// Search-as-you-type picker (airports, airlines). Works with mouse, touch and keyboard.
export default function Picker<T>({ label, placeholder, value, getText, getKey, search, renderItem, onChange }: PickerProps<T>) {
  const [text, setText] = useState(value ? getText(value) : '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()

  // Follow changes made by the parent (e.g. "Clear" resets everything).
  useEffect(() => {
    setText(value ? getText(value) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const options = open ? search(text) : []

  const pick = (item: T) => {
    onChange(item)
    setText(getText(item))
    setOpen(false)
  }

  return (
    <div className="relative">
      <GlassInput
        type="search"
        intensity={4}
        placeholder={placeholder}
        value={text}
        role="combobox"
        aria-label={label}
        aria-expanded={open && options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options.length ? `${listId}-${active}` : undefined}
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
          setOpen(true)
          if (e.target.value === '') onChange(null)
        }}
        onClear={() => {
          setText('')
          onChange(null)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false)
          setText(value ? getText(value) : '')
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((i) => Math.min(i + 1, options.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter' && options[active]) {
            e.preventDefault()
            pick(options[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-auto rounded-2xl border border-white/10 bg-night/95 p-1 shadow-xl backdrop-blur"
        >
          {options.map((item, i) => (
            <li
              key={getKey(item)}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown (not click) so the input doesn't lose focus and close the list first
              onMouseDown={(e) => {
                e.preventDefault()
                pick(item)
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-xl px-3 py-2 text-sm ${i === active ? 'bg-white/10' : ''}`}
            >
              {renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}