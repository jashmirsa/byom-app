import { useRef, useEffect, useState } from 'react'
import { Plus, Minus, Lock } from 'lucide-react'
import { useDjEngine } from '../../context/DjEngineContext'

// Rekordbox RGB colors for 3-band waveform
const WAVEFORM_COLORS = {
  bass: '#FF4522',      // Warm red-orange for lows
  mids: '#22C55E',      // Emerald for mids
  highs: '#38BDF8'      // Cyan for highs
}

export default function DjWaveformContainer() {
  const { state } = useDjEngine()
  const deck1CanvasRef = useRef(null)
  const deck2CanvasRef = useRef(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [beatGridLocked, setBeatGridLocked] = useState(true)

  // Draw 3-band RGB waveform on canvas (Rekordbox style)
  const drawWaveform = (canvas, waveformData, currentTime, duration, deckId) => {
    if (!canvas || !waveformData) return

    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const { bass, mids, highs } = waveformData

    // Dark background (recessed well)
    ctx.fillStyle = '#070709'
    ctx.fillRect(0, 0, width, height)

    if (!bass || !mids || !highs) return

    const centerY = height / 2
    const pixelsPerSample = width / bass.length

    // Draw 3-band RGB bars (Rekordbox style)
    for (let i = 0; i < Math.min(bass.length, width); i++) {
      const x = i * pixelsPerSample
      
      // Lows: Warm red-orange
      if (bass[i] > 0) {
        ctx.fillStyle = WAVEFORM_COLORS.bass
        const bassHeight = bass[i] * height * 0.35
        ctx.fillRect(x, centerY - bassHeight, pixelsPerSample, bassHeight)
      }
      
      // Mids: Emerald green
      if (mids[i] > 0) {
        ctx.fillStyle = WAVEFORM_COLORS.mids
        const midsHeight = mids[i] * height * 0.3
        ctx.fillRect(x, centerY - (midsHeight * 0.5), pixelsPerSample, midsHeight * 0.5)
      }
      
      // Highs: Cyan
      if (highs[i] > 0) {
        ctx.fillStyle = WAVEFORM_COLORS.highs
        const highsHeight = highs[i] * height * 0.25
        ctx.fillRect(x, centerY - (highsHeight * 0.3), pixelsPerSample, highsHeight * 0.3)
      }
    }

    // Draw shared playhead (vertical white line)
    if (duration > 0) {
      const playheadX = (currentTime / duration) * width
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(playheadX, 0)
      ctx.lineTo(playheadX, height)
      ctx.stroke()
    }

    // Draw beat grid (vertical tick lines)
    if (beatGridLocked) {
      const bpm = state[deckId]?.bpm || 120
      const beatDuration = (60 / bpm) * 1000
      const barDuration = beatDuration * 4

      for (let time = 0; time <= duration; time += barDuration) {
        const x = (time / duration) * width
        ctx.strokeStyle = 'rgba(100, 100, 108, 0.2)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
    }

    // Draw Hot Cue flags (A-H) as colored vertical lines
    const deckState = state[deckId]
    if (deckState?.hotCues) {
      const cueColors = {
        'A': '#EC4899', 'B': '#A855F7', 'C': '#3B82F6', 'D': '#10B981',
        'E': '#FBBF24', 'F': '#F97316', 'G': '#EF4444', 'H': '#06B6D4',
      }
      
      Object.entries(deckState.hotCues).forEach(([cueId, cue]) => {
        if (!cue || cue.time === undefined) return
        const x = (cue.time / duration) * width
        ctx.strokeStyle = cueColors[cueId] || '#888888'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      })
    }
  }

  useEffect(() => {
    drawWaveform(deck1CanvasRef.current, state.deck1.waveformData, state.deck1.currentTime, state.deck1.duration, 'deck1')
  }, [state.deck1])

  useEffect(() => {
    drawWaveform(deck2CanvasRef.current, state.deck2.waveformData, state.deck2.currentTime, state.deck2.duration, 'deck2')
  }, [state.deck2])

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: '#070709' }}>
      {/* Left Zoom Rail (12px) */}
      <div className="absolute left-0 top-0 h-full w-12 flex flex-col items-center justify-center gap-1" style={{ backgroundColor: '#0F1014', borderRight: '1px solid #1E2028', zIndex: 10 }}>
        <button 
          onClick={() => setZoomLevel(Math.min(4, zoomLevel * 1.2))}
          className="h-6 w-6 flex items-center justify-center transition"
          style={{ backgroundColor: '#1E2028', border: '1px solid #2a2a30', borderRadius: '2px', color: '#888' }}
        >
          <Plus className="h-3 w-3" strokeWidth={2.5} />
        </button>
        <div className="text-xs text-zinc-500 font-mono" style={{ fontSize: '9px', color: '#666' }}>{zoomLevel.toFixed(1)}x</div>
        <button 
          onClick={() => setZoomLevel(Math.max(0.5, zoomLevel / 1.2))}
          className="h-6 w-6 flex items-center justify-center transition"
          style={{ backgroundColor: '#1E2028', border: '1px solid #2a2a30', borderRadius: '2px', color: '#888' }}
        >
          <Minus className="h-3 w-3" strokeWidth={2.5} />
        </button>
        <div className="flex-1" />
        <button 
          onClick={() => setBeatGridLocked(!beatGridLocked)}
          className="h-6 w-6 flex items-center justify-center transition"
          style={{ 
            backgroundColor: beatGridLocked ? 'rgba(6, 182, 212, 0.1)' : '#1E2028',
            border: beatGridLocked ? '1px solid #06B6D4' : '1px solid #2a2a30',
            borderRadius: '2px',
            color: beatGridLocked ? '#06B6D4' : '#888'
          }}
        >
          <Lock className="h-3 w-3" strokeWidth={2.5} />
        </button>
      </div>

      {/* Deck 1 Waveform (50%) */}
      <div className="flex-1 flex flex-col pl-12 pr-2 py-1" style={{ borderBottom: '1px solid #1E2028' }}>
        <div className="flex items-center justify-between gap-2 px-2 py-1 text-xs" style={{ height: '20px' }}>
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold" style={{ fontSize: '11px', color: '#06B6D4' }}>1</span>
            <div className="h-4 w-4" style={{ backgroundColor: '#06B6D4', borderRadius: '1px' }} />
            <span className="font-mono font-semibold" style={{ fontSize: '10px', color: '#06B6D4' }}>44.1 Bars</span>
          </div>
          <span className="font-mono" style={{ fontSize: '11px', color: '#888', fontVariantNumeric: 'tabular-nums' }}>0:34.567</span>
        </div>
        <canvas 
          ref={deck1CanvasRef} 
          className="flex-1 w-full"
          style={{ imageRendering: 'pixelated', display: 'block' }}
        />
      </div>

      {/* Deck 2 Waveform (50%) */}
      <div className="flex-1 flex flex-col pl-12 pr-2 py-1">
        <div className="flex items-center justify-between gap-2 px-2 py-1 text-xs" style={{ height: '20px' }}>
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold" style={{ fontSize: '11px', color: '#F59E0B' }}>2</span>
            <div className="h-4 w-4" style={{ backgroundColor: '#F59E0B', borderRadius: '1px' }} />
            <span className="font-mono font-semibold" style={{ fontSize: '10px', color: '#F59E0B' }}>49.1 Bars</span>
          </div>
          <span className="font-mono" style={{ fontSize: '11px', color: '#888', fontVariantNumeric: 'tabular-nums' }}>0:12.345</span>
        </div>
        <canvas 
          ref={deck2CanvasRef} 
          className="flex-1 w-full"
          style={{ imageRendering: 'pixelated', display: 'block' }}
        />
      </div>
    </div>
  )
}
