import { useState } from 'react'
import DjPrepHeader from './DjPrepHeader'
import DjWaveformContainer from './DjWaveformContainer'
import DjDeck from './DjDeck'
import DjMixer from './DjMixer'
import DjCratesSidebar from './DjCratesSidebar'
import DjTrackList from './DjTrackList'
import DjTrackEditor from './DjTrackEditor'

export default function DjPrepWorkspace() {
  const [showTrackSlicer, setShowTrackSlicer] = useState(false)
  const [selectedTrackForEdit, setSelectedTrackForEdit] = useState(null)

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col bg-black text-white" style={{ backgroundColor: '#000000' }}>
      {/* Header: 34px fixed */}
      <DjPrepHeader onOpenTrackSlicer={() => setShowTrackSlicer(true)} />

      {/* Tier 1: Waveforms - 23% height */}
      <div className="flex-shrink-0" style={{ height: '23%', borderBottom: '1px solid #1E2028', backgroundColor: '#070709' }}>
        <DjWaveformContainer />
      </div>

      {/* Tier 2: Decks + Mixer - 29% height */}
      <div className="flex-shrink-0" style={{ height: '29%', borderBottom: '1px solid #1E2028', display: 'flex' }}>
        <div className="flex-1 flex" style={{ padding: 0 }}>
          <DjDeck deckId="deck1" />
          <div style={{ width: '96px', borderLeft: '1px solid #1E2028', borderRight: '1px solid #1E2028', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F1014' }}>
            <DjMixer />
          </div>
          <DjDeck deckId="deck2" />
        </div>
      </div>

      {/* Tier 3: Crates + Track Browser - 48% height */}
      <div className="flex-1 flex overflow-hidden">
        <DjCratesSidebar />
        <div className="flex-1 flex flex-col" style={{ borderLeft: '1px solid #1E2028', backgroundColor: '#070709' }}>
          <DjTrackList 
            onEditTrack={(track) => { 
              setSelectedTrackForEdit(track)
              setShowTrackSlicer(true) 
            }} 
            onOpenTrackSlicer={() => setShowTrackSlicer(true)}
          />
        </div>
      </div>

      {/* Track Slicer Drawer (Right-side slide-over) */}
      {showTrackSlicer && (
        <div className="fixed inset-y-0 right-0 w-96 z-50 flex flex-col bg-black" style={{ borderLeft: '1px solid #1E2028', backgroundColor: '#0F1014' }}>
          <div className="flex justify-between items-center px-4 py-3" style={{ borderBottom: '1px solid #1E2028', backgroundColor: '#16181E', height: '44px' }}>
            <span className="text-xs font-bold tracking-widest" style={{ color: '#06B6D4' }}>TRACK SLICER</span>
            <button 
              onClick={() => setShowTrackSlicer(false)} 
              className="text-zinc-500 hover:text-white transition text-lg w-6 h-6 flex items-center justify-center"
            >
              ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {selectedTrackForEdit && <DjTrackEditor track={selectedTrackForEdit} />}
          </div>
        </div>
      )}
    </div>
  )
}
