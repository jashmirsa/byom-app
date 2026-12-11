// Offline audio analysis for DJ Studio: 3-band peak extraction (low / mid / high) and BPM + beat-grid estimation.
// Exposed as window.DJAnalysis. Classic script (no modules) because the plugin CSP blocks inline and module scripts.
(function () {
  const BUCKET_FRAMES = 512
  const LOW_CUTOFF_HZ = 250
  const HIGH_CUTOFF_HZ = 2500
  const MIN_BPM = 75
  const MAX_BPM = 175
  const BPM_STEP = 0.1

  function onePoleCoefficient(cutoffHz, sampleRate) {
    return 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate)
  }

  function mixToMono(buffer) {
    const length = buffer.length
    const channels = buffer.numberOfChannels
    const mono = new Float32Array(length)
    for (let c = 0; c < channels; c += 1) {
      const data = buffer.getChannelData(c)
      for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels
    }
    return mono
  }

  // Splits the signal into three bands with two one-pole low-pass filters and keeps the peak and energy per bucket.
  function extractBands(mono, sampleRate) {
    const bucketCount = Math.ceil(mono.length / BUCKET_FRAMES)
    const low = new Float32Array(bucketCount)
    const mid = new Float32Array(bucketCount)
    const high = new Float32Array(bucketCount)
    const energy = new Float32Array(bucketCount)
    const aLow = onePoleCoefficient(LOW_CUTOFF_HZ, sampleRate)
    const aHigh = onePoleCoefficient(HIGH_CUTOFF_HZ, sampleRate)
    let lowState = 0
    let highState = 0
    for (let i = 0; i < mono.length; i += 1) {
      const x = mono[i]
      lowState += aLow * (x - lowState)
      highState += aHigh * (x - highState)
      const lowBand = lowState
      const midBand = highState - lowState
      const highBand = x - highState
      const bucket = (i / BUCKET_FRAMES) | 0
      const absLow = Math.abs(lowBand)
      const absMid = Math.abs(midBand)
      const absHigh = Math.abs(highBand)
      if (absLow > low[bucket]) low[bucket] = absLow
      if (absMid > mid[bucket]) mid[bucket] = absMid
      if (absHigh > high[bucket]) high[bucket] = absHigh
      energy[bucket] += lowBand * lowBand + midBand * midBand
    }
    let globalMax = 0
    for (let b = 0; b < bucketCount; b += 1) {
      globalMax = Math.max(globalMax, low[b], mid[b], high[b])
    }
    if (globalMax > 0) {
      const scale = 1 / globalMax
      for (let b = 0; b < bucketCount; b += 1) {
        low[b] *= scale
        mid[b] *= scale
        high[b] *= scale
      }
    }
    return { low, mid, high, energy }
  }

  // Onset strength: positive rise in band energy between buckets.
  function onsetEnvelope(energy) {
    const onset = new Float32Array(energy.length)
    for (let b = 1; b < energy.length; b += 1) {
      const rise = energy[b] - energy[b - 1]
      onset[b] = rise > 0 ? rise : 0
    }
    let max = 0
    for (let b = 0; b < onset.length; b += 1) max = Math.max(max, onset[b])
    if (max > 0) for (let b = 0; b < onset.length; b += 1) onset[b] /= max
    return onset
  }

  // Comb-filter search: for each candidate tempo and phase, sum the onset strength on the beat positions.
  function estimateTempo(onset, bucketsPerSecond) {
    let best = { bpm: 120, phase: 0, score: -1 }
    for (let bpm = MIN_BPM; bpm <= MAX_BPM + 1e-9; bpm += BPM_STEP) {
      const period = (60 / bpm) * bucketsPerSecond
      const phaseStep = Math.max(1, Math.floor(period / 24))
      for (let phase = 0; phase < period; phase += phaseStep) {
        let score = 0
        for (let pos = phase; pos < onset.length; pos += period) {
          score += onset[Math.round(pos)]
        }
        if (score > best.score) best = { bpm, phase, score }
      }
    }
    return best
  }

  function analyzeBuffer(buffer) {
    const sampleRate = buffer.sampleRate
    const mono = mixToMono(buffer)
    const { low, mid, high, energy } = extractBands(mono, sampleRate)
    const bucketsPerSecond = sampleRate / BUCKET_FRAMES
    const onset = onsetEnvelope(energy)
    const tempo = estimateTempo(onset, bucketsPerSecond)
    return {
      sampleRate,
      bucketFrames: BUCKET_FRAMES,
      duration: buffer.duration,
      peaks: { low, mid, high },
      bpm: Math.round(tempo.bpm * 100) / 100,
      beatOffset: tempo.phase / bucketsPerSecond,
    }
  }

  window.DJAnalysis = { analyzeBuffer }
})()
