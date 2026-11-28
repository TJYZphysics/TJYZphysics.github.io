import { useId, useRef, useState } from 'react'
import { Check, LibraryBig, Search, X } from 'lucide-react'
import { subscript } from './geometry'
import type { Material } from './types'

const filters = [
  { id: 'all', label: '全部' },
  { id: 'molecule', label: '分子' },
  { id: 'crystal', label: '晶体' },
] as const

type Filter = typeof filters[number]['id']
const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s−–-]/g, '')

export function matchMaterial(material: Material, query: string) {
  const key = normalize(query)
  const terms = [material.name, material.formula, material.id, material.family, ...(material.aliases ?? [])]
  if (material.kind === 'crystal') terms.push(material.phase, material.spaceGroup)
  return terms.some((term) => normalize(term).includes(key))
}

interface DirectoryProps {
  materials: Material[]
  selected: Material
  onSelect: (id: string) => void
}

export function MaterialDirectory({ materials, selected, onSelect }: DirectoryProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const filtered = materials.filter((material) =>
    (filter === 'all' || material.kind === filter) && matchMaterial(material, query))

  function open() {
    dialog.current?.showModal()
    search.current?.focus()
  }

  function choose(id: string) {
    onSelect(id)
    dialog.current?.close()
  }

  return (
    <>
      <button type="button" className="chem-button chem-button--primary chem-library-button" onClick={open} aria-haspopup="dialog">
        <LibraryBig aria-hidden="true" /> 物质目录 <span>{materials.length}</span>
      </button>
      <dialog ref={dialog} className="chem-directory" aria-labelledby={titleId}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        <div className="chem-directory__inner">
          <header className="chem-directory__heading">
            <h3 id={titleId}>物质目录</h3>
            <button type="button" aria-label="关闭物质目录" className="chem-icon-button" onClick={() => dialog.current?.close()}>
              <X aria-hidden="true" />
            </button>
          </header>
          <label className="chem-search">
            <Search aria-hidden="true" />
            <input ref={search} type="search" aria-label="搜索物质" placeholder="输入名称或化学式"
              value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <div className="chem-directory__filters">
            <div className="chem-segment" role="group" aria-label="筛选物质类型">
              {filters.map(({ id, label }) => <button type="button" key={id} aria-pressed={filter === id}
                onClick={() => setFilter(id)}>{label}</button>)}
            </div>
            <span role="status">{filtered.length} 种物质</span>
          </div>
          {filtered.length ? (
            <ul className="chem-directory__list">
              {filtered.map((material) => (
                <li key={material.id}>
                  <button type="button" aria-current={material.id === selected.id ? 'true' : undefined}
                    onClick={() => choose(material.id)}>
                    <span><strong>{material.name}</strong><small>{material.family}</small></span>
                    <span className="chem-directory__formula">{subscript(material.formula)}</span>
                    {material.id === selected.id && <Check aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="chem-directory__empty">没有匹配的物质。试试其他名称、分子式或分类。</p>
          )}
        </div>
      </dialog>
    </>
  )
}
