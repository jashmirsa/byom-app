import { useState } from 'react'
import { Upload, Settings, Zap, FileAudio, Sliders } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import AdminUnlockManager from './AdminUnlockManager'

export default function DjPrepHeader({ onOpenTrackSlicer }) {
  const { isAdmin } = useAuth()
  const [showAdminDrawer, setShowAdminDrawer] = useState(false)

  const handleImportAudio = async (e) => {
    const files = Array.from(e.target.files || [])
    // TODO: Handle file upload
    console.log('Import audio files:', files)
  }

  const handleImportXML = async (e) => {
    const files = Array.from(e.target.files || [])
    // TODO: Parse Rekordbox XML for playlists + hot cues
    console.log('Import Rekordbox XML:', files)
  }

  return (
    <>
      {/* Fixed 34px top bar - hardware style */}
      <div 
        className="flex-shrink-0 flex items-center px-3 gap-3" 
        style={{ 
          height: '34px', 
          borderBottom: '1px solid #1E2028', 
          backgroundColor: '#16181E'
        }}
      >
        {/* Left: Logo + Mode Tabs */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold tracking-widest" style={{ fontSize: '10px', letterSpacing: '0.08em', color: '#06B6D4' }}>
            BYOM DJ
          </span>
          
          <div className="flex gap-1" style={{ borderLeft: '1px solid #1E2028', paddingLeft: '12px' }}>
            <button 
              className="px-2 py-1 text-xs font-semibold tracking-wide" 
              style={{ 
                backgroundColor: '#06B6D4', 
                color: '#000', 
                border: '1px solid #06B6D4',
                borderRadius: '2px',
                fontSize: '10px',
                fontWeight: 600
              }}
            >
              PREPARE FOR GIG
            </button>
            <button 
              className="px-2 py-1 text-xs font-semibold tracking-wide hover:bg-opacity-20 transition"
              style={{ 
                backgroundColor: 'transparent',
                color: '#808080',
                border: '1px solid #2a2a30',
                borderRadius: '2px',
                fontSize: '10px'
              }}
            >
              PERFORMANCE
            </button>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="ml-auto flex items-center gap-2">
          {/* Load Audio Files */}
          <label 
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold tracking-wide cursor-pointer transition hover:bg-opacity-20"
            style={{ 
              backgroundColor: '#1E2028',
              color: '#888',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              fontSize: '10px',
              fontWeight: 600
            }}
          >
            <FileAudio className="h-3.5 w-3.5" strokeWidth={2.5} />
            + LOAD AUDIO
            <input 
              type="file" 
              multiple 
              accept=".mp3,.wav,.flac,.aiff,.ogg,.m4a" 
              onChange={handleImportAudio}
              className="hidden"
            />
          </label>

          {/* Import Rekordbox XML */}
          <label 
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold tracking-wide cursor-pointer transition hover:bg-opacity-20"
            style={{ 
              backgroundColor: '#1E2028',
              color: '#888',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              fontSize: '10px',
              fontWeight: 600
            }}
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={2.5} />
            XML
            <input 
              type="file" 
              accept=".xml" 
              onChange={handleImportXML}
              className="hidden"
            />
          </label>

          {/* Track Slicer Toggle */}
          <button
            onClick={onOpenTrackSlicer}
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold tracking-wide transition"
            style={{ 
              backgroundColor: '#1E2028',
              color: '#888',
              border: '1px solid #2a2a30',
              borderRadius: '2px',
              fontSize: '10px',
              fontWeight: 600
            }}
            title="Open Track Slicer"
          >
            <Sliders className="h-3.5 w-3.5" strokeWidth={2.5} />
            SLICER
          </button>

          {/* Plugin Active Pill */}
          <div 
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold tracking-wide"
            style={{ 
              backgroundColor: 'rgba(6, 182, 212, 0.1)',
              color: '#06B6D4',
              border: '1px solid #06B6D4',
              borderRadius: '2px',
              fontSize: '10px',
              fontWeight: 600
            }}
          >
            <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
            ACTIVE
          </div>

          {/* Admin Unlock Button */}
          {isAdmin && (
            <button
              onClick={() => setShowAdminDrawer(true)}
              className="flex items-center justify-center h-7 w-7 transition"
              style={{ 
                color: '#888',
                border: '1px solid #2a2a30',
                backgroundColor: '#1E2028',
                borderRadius: '2px'
              }}
              title="Admin Unlock Manager"
            >
              <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          )}

          {/* Settings Button */}
          <button
            className="flex items-center justify-center h-7 w-7 transition"
            style={{ 
              color: '#888',
              border: '1px solid #2a2a30',
              backgroundColor: '#1E2028',
              borderRadius: '2px'
            }}
            title="Settings"
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {showAdminDrawer && <AdminUnlockManager onClose={() => setShowAdminDrawer(false)} />}
    </>
  )
}
