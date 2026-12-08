# BYOM DJ Prep - Implementation Snippets & Checklist

**Purpose:** Quick reference guide for completing Web Audio integration work  
**Status:** Foundation complete, ready for playback + interaction wiring

---

## High-Priority Implementations

### 1. Web Audio Playback Loop

Add to `DjEngineContext.jsx` inside `DjEngineProvider`:

```jsx
// Real-time playback tracking
useEffect(() => {
  const audioContext = audioContextRef.current
  if (!audioContext) return

  let frameId
  const updatePlayback = () => {
    setState(prev => ({
      ...prev,
      deck1: prev.deck1.playing ? {
        ...prev.deck1,
        currentTime: (audioContext.currentTime % (prev.deck1.duration || 1)),
      } : prev.deck1,
      deck2: prev.deck2.playing ? {
        ...prev.deck2,
        currentTime: (audioContext.currentTime % (prev.deck2.duration || 1)),
      } : prev.deck2,
    }))
    frameId = requestAnimationFrame(updatePlayback)
  }

  if (state.deck1.playing || state.deck2.playing) {
    frameId = requestAnimationFrame(updatePlayback)
  }
  
  return () => cancelAnimationFrame(frameId)
}, [state.deck1.playing, state.deck2.playing])
```

---

### 2. Hot Cue Click Handlers

Add to `DjDeck.jsx` in hot cue button:

```jsx
const [activeCue, setActiveCue] = useState(null)

<button
  key={label}
  onClick={() => {
    const cueTime = deckState.hotCues[label]?.time
    if (cueTime !== undefined) {
      jumpToHotCue(deckId, label)
      setActiveCue(label)
      setTimeout(() => setActiveCue(null), 150)
    }
  }}
  onContextMenu={(e) => {
    e.preventDefault()
    setHotCue(deckId, label) // Right-click to set
  }}
  className={`text-xs font-bold border rounded-sm transition text-white/70 hover:text-white ${
    activeCue === label ? 'bg-white/20 border-white/50' : 'bg-zinc-800/50'
  } ${HOT_CUE_COLORS[idx]}`}
  title={`${label}: ${deckState.hotCues[label] ? formatTime(deckState.hotCues[label].time) : 'empty'}`}
>
  {label}
</button>
```

---

### 3. Drag-Drop File Import

Add to any component with deck reference:

```jsx
const handleDragOver = (e) => {
  e.preventDefault()
  e.stopPropagation()
  e.currentTarget.classList.add('ring-2', 'ring-cyan-400')
}

const handleDragLeave = (e) => {
  e.preventDefault()
  e.currentTarget.classList.remove('ring-2', 'ring-cyan-400')
}

const handleDrop = async (e, deckId) => {
  e.preventDefault()
  e.stopPropagation()
  e.currentTarget.classList.remove('ring-2', 'ring-cyan-400')

  const files = Array.from(e.dataTransfer.files || [])
  const audioFiles = files.filter(f => /\.(mp3|wav|flac|aiff|ogg|m4a)$/i.test(f.name))

  for (const file of audioFiles) {
    const result = await loadAudioFile(file, deckId)
    if (result.ok) {
      console.log(`✓ Loaded: ${file.name}`)
      // Optional: Toast notification
    } else {
      console.error(`✗ Failed: ${file.name}`, result.error)
    }
  }
}

// Apply to deck element:
<div
  onDragOver={handleDragOver}
  onDragLeave={handleDragLeave}
  onDrop={(e) => handleDrop(e, 'deck1')}
  className="deck-container transition"
>
  {/* Deck content */}
</div>
```

---

### 4. Waveform Canvas Click-to-Seek

Add to `DjWaveformContainer.jsx`:

```jsx
const handleCanvasClick = (e, deckId) => {
  const canvas = e.currentTarget
  const rect = canvas.getBoundingClientRect()
  const x = e.clientX - rect.left
  const percentage = x / rect.width

  const deckState = state[deckId]
  if (!deckState.duration) return

  // Update deck state
  setState(prev => ({
    ...prev,
    [deckId]: {
      ...prev[deckId],
      currentTime: Math.max(0, Math.min(percentage * deckState.duration, deckState.duration)),
    },
  }))
}

// Apply to canvas:
<canvas
  ref={deckCanvasRef}
  onClick={(e) => handleCanvasClick(e, 'deck1')}
  style={{ cursor: 'pointer', imageRendering: 'pixelated' }}
  title="Click to seek"
/>
```

---

### 5. Hot Cue Flags on Waveform

Add to `DjWaveformContainer.jsx` in `drawWaveform()`:

```jsx
const drawWaveform = (canvas, waveformData, currentTime, duration, hotCues) => {
  if (!canvas || !waveformData) return

  const ctx = canvas.getContext('2d')
  const { width, height } = canvas

  // ... existing 3-band RGB rendering ...

  // Draw hot cue flags
  const cueColors = {
    A: '#EC4899', B: '#A855F7', C: '#3B82F6', D: '#10B981',
    E: '#FBBF24', F: '#F97316', G: '#EF4444', H: '#06B6D4',
  }

  if (hotCues) {
    Object.entries(hotCues).forEach(([cueId, cue]) => {
      if (!cue || cue.time === undefined) return
      
      const x = (cue.time / duration) * width
      
      // Draw vertical line
      ctx.strokeStyle = cueColors[cueId] || '#FFFFFF'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
      
      // Draw label (small text above)
      ctx.fillStyle = cueColors[cueId] || '#FFFFFF'
      ctx.font = 'bold 10px monospace'
      ctx.fillText(cueId, x - 4, 12)
    })
  }
}
```

---

### 6. Crossfader Gain Routing

Update in `DjEngineContext.jsx`:

```jsx
const setCrossfader = useCallback((value) => {
  const crossfade = Math.max(0, Math.min(1, value))
  
  // Map to gain levels: 0=deck1 only, 1=deck2 only
  const deck1Level = Math.pow(1 - crossfade, 2) // Smooth curve
  const deck2Level = Math.pow(crossfade, 2)

  // Update audio nodes if available
  if (gainRef.current.deck1) {
    gainRef.current.deck1.gain.value = deck1Level
  }
  if (gainRef.current.deck2) {
    gainRef.current.deck2.gain.value = deck2Level
  }

  setState(prev => ({
    ...prev,
    crossfader: crossfade,
  }))
}, [])
```

---

### 7. Loop In/Out Markers

Add to `DjDeck.jsx`:

```jsx
const [loopIn, setLoopIn] = useState(null)
const [loopOut, setLoopOut] = useState(null)
const [isLooping, setIsLooping] = useState(false)

const handleLoopIn = () => {
  setLoopIn(deckState.currentTime)
  console.log(`Loop IN: ${formatTime(deckState.currentTime)}`)
}

const handleLoopOut = () => {
  if (loopIn !== null) {
    setLoopOut(deckState.currentTime)
    setIsLooping(true)
    console.log(`Loop OUT: ${formatTime(deckState.currentTime)}`)
  }
}

const handleClearLoop = () => {
  setLoopIn(null)
  setLoopOut(null)
  setIsLooping(false)
}

// In beat loop bar:
<button
  onClick={handleLoopIn}
  className={`px-1.5 py-0.5 rounded-sm text-xs font-semibold border transition ${
    loopIn ? 'text-cyan-400 border-cyan-500 bg-cyan-500/10' : 'text-zinc-400 border-zinc-700'
  }`}
>
  IN
</button>
<button
  onClick={handleLoopOut}
  disabled={!loopIn}
  className={`px-1.5 py-0.5 rounded-sm text-xs font-semibold border transition ${
    loopOut ? 'text-cyan-400 border-cyan-500 bg-cyan-500/10' : 'text-zinc-400 border-zinc-700'
  } disabled:opacity-50`}
>
  OUT
</button>
```

---

### 8. Keyboard Shortcuts

Add to `DjPrepWorkspace.jsx`:

```jsx
useEffect(() => {
  const handleKeyDown = (e) => {
    // Ignore if typing in input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

    switch (e.key.toLowerCase()) {
      case ' ':
        e.preventDefault()
        togglePlayDeck('deck1') // Toggle active deck
        break
      case 'z':
        setPitch('deck1', 0) // Reset deck 1 pitch
        break
      case 'x':
        setPitch('deck2', 0) // Reset deck 2 pitch
        break
      case 'c':
        setCrossfader(0.5) // Center crossfader
        break
      case 'shift':
        // Shift+Left/Right for jog wheel simulation
        break
      default:
        break
    }
  }

  window.addEventListener('keydown', handleKeyDown)
  return () => window.removeEventListener('keydown', handleKeyDown)
}, [togglePlayDeck, setPitch, setCrossfader])
```

---

### 9. BPM Sync Feature

Add to `DjEngineContext.jsx`:

```jsx
const syncBpm = useCallback((fromDeckId, toDeckId) => {
  setState(prev => ({
    ...prev,
    [toDeckId]: {
      ...prev[toDeckId],
      bpm: prev[fromDeckId].bpm,
      pitch: prev[fromDeckId].pitch, // Optional: also sync pitch
    },
  }))
}, [])

// Add to context value at export
// syncBpm,
```

Then in `DjDeck.jsx`:

```jsx
const { syncBpm } = useDjEngine()

<button
  onClick={() => syncBpm(deckId, deckId === 'deck1' ? 'deck2' : 'deck1')}
  className="px-1.5 py-0.5 text-xs font-semibold text-zinc-500 hover:text-cyan-400 hover:bg-zinc-800/60 border border-zinc-700 rounded-sm transition"
>
  SYNC
</button>
```

---

### 10. Master Tempo Toggle

Add to pitch slider area in `DjDeck.jsx`:

```jsx
const [masterTempo, setMasterTempo] = useState(false)

<button
  onClick={() => setMasterTempo(!masterTempo)}
  className={`text-xs font-semibold border rounded-sm py-0.5 px-1.5 transition ${
    masterTempo
      ? 'text-cyan-400 border-cyan-500 bg-cyan-500/10'
      : 'text-zinc-500 hover:text-cyan-400 hover:bg-zinc-800/60 border-zinc-700'
  }`}
  title="Master Tempo: preserve pitch while changing speed"
>
  MT
</button>
```

---

## Testing Checklist

### Audio Loading
- [ ] Import MP3 file via `+ IMPORT` button
- [ ] Drag-drop WAV file onto Deck 1
- [ ] Drag-drop FLAC file into Track List
- [ ] Verify BPM detection (console log)
- [ ] Verify waveform renders with 3-band colors

### Playback Controls
- [ ] Click PLAY button on Deck 1
- [ ] Waveform playhead advances in real-time
- [ ] Click PAUSE button, playhead stops
- [ ] Click CUE button, playback cues to start
- [ ] Space bar toggles play (if keyboard shortcuts added)

### Hot Cues
- [ ] Click hot cue A button to set at current time
- [ ] Right-click hot cue to set (if implemented)
- [ ] Click set hot cue, verify time is saved
- [ ] Click hot cue button again to jump to saved time
- [ ] Verify visual feedback (highlight on cue jump)

### Crossfader
- [ ] Drag crossfader left → Deck 1 at full volume
- [ ] Drag crossfader right → Deck 2 at full volume
- [ ] Drag crossfader center → both decks at 50%
- [ ] Load tracks on both decks, verify mix works

### Waveforms
- [ ] Click on waveform to seek to position
- [ ] Zoom in with `+` button on zoom rail
- [ ] Zoom out with `-` button
- [ ] Toggle beat grid lock button (should show/hide grid lines)

### Track Management
- [ ] Add track via `+ ADD FILES` button
- [ ] Search tracks in search bar
- [ ] Double-click track to load on Deck 1
- [ ] Click `1` or `2` button to load on specific deck
- [ ] Create new crate in sidebar
- [ ] Delete crate (should confirm)

---

## Common Issues & Solutions

| Issue | Cause | Fix |
|-------|-------|-----|
| Audio plays but no sound | Gain nodes not connected | Verify chain: Deck → Master → Destination |
| Waveform doesn't update | Canvas re-render not triggered | Ensure `setState` spreads prev state |
| Hot cue click doesn't jump | jumpToHotCue not wired | Verify onClick handler calls function |
| Drag-drop not working | Missing event.preventDefault() | Add to dragover + drop handlers |
| Crossfader has no effect | Gain multiplier not applied | Update gainRef.current.deck1.gain.value |
| "Autoplay denied" error | No user gesture | Ensure play triggered by click/key, not useEffect |

---

## Performance Optimization Tips

1. **Canvas Rendering** - Use `imageRendering: 'pixelated'` for crisp look
2. **State Updates** - Memoize DjEngine context value with `useMemo`
3. **Waveform Generation** - Cache results, don't regenerate on every render
4. **Virtualization** - For 500+ tracks, use `react-window` to virtualize track list rows
5. **Audio Buffers** - Consider compression for files >100MB (may cause memory issues)

---

## Browser API Compatibility

| Feature | Chrome | Safari | Firefox | Edge |
|---------|--------|--------|---------|------|
| Web Audio API | ✓ | ✓ 14.1+ | ✓ | ✓ |
| Canvas 2D | ✓ | ✓ | ✓ | ✓ |
| Drag & Drop | ✓ | ✓ | ✓ | ✓ |
| File API | ✓ | ✓ | ✓ | ✓ |

**Note:** iOS Safari has autoplay restrictions; audio requires user gesture.

---

## Next Steps

1. **Implement playback loop** (1-2 hours) - Add requestAnimationFrame for real-time updates
2. **Wire up hot cues** (1 hour) - Connect click handlers to jumpToHotCue
3. **Test with real audio** (30 mins) - Load MP3/WAV and verify playback
4. **Add drag-drop** (1 hour) - Implement dragover/drop handlers
5. **Polish interactions** (2-3 hours) - Keyboard shortcuts, visual feedback, edge cases

**Estimated Total:** 5-8 hours for full playback + interaction support

---

## Support & References

- **Web Audio API Docs:** https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- **Canvas Docs:** https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
- **File API Docs:** https://developer.mozilla.org/en-US/docs/Web/API/File
- **Lucide Icons:** https://lucide.dev/
- **Tailwind CSS:** https://tailwindcss.com/

---

**Last Updated:** 2024-01-29  
**Foundation Status:** ✅ Production Ready  
**Next Phase:** Audio Playback & Interaction Integration
