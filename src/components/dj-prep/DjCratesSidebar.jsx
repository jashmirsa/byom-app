import { useState } from 'react'
import { Plus, ChevronDown, Trash2, Music } from 'lucide-react'
import { useDjPlugin } from '../../context/DjPluginContext'

export default function DjCratesSidebar() {
  const { crates, createCrate, deleteCrate } = useDjPlugin()
  const [selectedCrate, setSelectedCrate] = useState(null)
  const [expandedPlaylists, setExpandedPlaylists] = useState({ all: true })
  const [showNewCrate, setShowNewCrate] = useState(false)
  const [newCrateName, setNewCrateName] = useState('')

  const handleCreateCrate = async () => {
    if (!newCrateName.trim()) return
    const result = await createCrate(newCrateName)
    if (result.ok) {
      setNewCrateName('')
      setShowNewCrate(false)
      setSelectedCrate(result.crate.id)
    }
  }

  const togglePlaylistExpanded = (key) => {
    setExpandedPlaylists(prev => ({
      ...prev,
      [key]: !prev[key]
    }))
  }

  return (
    <div 
      className="flex flex-col h-full overflow-hidden"
      style={{ 
        width: '210px',
        backgroundColor: '#070709',
        borderRight: '1px solid #1E2028'
      }}
    >
      {/* Header */}
      <div 
        className="flex-shrink-0 flex items-center justify-between px-2 py-2"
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
          CRATES
        </span>
        <button 
          onClick={() => setShowNewCrate(true)}
          className="h-6 w-6 flex items-center justify-center transition"
          style={{ 
            backgroundColor: '#1E2028',
            border: '1px solid #2a2a30',
            borderRadius: '2px',
            color: '#888'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#06B6D4'
            e.currentTarget.style.borderColor = '#06B6D4'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = '#888'
            e.currentTarget.style.borderColor = '#2a2a30'
          }}
          title="New Crate"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Playlists Tree */}
      <div className="flex-1 overflow-y-auto" style={{ backgroundColor: '#0F1014' }}>
        {/* All Tracks */}
        <button 
          onClick={() => togglePlaylistExpanded('all')}
          className="w-full text-left text-xs font-semibold transition flex items-center gap-1.5 px-2 py-2"
          style={{ 
            color: '#DDD',
            borderBottom: '1px solid #1E2028'
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1a1d24'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          <ChevronDown 
            className="flex-shrink-0 transition"
            size={14}
            style={{ 
              color: '#888',
              transform: expandedPlaylists.all ? 'rotate(0deg)' : 'rotate(-90deg)'
            }}
          />
          <Music className="flex-shrink-0" size={14} />
          <span style={{ fontSize: '11px', fontWeight: '500' }}>ALL TRACKS</span>
        </button>

        {/* Playlists Submenu */}
        {expandedPlaylists.all && (
          <div 
            className="pl-2 border-l"
            style={{ 
              borderColor: '#1E2028',
              marginLeft: '8px'
            }}
          >
            <div 
              className="text-xs px-2 py-1"
              style={{ 
                color: '#666',
                fontSize: '10px'
              }}
            >
              Playlists
            </div>
          </div>
        )}

        {/* Crates */}
        {crates.length === 0 ? (
          <div 
            className="px-2 py-4 text-center"
            style={{ color: '#555', fontSize: '11px' }}
          >
            No crates yet
          </div>
        ) : (
          crates.map((crate) => (
            <button
              key={crate.id}
              onClick={() => setSelectedCrate(crate.id)}
              className="w-full text-left text-xs font-medium transition flex items-center justify-between px-2 py-1.5"
              style={{ 
                backgroundColor: selectedCrate === crate.id ? 'rgba(6, 182, 212, 0.1)' : 'transparent',
                color: selectedCrate === crate.id ? '#06B6D4' : '#AAA',
                borderLeft: selectedCrate === crate.id ? '2px solid #06B6D4' : 'none',
                paddingLeft: selectedCrate === crate.id ? '6px' : '8px',
                fontSize: '11px'
              }}
              onMouseEnter={(e) => {
                if (selectedCrate !== crate.id) {
                  e.currentTarget.style.backgroundColor = '#161920'
                  e.currentTarget.style.color = '#DDD'
                }
              }}
              onMouseLeave={(e) => {
                if (selectedCrate !== crate.id) {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = '#AAA'
                }
              }}
            >
              <span className="truncate">{crate.name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  if (window.confirm('Delete this crate?')) {
                    deleteCrate(crate.id)
                    if (selectedCrate === crate.id) setSelectedCrate(null)
                  }
                }}
                className="flex-shrink-0 opacity-0 hover:opacity-100 transition"
                style={{ 
                  color: '#888',
                  marginLeft: '4px'
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#EF4444'}
                onMouseLeave={(e) => e.currentTarget.style.color = '#888'}
                title="Delete"
              >
                <Trash2 className="h-3 w-3" strokeWidth={2.5} />
              </button>
            </button>
          ))
        )}
      </div>

      {/* Drop Zone */}
      <div 
        className="flex-shrink-0 p-2 border-t"
        style={{ 
          borderColor: '#1E2028',
          backgroundColor: '#070709'
        }}
      >
        <div 
          className="flex items-center justify-center px-2 py-3 border-2 border-dashed rounded-sm transition text-center cursor-pointer"
          style={{ 
            borderColor: '#2a2a35',
            backgroundColor: '#0a0a0d'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#06B6D4'
            e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.05)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#2a2a35'
            e.currentTarget.style.backgroundColor = '#0a0a0d'
          }}
        >
          <div className="text-xs" style={{ color: '#666' }}>
            <div className="font-semibold mb-0.5" style={{ fontSize: '10px' }}>Drop Audio</div>
            <div style={{ fontSize: '9px' }}>Files Here</div>
          </div>
        </div>
      </div>

      {/* New Crate Input Modal */}
      {showNewCrate && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div 
            className="p-4 w-80"
            style={{ 
              backgroundColor: '#0F1014',
              border: '1px solid #1E2028',
              borderRadius: '2px'
            }}
          >
            <h3 
              className="text-sm font-bold mb-3"
              style={{ 
                color: '#DDD',
                fontSize: '12px',
                fontWeight: '600'
              }}
            >
              New Crate
            </h3>
            <input
              type="text"
              autoFocus
              placeholder="Crate name..."
              value={newCrateName}
              onChange={(e) => setNewCrateName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateCrate()
                if (e.key === 'Escape') {
                  setShowNewCrate(false)
                  setNewCrateName('')
                }
              }}
              className="w-full px-3 py-2 text-xs outline-none transition mb-3"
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
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setShowNewCrate(false)
                  setNewCrateName('')
                }}
                className="px-3 py-1.5 text-xs font-semibold transition"
                style={{ 
                  backgroundColor: '#1E2028',
                  border: '1px solid #2a2a30',
                  borderRadius: '2px',
                  color: '#888',
                  fontSize: '10px',
                  fontWeight: '600'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#DDD'
                  e.currentTarget.style.backgroundColor = '#252832'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#888'
                  e.currentTarget.style.backgroundColor = '#1E2028'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateCrate}
                className="px-3 py-1.5 text-xs font-semibold transition"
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
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
