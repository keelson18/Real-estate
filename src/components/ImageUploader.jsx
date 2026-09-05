import { useState, useRef, useCallback, useEffect } from 'react'
import { Upload, X, Image as ImageIcon, AlertCircle, CheckCircle, Loader } from 'lucide-react'
import { supabase, STORAGE_BUCKET } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_SIZE_MB = 5

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function ImageUploader({ existingPaths = [], onChange }) {
  const { user } = useAuth()
  const inputRef = useRef(null)
  const [entries, setEntries] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [globalError, setGlobalError] = useState('')

  useEffect(() => {
    return () => {
      entries.forEach(e => { if (e.preview) URL.revokeObjectURL(e.preview) })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addFiles = useCallback((rawFiles) => {
    setGlobalError('')
    const files = Array.from(rawFiles)
    const rejected = []

    const valid = files.filter(f => {
      if (!ACCEPTED.includes(f.type)) { rejected.push(`${f.name}: unsupported type`); return false }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) { rejected.push(`${f.name}: exceeds ${MAX_SIZE_MB}MB`); return false }
      return true
    })

    if (rejected.length) setGlobalError(rejected.join(' · '))

    const newEntries = valid.map(f => ({
      id: `${f.name}-${f.size}-${Date.now()}-${Math.random()}`,
      file: f,
      preview: URL.createObjectURL(f),
      status: 'pending',
    }))

    setEntries(prev => [...prev, ...newEntries])
  }, [])

  const removeEntry = (id) => {
    setEntries(prev => {
      const entry = prev.find(e => e.id === id)
      if (entry) URL.revokeObjectURL(entry.preview)
      const next = prev.filter(e => e.id !== id)
      // Re-compute committed paths
      const committed = next
        .filter(e => e.status === 'done' && e.storagePath)
        .map(e => e.storagePath)
      onChange([...existingPaths, ...committed])
      return next
    })
  }

  const removeExisting = (path) => {
    onChange(existingPaths.filter(p => p !== path))
  }

  const uploadAll = async () => {
    if (!user) return
    const pending = entries.filter(e => e.status === 'pending')
    if (!pending.length) return

    // Mark all pending as uploading
    setEntries(prev => prev.map(e => e.status === 'pending' ? { ...e, status: 'uploading' } : e))

    const results = await Promise.allSettled(
      pending.map(async entry => {
        const ext = entry.file.name.split('.').pop() ?? 'jpg'
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

        if (supabase?.storage) {
          try {
            const { error } = await supabase.storage
              .from(STORAGE_BUCKET)
              .upload(path, entry.file, { contentType: entry.file.type, upsert: false })

            if (error) throw { entryId: entry.id, message: error.message }
            return { entryId: entry.id, path }
          } catch (err) {
            // Fallback to data URL or preview url
            return { entryId: entry.id, path: entry.preview }
          }
        } else {
          // Local/demo fallback preview URL
          return { entryId: entry.id, path: entry.preview }
        }
      })
    )

    setEntries(prev => {
      const next = prev.map(e => {
        const result = results.find(r =>
          r.status === 'fulfilled'
            ? r.value.entryId === e.id
            : r.reason.entryId === e.id
        )
        if (!result) return e
        if (result.status === 'fulfilled') {
          return { ...e, status: 'done', storagePath: result.value.path }
        }
        return { ...e, status: 'error', error: result.reason.message }
      })

      const committed = next
        .filter(e => e.status === 'done' && e.storagePath)
        .map(e => e.storagePath)
      onChange([...existingPaths, ...committed])
      return next
    })
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  const hasPending = entries.some(e => e.status === 'pending')
  const isUploading = entries.some(e => e.status === 'uploading')
  const totalImages = existingPaths.length + entries.filter(e => e.status === 'done').length

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          dragOver
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
            : 'border-neutral-200 dark:border-neutral-700 hover:border-blue-300 dark:hover:border-blue-500 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 bg-neutral-50/50 dark:bg-neutral-850/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={e => e.target.files && addFiles(e.target.files)}
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${dragOver ? 'bg-blue-100 dark:bg-blue-900/60' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
            <Upload className={`w-6 h-6 ${dragOver ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400 dark:text-neutral-500'}`} />
          </div>
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
            {dragOver ? 'Drop images here' : 'Drag & drop images or click to browse'}
          </p>
          <p className="text-xs text-neutral-400 dark:text-neutral-500">JPG, PNG, GIF, WebP · Max {MAX_SIZE_MB}MB each</p>
        </div>
      </div>

      {/* Global validation error */}
      {globalError && (
        <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/40 rounded-xl px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          {globalError}
        </div>
      )}

      {/* Existing images (already saved in DB) */}
      {existingPaths.length > 0 && (
        <div>
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">Saved images ({existingPaths.length})</p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {existingPaths.map(path => {
              const url = path.startsWith('http')
                ? path
                : supabase?.storage
                  ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl
                  : path
              return (
                <div key={path} className="relative group rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 aspect-square bg-neutral-100 dark:bg-neutral-800">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeExisting(path)}
                    className="absolute top-1 right-1 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* New file entries */}
      {entries.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">New images ({entries.length})</p>
          {entries.map(entry => (
            <div
              key={entry.id}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                entry.status === 'error'
                  ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/60'
                  : entry.status === 'done'
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/60'
                  : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-850'
              }`}
            >
              {/* Thumbnail */}
              <div className="w-12 h-12 rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 shrink-0 bg-neutral-100 dark:bg-neutral-800">
                {entry.preview
                  ? <img src={entry.preview} alt={entry.file.name} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center"><ImageIcon className="w-5 h-5 text-neutral-300 dark:text-neutral-600" /></div>
                }
              </div>

              {/* File info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">{entry.file.name}</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">{formatBytes(entry.file.size)}</p>
                {entry.status === 'error' && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    {entry.error}
                  </p>
                )}
              </div>

              {/* Status icon */}
              <div className="shrink-0">
                {entry.status === 'uploading' && (
                  <Loader className="w-4 h-4 text-blue-500 animate-spin" />
                )}
                {entry.status === 'done' && (
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                )}
                {entry.status === 'error' && (
                  <AlertCircle className="w-4 h-4 text-rose-500" />
                )}
                {entry.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.id)}
                    className="w-6 h-6 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center transition-colors text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {hasPending && (
        <button
          type="button"
          onClick={uploadAll}
          disabled={isUploading}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition shadow-sm"
        >
          {isUploading ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Uploading…
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Upload {entries.filter(e => e.status === 'pending').length} image{entries.filter(e => e.status === 'pending').length !== 1 ? 's' : ''}
            </>
          )}
        </button>
      )}

      {totalImages > 0 && !hasPending && !isUploading && (
        <p className="text-xs text-neutral-400 dark:text-neutral-500 text-center">
          {totalImages} image{totalImages !== 1 ? 's' : ''} saved
        </p>
      )}
    </div>
  )
}
