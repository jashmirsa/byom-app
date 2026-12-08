import { useState } from 'react'
import { Plus, Trash2, Grid3x3 } from 'lucide-react'

export default function DjTrackEditor({ track }) {
  const [editMarkers, setEditMarkers] = useState([])
  const [markerName, setMarkerName] = useState('')
  const [markerStart, setMarkerStart] = useState('')
  const [markerEnd, setMarkerEnd] = useState('')
  const [sliceMode, setSliceMode] = useState('8')
  const [tab, setTab] = useState('markers')

  const handleAddMarker = () => {
    if (!markerName || !markerStart) return
    setEditMarkers([...editMarkers, {
      id: Math.random(),
      name: markerName,
      start: parseInt(markerStart),
      end: parseInt(markerEnd) || null,
    }])
    setMarkerName('')
    setMarkerStart('')
    setMarkerEnd('')
  }

  return (
    <div className="p-3 h-full flex flex-col" style={{ backgroundColor: '#0F1014' }}>
      {/* Track Info Header */}
      <div 
        className="mb-4 pb-3"
        style={{ 
          borderBottom: '1px solid #1E2028'
        }}
      >
        <div 
          className="text-xs font-semibold uppercase mb-1"
          style={{ 
            color: '#888',
            fontSize: '10px',
            fontWeight: '600'
          }}
        >
          Editing Track
        </div>
        <div 
          className="text-sm font-bold"
          style={{ 
            color: '#DDD',
            fontSize: '12px',
            fontWeight: '600'
          }}
        >
          {track?.name || '—'}
        </div>
        <div 
          className="text-xs mt-1"
          style={{ 
            color: '#888',
            fontSize: '10px'
          }}
        >
          {track?.duration ? `${(track.duration / 60).toFixed(1)} min` : '—'}
        </div>
      </div>

      {/* Tabs */}
      <div 
        className="flex gap-2 mb-3"
        style={{ 
          borderBottom: '1px solid #1E2028'
        }}
      >
        <button 
          onClick={() => setTab('markers')}
          className="px-2 py-1.5 text-xs font-semibold transition"
          style={{ 
            color: tab === 'markers' ? '#06B6D4' : '#888',
            borderBottom: tab === 'markers' ? '2px solid #06B6D4' : 'none',
            fontSize: '10px',
            fontWeight: '600'
          }}
        >
          MARKERS
        </button>
        <button 
          onClick={() => setTab('slices')}
          className="px-2 py-1.5 text-xs font-semibold transition"
          style={{ 
            color: tab === 'slices' ? '#06B6D4' : '#888',
            borderBottom: tab === 'slices' ? '2px solid #06B6D4' : 'none',
            fontSize: '10px',
            fontWeight: '600'
          }}
        >
          SLICES
        </button>
      </div>

      {/* Content */}
      <div 
        className="flex-1 overflow-y-auto space-y-3"
        style={{ color: '#DDD' }}
      >
        {tab === 'markers' && (
          <>
            {/* Add Marker Form */}
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Marker name..."
                value={markerName}
                onChange={(e) => setMarkerName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs outline-none transition"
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
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Start (ms)"
                  value={markerStart}
                  onChange={(e) => setMarkerStart(e.target.value)}
                  min="0"
                  className="flex-1 px-3 py-1.5 text-xs outline-none transition"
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
                <input
                  type="number"
                  placeholder="End (ms)"
                  value={markerEnd}
                  onChange={(e) => setMarkerEnd(e.target.value)}
                  min="0"
                  className="flex-1 px-3 py-1.5 text-xs outline-none transition"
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
              <button
                onClick={handleAddMarker}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition"
                style={{ 
                  backgroundColor: 'rgba(6, 182, 212, 0.1)',
                  border: '1px solid #06B6D4',
                  borderRadius: '2px',
                  color: '#06B6D4',
                  fontSize: '10px',
                  fontWeight: '600'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.2)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.1)'
                }}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                ADD MARKER
              </button>
            </div>

            {/* Markers List */}
            {editMarkers.length > 0 && (
              <div 
                className="space-y-1 pt-2"
                style={{ 
                  borderTop: '1px solid #1E2028'
                }}
              >
                <div 
                  className="text-xs font-semibold uppercase"
                  style={{ 
                    color: '#888',
                    fontSize: '10px',
                    fontWeight: '600'
                  }}
                >
                  Markers ({editMarkers.length})
                </div>
                {editMarkers.map((marker) => (
                  <div 
                    key={marker.id} 
                    className="flex items-center justify-between p-2 transition"
                    style={{ 
                      backgroundColor: '#1E2028',
                      border: '1px solid #2a2a30',
                      borderRadius: '2px'
                    }}
                  >
                    <div className="text-xs">
                      <div style={{ color: '#DDD', fontWeight: '500', fontSize: '11px' }}>{marker.name}</div>
                      <div 
                        className="font-mono"
                        style={{ 
                          color: '#888',
                          fontSize: '10px',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {marker.start}ms {marker.end ? `– ${marker.end}ms` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => setEditMarkers(editMarkers.filter(m => m.id !== marker.id))}
                      className="transition"
                      style={{ 
                        color: '#888'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = '#EF4444'}
                      onMouseLeave={(e) => e.currentTarget.style.color = '#888'}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'slices' && (
          <>
            {/* Beat Slicing */}
            <div 
              className="space-y-2 pt-2"
              style={{ 
                borderTop: '1px solid #1E2028'
              }}
            >
              <label 
                className="text-xs font-semibold uppercase flex items-center gap-1.5"
                style={{ 
                  color: '#888',
                  fontSize: '10px',
                  fontWeight: '600'
                }}
              >
                <Grid3x3 className="h-3.5 w-3.5" strokeWidth={2.5} />
                Beat Slicing
              </label>
              <select
                value={sliceMode}
                onChange={(e) => setSliceMode(e.target.value)}
                className="w-full px-3 py-1.5 text-xs outline-none transition"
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
              >
                <option value="4">4 slices per beat</option>
                <option value="8">8 slices per beat</option>
                <option value="16">16 slices per beat</option>
                <option value="32">32 slices per beat</option>
              </select>
              <button 
                className="w-full px-3 py-1.5 text-xs font-semibold transition"
                style={{ 
                  backgroundColor: 'rgba(6, 182, 212, 0.1)',
                  border: '1px solid #06B6D4',
                  borderRadius: '2px',
                  color: '#06B6D4',
                  fontSize: '10px',
                  fontWeight: '600'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.2)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.1)'
                }}
              >
                GENERATE SLICES
              </button>
            </div>

            <div 
              className="text-xs italic"
              style={{ 
                color: '#666',
                fontSize: '10px'
              }}
            >
              Auto-slice feature coming soon. Set up markers above to manually mark slice boundaries.
            </div>
          </>
        )}
      </div>
    </div>
  )
}
