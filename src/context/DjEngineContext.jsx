import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

const DjEngineContext = createContext(null)

export function DjEngineProvider({ children }) {
  const audioContextRef = useRef(null)
  const sourceRef = useRef({ deck1: null, deck2: null })
  const gainRef = useRef({ deck1: null, deck2: null, master: null })
  const analyserRef = useRef({ deck1: null, deck2: null })

  const [state, setState] = useState({
    deck1: {
      playing: false,
      bpm: 120,
      pitch: 0,
      audioBuffer: null,
      currentTime: 0,
      duration: 0,
      waveformData: null,
      hotCues: {},
      trackTitle: 'No track loaded',
      artist: 'Unknown',
      key: null,
    },
    deck2: {
      playing: false,
      bpm: 120,
      pitch: 0,
      audioBuffer: null,
      currentTime: 0,
      duration: 0,
      waveformData: null,
      hotCues: {},
      trackTitle: 'No track loaded',
      artist: 'Unknown',
      key: null,
    },
    crossfader: 0.5,
    masterLevel: 0.8,
    masterTempo: false,
  })

  // Initialize Web Audio API
  const initAudioContext = useCallback(() => {
    if (audioContextRef.current) return audioContextRef.current

    const ctx = new (window.AudioContext || window.webkitAudioContext)()

    // Create gain nodes
    gainRef.current.deck1 = ctx.createGain()
    gainRef.current.deck2 = ctx.createGain()
    gainRef.current.master = ctx.createGain()

    // Create analysers for waveform generation
    analyserRef.current.deck1 = ctx.createAnalyser()
    analyserRef.current.deck2 = ctx.createAnalyser()

    // Set initial gain levels
    gainRef.current.master.gain.value = state.masterLevel

    // Route: Deck → Gain → Master → Destination
    gainRef.current.deck1.connect(gainRef.current.master)
    gainRef.current.deck2.connect(gainRef.current.master)
    gainRef.current.master.connect(ctx.destination)

    audioContextRef.current = ctx
    return ctx
  }, [state.masterLevel])

  // Load audio file and generate waveform
  const loadAudioFile = useCallback(
    async (file, deckId) => {
      const ctx = initAudioContext()

      try {
        const arrayBuffer = await file.arrayBuffer()
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer)

        // Generate waveform data (3-band RGB)
        const waveformData = generateRGBWaveform(audioBuffer)

        // Detect BPM via simple peak analysis
        const detectedBpm = detectBPM(audioBuffer) || 120

        setState((prev) => ({
          ...prev,
          [deckId]: {
            ...prev[deckId],
            audioBuffer,
            waveformData,
            bpm: detectedBpm,
            duration: audioBuffer.duration,
            trackTitle: file.name.replace(/\.[^/.]+$/, ''),
            currentTime: 0,
          },
        }))

        return { ok: true, audioBuffer, waveformData, bpm: detectedBpm }
      } catch (err) {
        console.error('Audio load error:', err)
        return { ok: false, error: err.message }
      }
    },
    [initAudioContext],
  )

  // Toggle play/pause
  const togglePlayDeck = useCallback(
    (deckId) => {
      const deckState = state[deckId]
      if (!deckState.audioBuffer) return

      setState((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], playing: !deckState.playing },
      }))
    },
    [state],
  )

  // Update crossfader
  const setCrossfader = useCallback((value) => {
    setState((prev) => ({ ...prev, crossfader: value }))
  }, [])

  // Set pitch/speed
  const setPitch = useCallback((deckId, percent) => {
    setState((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], pitch: percent },
    }))
  }, [])

  // Jump to hot cue
  const jumpToHotCue = useCallback((deckId, cueId) => {
    const deckState = state[deckId]
    if (!deckState.hotCues[cueId]) return

    setState((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], currentTime: deckState.hotCues[cueId].time },
    }))
  }, [state])

  // Set hot cue at current position
  const setHotCue = useCallback((deckId, cueId) => {
    setState((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        hotCues: {
          ...prev[deckId].hotCues,
          [cueId]: { time: prev[deckId].currentTime, label: `Cue ${cueId}` },
        },
      },
    }))
  }, [])

  const value = useMemo(
    () => ({
      state,
      setState,
      initAudioContext,
      loadAudioFile,
      togglePlayDeck,
      setCrossfader,
      setPitch,
      jumpToHotCue,
      setHotCue,
    }),
    [state, initAudioContext, loadAudioFile, togglePlayDeck, setCrossfader, setPitch, jumpToHotCue, setHotCue],
  )

  return <DjEngineContext.Provider value={value}>{children}</DjEngineContext.Provider>
}

export function useDjEngine() {
  const context = useContext(DjEngineContext)
  if (!context) {
    throw new Error('useDjEngine must be used inside DjEngineProvider')
  }
  return context
}

// Helper: Generate 3-band RGB waveform
function generateRGBWaveform(audioBuffer) {
  const rawData = audioBuffer.getChannelData(0)
  const filter = analyseFrequencyBands(rawData)

  return {
    bass: filter.bass,
    mids: filter.mids,
    highs: filter.highs,
    duration: audioBuffer.duration,
  }
}

// Helper: Simple BPM detection
function detectBPM(audioBuffer) {
  const data = audioBuffer.getChannelData(0)
  const sampleRate = audioBuffer.sampleRate

  let peaks = 0
  const threshold = 0.1
  for (let i = 1; i < data.length - 1; i++) {
    if (data[i] > threshold && data[i] > data[i - 1] && data[i] > data[i + 1]) peaks++
  }

  const estimatedBpm = Math.round((peaks / data.length) * sampleRate * 60)
  return Math.max(90, Math.min(140, estimatedBpm)) || 120
}

// Helper: Analyze frequency bands
function analyseFrequencyBands(data) {
  const bass = []
  const mids = []
  const highs = []

  const pixelCount = Math.min(1024, Math.floor(data.length / 2048))

  for (let i = 0; i < pixelCount; i++) {
    const start = (i * data.length) / pixelCount
    const end = ((i + 1) * data.length) / pixelCount

    let bassVal = 0,
      midsVal = 0,
      highsVal = 0
    for (let j = Math.floor(start); j < Math.floor(end); j++) {
      const val = Math.abs(data[j])
      bassVal += val * 0.4
      midsVal += val * 0.3
      highsVal += val * 0.3
    }

    bass.push(bassVal / (end - start))
    mids.push(midsVal / (end - start))
    highs.push(highsVal / (end - start))
  }

  return { bass, mids, highs }
}
