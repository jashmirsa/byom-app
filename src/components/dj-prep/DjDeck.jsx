import { useRef, useState, useEffect } from 'react'
import { Play, Pause } from 'lucide-react'
import { useDjEngine } from '../../context/DjEngineContext'

const HOT_CUE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
const HOT_CUE_COLORS = {
  'A': '#EC4899', 'B': '#A855F7', 'C': '#3B82F6', 'D': '#10B981',
  'E': '#FBBF24', 'F': '#F97316', 'G': '#EF4444', 'H': '#06B6D4',
}

// Custom SVG Jog Wheel Component
function JogWheel({ deckId, bpm, pitch, playing }) {
  const svgRef = useRef(null)
  const wheelRotation = playing ? (bpm * 360 / 60) % 360 : 0

  return (
    <svg 
      ref={svgRef}
      width="116" 
      height="116" 
      viewBox="0 0 116 116"
      style={{ overflow: 'visible' }}
    >
      {/* Outer vinyl ring (dark) */}
      <circle cx="58" cy="58" r="56" fill="#0a0a0a" stroke="#1a1a1a" strokeWidth="1" />
      
      {/* Vinyl grooves (decorative) */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle 
          key={i}
          cx="58" 
          cy="58" 
          r={52 - i * 8} 
          fill="none" 
          stroke="#1a1a1a" 
          strokeWidth="0.5"
        />
      ))}

      {/* LED ring glow (cyan for deck1, amber for deck2) */}
      <circle 
        cx="58" 
        cy="58" 
        r="54"
        fill="none"
        stroke={deckId === 'deck1' ? '#06B6D4' : '#F59E0B'}
        strokeWidth="2"
        opacity="0.6"
        style={{
          filter: deckId === 'deck1' ? 
            'drop-shadow(0 0 8px rgba(6, 182, 212, 0.4))' : 
            'drop-shadow(0 0 8px rgba(245, 158, 11, 0.4))'
        }}
      />

      {/* Center circle */}
      <circle cx="58" cy="58" r="28" fill="#111216" stroke="#1E2028" strokeWidth="1" />

      {/* Rotating needle (white) synced to playback */}
      <g style={{ transform: `rotate(${wheelRotation}deg)`, transformOrigin: '58px 58px', transition: 'transform 0.1s linear' }}>
        <line x1="58" y1="20" x2="58" y2="35" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* BPM + Pitch Display (LCD-style) */}
      <text 
        x="58" 
        y="52" 
        textAnchor="middle"
        fontSize="11"
        fontFamily="'JetBrains Mono', monospace"
        fontWeight="bold"
        fill="#06B6D4"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {bpm.toFixed(2)}
      </text>
      <text 
        x="58" 
        y="65" 
        textAnchor="middle"
        fontSize="9"
        fontFamily="'JetBrains Mono', monospace"
        fill="#888888"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {pitch >= 0 ? '+' : ''}{(pitch * 10).toFixed(1)}%
      </text>
    </svg>
  )
}

export default function DjDeck({ deckId = 'deck1' }) {
  const { state, togglePlayDeck, setPitch, setHotCue, jumpToHotCue } = useDjEngine()
  const deckState = state[deckId]
  const isDecking1 = deckId === 'deck1'
  const accentColor = isDecking1 ? '#06B6D4' : '#F59E0B'
  const accentRGB = isDecking1 ? 'rgba(6, 182, 212, 0.1)' : 'rgba(245, 158, 11, 0.1)'

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden" style={{ backgroundColor: '#0F1014', borderRight: isDecking1 ? '1px solid #1E2028' : 'none' }}>
      {/* Deck Header Strip */}
      <div 
        className="flex-shrink-0 flex items-center gap-2 px-2 py-1.5"
        style={{ 
          height: '44px',
          backgroundColor: '#16181E',
          borderBottom: '1px solid #1E2028'
        }}
      >
        {/* Deck Badge */}
        <div 
          className="flex-shrink-0 flex items-center justify-center font-mono font-bold text-xs flex-col"
          style={{ 
            width: '34px',
            height: '34px',
            backgroundColor: accentRGB,
            border: `1px solid ${accentColor}`,
            borderRadius: '2px',
            color: accentColor
          }}
        >
          <div style={{ fontSize: '14px', fontWeight: 'bold' }}>{isDecking1 ? '1' : '2'}</div>
        </div>

        {/* Cover Art Square */}
        <div 
          className="flex-shrink-0"
          style={{ 
            width: '34px',
            height: '34px',
            backgroundColor: '#070709',
            border: '1px solid #1E2028',
            borderRadius: '2px'
          }} 
        />

        {/* Track Info */}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-white truncate" style={{ fontSize: '11px' }}>{deckState.trackTitle || '—'}</p>
          <p className="text-xs truncate" style={{ fontSize: '10px', color: '#888' }}>{deckState.artist || '—'}</p>
        </div>

        {/* BPM + Key + Sync Buttons */}
        <div className="flex-shrink-0 flex gap-1.5">
          <div 
            className="px-1.5 py-0.5 text-xs font-mono font-semibold"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              fontSize: '10px',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {deckState.bpm.toFixed(2)}
          </div>
          {deckState.key && (
            <div 
              className="px-1.5 py-0.5 text-xs font-mono font-semibold"
              style={{ 
                backgroundColor: '#1E2028',
                border: '1px solid #2a2a30',
                borderRadius: '2px',
                color: accentColor,
                fontSize: '10px'
              }}
            >
              {deckState.key}
            </div>
          )}
          <button 
            className="px-1.5 py-0.5 text-xs font-semibold transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              fontSize: '10px',
              fontWeight: 600
            }}
            onMouseEnter={(e) => e.target.style.color = accentColor}
            onMouseLeave={(e) => e.target.style.color = '#888'}
          >
            SYNC
          </button>
        </div>

        {/* Countdown Time */}
        <div 
          className="flex-shrink-0 font-mono text-xs"
          style={{ 
            color: accentColor,
            fontSize: '11px',
            fontVariantNumeric: 'tabular-nums',
            fontWeight: '500'
          }}
        >
          {formatTime(deckState.duration - deckState.currentTime)}
        </div>
      </div>

      {/* Miniature Waveform Overview */}
      <div 
        className="flex-shrink-0 h-5"
        style={{ 
          backgroundColor: '#070709',
          borderBottom: '1px solid #1E2028'
        }}
      />

      {/* Main Control Strip */}
      <div className="flex-1 flex flex-col gap-1.5 px-2 py-1.5" style={{ backgroundColor: '#0F1014' }}>
        {/* Beat Loop Controls */}
        <div 
          className="flex-shrink-0 flex items-center gap-0.5 text-xs"
          style={{ 
            height: '22px',
            color: '#888',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '10px'
          }}
        >
          <button 
            className="px-1.5 py-0.5 transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888'
            }}
            onMouseEnter={(e) => e.target.style.color = accentColor}
            onMouseLeave={(e) => e.target.style.color = '#888'}
          >
            &lt;
          </button>
          <div 
            className="px-1.5 py-0.5"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#AAA',
              fontWeight: '600'
            }}
          >
            16
          </div>
          <button 
            className="px-1.5 py-0.5 transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888'
            }}
            onMouseEnter={(e) => e.target.style.color = accentColor}
            onMouseLeave={(e) => e.target.style.color = '#888'}
          >
            &gt;
          </button>
          <span style={{ marginLeft: '4px', color: '#555' }}>|</span>
          {['IN', 'OUT', 'SLIP'].map((label) => (
            <button 
              key={label}
              className="px-1.5 py-0.5 transition"
              style={{ 
                backgroundColor: '#1E2028',
                border: '1px solid #2a2a30',
                borderRadius: '2px',
                color: '#888',
                fontSize: '9px',
                fontWeight: '500'
              }}
              onMouseEnter={(e) => e.target.style.color = accentColor}
              onMouseLeave={(e) => e.target.style.color = '#888'}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Hot Cue Matrix (2x4 Grid) */}
        <div 
          className="grid gap-0.5"
          style={{ 
            gridTemplateColumns: 'repeat(4, 1fr)',
            gridTemplateRows: 'repeat(2, 1fr)',
            height: '44px'
          }}
        >
          {HOT_CUE_LABELS.map((label, idx) => (
            <button
              key={label}
              onClick={() => setHotCue(deckId, label)}
              className="relative text-xs font-bold transition overflow-hidden"
              style={{ 
                backgroundColor: '#1E2028',
                border: `1px solid #2a2a30`,
                borderRadius: '2px',
                color: '#888',
                fontSize: '9px',
                fontWeight: '600',
                borderLeft: `2px solid ${HOT_CUE_COLORS[label]}`
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = `${HOT_CUE_COLORS[label]}20`
                e.currentTarget.style.color = HOT_CUE_COLORS[label]
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#1E2028'
                e.currentTarget.style.color = '#888'
              }}
              title={`Hot Cue ${label}`}
            >
              <div style={{ fontSize: '8px', fontWeight: '600' }}>{label}</div>
              <div style={{ fontSize: '7px', color: '#555' }}>00:34</div>
            </button>
          ))}
        </div>

        {/* Transport + Jog Row */}
        <div className="flex-1 flex items-center justify-center gap-3">
          {/* CUE Button (Amber ring) */}
          <button 
            className="flex-shrink-0 flex items-center justify-center transition"
            style={{ 
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              border: `2px solid ${isDecking1 ? '#F59E0B' : '#F59E0B'}`,
              backgroundColor: 'rgba(245, 158, 11, 0.08)',
              color: '#F59E0B',
              fontSize: '10px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.15)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.08)'}
            title="Cue Point"
          >
            CUE
          </button>

          {/* PLAY/PAUSE Button (Green ring) */}
          <button 
            onClick={() => togglePlayDeck(deckId)}
            className="flex-shrink-0 flex items-center justify-center transition"
            style={{ 
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              border: `2px solid ${deckState.playing ? '#10B981' : 'rgba(16, 185, 129, 0.5)'}`,
              backgroundColor: deckState.playing ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.05)',
              color: deckState.playing ? '#10B981' : 'rgba(16, 185, 129, 0.7)',
              cursor: 'pointer'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.15)'
              e.currentTarget.style.borderColor = '#10B981'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = deckState.playing ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.05)'
              e.currentTarget.style.borderColor = deckState.playing ? '#10B981' : 'rgba(16, 185, 129, 0.5)'
            }}
            title={deckState.playing ? 'Pause' : 'Play'}
          >
            {deckState.playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>

          {/* Custom SVG Jog Wheel */}
          <div style={{ flex: '0 0 auto' }}>
            <JogWheel deckId={deckId} bpm={deckState.bpm} pitch={deckState.pitch} playing={deckState.playing} />
          </div>
        </div>

        {/* Pitch Fader + Master Tempo */}
        <div 
          className="flex-shrink-0 flex flex-col items-center gap-1"
          style={{ height: '48px' }}
        >
          <div 
            className="font-mono text-xs"
            style={{ 
              color: '#888',
              fontSize: '10px',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {(deckState.pitch * 10).toFixed(1)}%
          </div>
          <input
            type="range"
            min="-100"
            max="100"
            value={deckState.pitch * 10}
            onChange={(e) => setPitch(deckId, parseFloat(e.target.value) / 10)}
            className="flex-1 w-6 cursor-pointer"
            style={{
              accentColor: accentColor,
              writingMode: 'vertical-rl'
            }}
            title="Pitch/Tempo"
          />
          <button 
            className="text-xs font-semibold transition"
            style={{ 
              backgroundColor: '#1E2028',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              color: '#888',
              padding: '2px 6px',
              fontSize: '9px',
              fontWeight: '600'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = accentColor
              e.currentTarget.style.borderColor = accentColor
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#888'
              e.currentTarget.style.borderColor = '#2a2a30'
            }}
            title="Master Tempo"
          >
            MT
          </button>
        </div>
      </div>
    </div>
  )
}

function formatTime(seconds) {
  const sign = seconds >= 0 ? '-' : '+'
  const absSeconds = Math.abs(seconds)
  const mins = Math.floor(absSeconds / 60)
  const secs = (absSeconds % 60).toFixed(1)
  return `${sign}${mins}:${secs.padStart(4, '0')}`
}
