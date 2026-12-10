import { useEffect, useRef } from 'react'

// Muted background video that keeps retrying play() on iOS and Android, where autoplay can be blocked or paused.
export default function AutoplayVideo({ src, className = '' }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const play = () => video.play().catch(() => {})
    const handleTouch = () => play()

    video.muted = true
    video.defaultMuted = true
    video.setAttribute('playsinline', 'true')
    video.setAttribute('webkit-playsinline', 'true')
    play()

    window.addEventListener('touchstart', handleTouch, { once: true, passive: true })
    window.addEventListener('pointerdown', handleTouch, { once: true, passive: true })
    return () => {
      window.removeEventListener('touchstart', handleTouch)
      window.removeEventListener('pointerdown', handleTouch)
    }
  }, [src])

  const play = (event) => event.currentTarget.play().catch(() => {})

  return <video
    ref={videoRef}
    src={src}
    autoPlay
    muted
    loop
    playsInline
    preload="auto"
    controls={false}
    disablePictureInPicture
    controlsList="nodownload nofullscreen noremoteplayback"
    onLoadedMetadata={play}
    onCanPlay={play}
    className={`homepage-bg-video pointer-events-none select-none object-cover ${className}`}
  />
}
