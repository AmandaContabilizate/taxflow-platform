'use client'

import { UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'

export function AnnualDropzone({ file, onPick }: { file: File | null; onPick: (f: File | undefined) => void }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          onPick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          onPick(e.dataTransfer.files?.[0])
        }}
        className="p-3.5 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer transition hover:opacity-90 text-center"
        style={{
          background: dragging ? 'var(--hero-info)' : 'var(--card)',
          borderColor: dragging || file ? 'var(--sky)' : 'var(--border-strong)',
        }}
      >
        <UploadCloud size={20} style={{ color: dragging || file ? 'var(--sky)' : 'var(--ink-400)' }} />
        {file ? (
          <>
            <div className="text-[12px] font-bold" style={{ color: 'var(--ink-900)' }}>
              {file.name}
            </div>
            <div className="text-[10.5px]" style={{ color: 'var(--ink-500)' }}>
              {(file.size / 1024).toFixed(1)} KB • Clic para cambiar archivo
            </div>
          </>
        ) : (
          <>
            <div className="text-[12px] font-bold" style={{ color: 'var(--ink-900)' }}>
              {dragging ? '¡Suelta el archivo PDF aquí!' : 'Arrastra o selecciona el acuse en PDF'}
            </div>
            <div className="text-[10.5px]" style={{ color: 'var(--ink-500)' }}>
              Máximo 15 MB • Formato PDF
            </div>
          </>
        )}
      </div>
    </>
  )
}
