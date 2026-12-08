import { useState } from 'react'
import { useDjEngine } from '../../context/DjEngineContext'

export default function DjMixer() {
  const { state, setCrossfader, setMasterVolume } = useDjEngine()
  const [hoveredFader, setHoveredFader] = useState(null)

  return (
    <div 
      className="flex flex-col items-center justify-center gap-2"
      style={{ 
        width: '100%',
        height: '100%',
        backgroundColor: '#0F1014',
        padding: '8px 4px'
      }}
    >
      {/* Crossfader Label */}
      <div 
        className="text-xs font-semibold tracking-widest"
        style={{ 
          color: '#888',
          fontSize: '9px',
          fontWeight: '600'
        }}
      >
        X-FADER
      </div>

      {/* Crossfader Slider (Vertical) */}
      <input
        type="range"
        min="-100"
        max="100"
        value={state.crossfader * 100 || 0}
        onChange={(e) => setCrossfader(parseFloat(e.target.value) / 100)}
        onMouseEnter={() => setHoveredFader('crossfader')}
        onMouseLeave={() => setHoveredFader(null)}
        className="flex-1 w-6 cursor-pointer"
        style={{
          accentColor: '#06B6D4',
          writingMode: 'vertical-rl'
        }}
        title="Crossfader"
      />

      {/* Crossfader Value */}
      <div 
        className="font-mono text-xs"
        style={{ 
          color: hoveredFader === 'crossfader' ? '#06B6D4' : '#666',
          fontSize: '9px',
          fontWeight: '500',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        {((state.crossfader * 100) || 0).toFixed(0)}%
      </div>

      {/* Divider */}
      <div style={{ height: '1px', width: '90%', backgroundColor: '#1E2028', margin: '4px 0' }} />

      {/* Master Volume Label */}
      <div 
        className="text-xs font-semibold tracking-widest"
        style={{ 
          color: '#888',
          fontSize: '9px',
          fontWeight: '600'
        }}
      >
        MASTER
      </div>

      {/* Master Volume Slider (Vertical) */}
      <input
        type="range"
        min="0"
        max="100"
        value={(state.masterLevel * 100) || 0}
        onChange={(e) => setMasterVolume(parseFloat(e.target.value) / 100)}
        onMouseEnter={() => setHoveredFader('master')}
        onMouseLeave={() => setHoveredFader(null)}
        className="flex-1 w-6 cursor-pointer"
        style={{
          accentColor: '#10B981',
          writingMode: 'vertical-rl'
        }}
        title="Master Volume"
      />

      {/* Master Volume Value (VU Meter style) */}
      <div 
        className="font-mono text-xs"
        style={{ 
          color: hoveredFader === 'master' ? '#10B981' : '#666',
          fontSize: '9px',
          fontWeight: '500',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        {Math.round((state.masterLevel * 100) || 0)}%
      </div>
    </div>
  )
}
