import { useRef, useEffect, useState } from 'react'
import { Search, Plus, Music, Edit2, Play } from 'lucide-react'
import { useDjEngine } from '../../context/DjEngineContext'

export default function DjTrackList({ onEditTrack, onOpenTrackSlicer }) {
  const { state, loadAudioFile } = useDjEngine()
  const [searchQuery, setSearchQuery] = useState('')
  const [tracks, setTracks] = useState([])
  const fileInputRef = useRef(null)

  // Handle file imports
  const handleAddFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    for (const file of files) {
      const result = await loadAudioFile(file, 'deck1')
      if (result.ok) {
        setTracks(prev => [...prev, {
          id: Math.random(),
          name: file.name,
          duration: result.audioBuffer.duration,
          bpm: result.bpm,
          waveformData: result.waveformData,
        }])
      }
    }
  }

  const drawMiniWaveform = (canvas, waveformData) => {
    if (!canvas || !waveformData) return
    
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const { bass, mids, highs } = waveformData

    ctx.fillStyle = '#070709'
    ctx.fillRect(0, 0, width, height)

    if (!bass || !mids || !highs) return

    const centerY = height / 2
    const pixelsPerSample = width / bass.length

    // Compact 3-band RGB render (Rekordbox style)
    for (let i = 0; i < Math.min(bass.length, 100); i++) {
      const x = (i / 100) * width
      
      // Bass (red-orange)
      if (bass[i] > 0) {
        ctx.fillStyle = '#FF4522'
        const h = bass[i] * height * 0.3
        ctx.fillRect(x, centerY - h, pixelsPerSample, h)
      }
      
      // Mids (emerald)
      if (mids[i] > 0) {
        ctx.fillStyle = '#22C55E'
        const h = mids[i] * height * 0.25
        ctx.fillRect(x, centerY - (h * 0.5), pixelsPerSample, h * 0.5)
      }
      
      // Highs (cyan)
      if (highs[i] > 0) {
        ctx.fillStyle = '#38BDF8'
        const h = highs[i] * height * 0.2
        ctx.fillRect(x, centerY - (h * 0.3), pixelsPerSample, h * 0.3)
      }
    }
  }

  return (
    <div 
      className="h-full flex flex-col"
      style={{ 
        backgroundColor: '#070709'
      }}
    >
      {/* Toolbar */}
      <div 
        className="flex-shrink-0 flex items-center gap-2 px-3 py-2"
        style={{ 
          height: '44px',
          backgroundColor: '#16181E',
          borderBottom: '1px solid #1E2028'
        }}
      >
        <span 
          className="text-xs font-semibold tracking-widest"
          style={{ 
            color: '#06B6D4',
            fontSize: '10px',
            fontWeight: '600'
          }}
        >
          TRACK LIST ({tracks.length})
        </span>
        
        <div className="flex-1" />
        
        <label 
          className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold transition cursor-pointer"
          style={{ 
            backgroundColor: '#1E2028',
            border: '1px solid #2a2a30',
            borderRadius: '2px',
            color: '#888',
            fontSize: '10px',
            fontWeight: '600'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#06B6D4'
            e.currentTarget.style.borderColor = '#06B6D4'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = '#888'
            e.currentTarget.style.borderColor = '#2a2a30'
          }}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>+ ADD FILES</span>
          <input 
            ref={fileInputRef}
            type="file" 
            multiple 
            accept=".mp3,.wav,.flac,.aiff,.ogg,.m4a" 
            onChange={handleAddFiles}
            className="hidden"
          />
        </label>

        {tracks.length > 0 && (
          <button 
            onClick={() => onOpenTrackSlicer?.()}
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              fontSize: '10px',
              fontWeight: '600'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#F59E0B'
              e.currentTarget.style.borderColor = '#F59E0B'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#888'
              e.currentTarget.style.borderColor = '#2a2a30'
            }}
          >
            <Edit2 className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span>EDIT</span>
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div 
        className="flex-shrink-0 px-3 py-2"
        style={{ 
          backgroundColor: '#0F1014',
          borderBottom: '1px solid #1E2028'
        }}
      >
        <div className="relative flex items-center">
          <Search className="absolute left-2.5 h-3.5 w-3.5" size={14} style={{ color: '#666' }} strokeWidth={2.5} />
          <input
            type="text"
            placeholder="Search tracks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-3 py-1.5 text-xs outline-none transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#DDD',
              fontSize: '11px'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#06B6D4'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#2a2a30'
            }}
          />
        </div>
      </div>

      {/* Track Table */}
      <div className="flex-1 overflow-y-auto" style={{ backgroundColor: '#0F1014' }}>
        {tracks.length === 0 ? (
          <div 
            className="flex flex-col items-center justify-center h-full text-center"
            style={{ color: '#555' }}
          >
            <Music className="h-12 w-12 mb-2" size={48} strokeWidth={1} style={{ opacity: 0.3 }} />
            <p className="text-xs font-semibold" style={{ fontSize: '11px', marginBottom: '4px' }}>No tracks loaded</p>
            <p className="text-xs" style={{ fontSize: '10px', color: '#444' }}>Add audio files to get started</p>
          </div>
        ) : (
          <table className="w-full text-xs" style={{ fontSize: '11px' }}>
            <thead className="sticky top-0" style={{ backgroundColor: '#16181E', borderBottom: '1px solid #1E2028', height: '28px' }}>
              <tr style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '0.08em', color: '#888' }}>
                <th className="px-2 py-1 text-left w-10">#</th>
                <th className="px-2 py-1 text-left" style={{ width: '120px' }}>KEY</th>
                <th className="px-2 py-1 text-left flex-1">PREVIEW</th>
                <th className="px-2 py-1 text-left w-14">BPM</th>
                <th className="px-2 py-1 text-left flex-1" style={{ minWidth: '200px' }}>TITLE</th>
                <th className="px-2 py-1 text-left w-16">TIME</th>
                <th className="px-2 py-1 text-center w-20">LOAD</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((track, idx) => (
                <TrackRow 
                  key={track.id} 
                  index={idx + 1}
                  track={track}
                  onDraw={drawMiniWaveform}
                  onEdit={() => onEditTrack?.(track)}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function TrackRow({ index, track, onDraw, onEdit }) {
  const canvasRef = useRef(null)
  const { loadAudioFile } = useDjEngine()
  const [isHovered, setIsHovered] = useState(false)

  useEffect(() => {
    if (canvasRef.current && track.waveformData) {
      onDraw(canvasRef.current, track.waveformData)
    }
  }, [track.waveformData, onDraw])

  return (
    <tr 
      className="transition"
      style={{ 
        height: '30px',
        backgroundColor: isHovered ? '#161A22' : 'transparent',
        borderBottom: '1px solid #1E2028',
        cursor: 'pointer'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Index */}
      <td 
        className="px-2 py-0.5 font-mono"
        style={{ 
          fontSize: '10px',
          color: '#666',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        {index}
      </td>

      {/* Key */}
      <td 
        className="px-2 py-0.5 font-mono"
        style={{ 
          fontSize: '10px',
          color: '#888',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        Cm
      </td>

      {/* Miniature Waveform (clickable for preview) */}
      <td className="px-2 py-0.5">
        <canvas 
          ref={canvasRef}
          width={120}
          height={22}
          className="cursor-pointer transition"
          style={{ 
            backgroundColor: '#070709',
            border: '1px solid #1E2028',
            borderRadius: '2px',
            height: '22px',
            imageRendering: 'pixelated',
            opacity: isHovered ? 1 : 0.8
          }}
          title="Click to preview"
        />
      </td>

      {/* BPM */}
      <td 
        className="px-2 py-0.5 font-mono"
        style={{ 
          fontSize: '11px',
          color: isHovered ? '#06B6D4' : '#888',
          fontVariantNumeric: 'tabular-nums',
          fontWeight: '500'
        }}
      >
        {track.bpm.toFixed(2)}
      </td>

      {/* Track Title */}
      <td 
        className="px-2 py-0.5 font-mono truncate"
        style={{ 
          fontSize: '11px',
          color: isHovered ? '#06B6D4' : '#AAA',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        {track.name}
      </td>

      {/* Duration */}
      <td 
        className="px-2 py-0.5 font-mono"
        style={{ 
          fontSize: '10px',
          color: '#888',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        {formatTime(track.duration)}
      </td>

      {/* Load Buttons */}
      <td className="px-2 py-0.5">
        <div 
          className="flex gap-1 justify-center transition"
          style={{ 
            opacity: isHovered ? 1 : 0,
            pointerEvents: isHovered ? 'auto' : 'none'
          }}
        >
          <button 
            className="h-6 w-6 flex items-center justify-center transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              fontSize: '10px',
              fontWeight: '600'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.1)'
              e.currentTarget.style.borderColor = '#06B6D4'
              e.currentTarget.style.color = '#06B6D4'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#1E2028'
              e.currentTarget.style.borderColor = '#2a2a30'
              e.currentTarget.style.color = '#888'
            }}
          >
            1
          </button>
          <button 
            className="h-6 w-6 flex items-center justify-center transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              fontSize: '10px',
              fontWeight: '600'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.1)'
              e.currentTarget.style.borderColor = '#F59E0B'
              e.currentTarget.style.color = '#F59E0B'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#1E2028'
              e.currentTarget.style.borderColor = '#2a2a30'
              e.currentTarget.style.color = '#888'
            }}
          >
            2
          </button>
        </div>
      </td>
    </tr>
  )
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
