"use client"

import React, { useEffect, useRef, forwardRef, useImperativeHandle } from "react"
import * as handPoseDetection from "@tensorflow-models/hand-pose-detection"
import "@tensorflow/tfjs-core"
import "@tensorflow/tfjs-converter"
import styles from "./HandTracking.module.css"

/** Cursor position in viewport pixels, whether a pinch is held, and scroll direction (-1 up, 0 none, 1 down). */
export interface HandCursor {
  x: number
  y: number
  pressed: boolean
  scroll: -1 | 0 | 1
  scrolling: boolean
}

interface HandTrackingProps {
  onStreamChange?: (stream: MediaStream | null) => void
  onHandStatusChange?: (detected: boolean) => void
  onCursorMove?: (position: HandCursor) => void
}

export interface HandTrackingHandle {
  startCamera: () => Promise<void>
  stopCamera: () => void
}

type Point = { x: number; y: number }

// Part of the camera frame that maps to the whole screen. Reaching the very
// edge of the camera image is awkward, so a centred box is used instead.
const ACTIVE = { left: 0.18, right: 0.82, top: 0.12, bottom: 0.72 }
// Pinch is measured relative to hand size (wrist -> middle knuckle), so it
// works at any distance from the camera. Two thresholds stop flickering.
const PINCH_ON = 0.33
const PINCH_OFF = 0.5
const CLICK_COOLDOWN_MS = 450
// Smoothing: slow hand = heavy smoothing (no jitter), fast hand = light (no lag).
const SMOOTH_MIN = 0.18
const SMOOTH_MAX = 0.75
// Two-finger scroll works like a joystick: the hand position when the pose
// starts is "zero"; moving above/below it scrolls up/down, faster the further
// you go. A dead zone keeps a steady hand from drifting.
const SCROLL_DEADZONE = 0.04 // fraction of camera height
const SCROLL_FULL = 0.22 // offset (beyond the dead zone) that reaches top speed
const SCROLL_MAX_SPEED = 1400 // px per second
const SCROLL_ENTER_FRAMES = 3 // pose must be held this many frames to start
const SCROLL_EXIT_FRAMES = 5 // and released this many frames to stop

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const HandTrackingMouse = forwardRef<HandTrackingHandle, HandTrackingProps>(
  ({ onStreamChange, onHandStatusChange, onCursorMove }, ref) => {
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const detectorRef = useRef<handPoseDetection.HandDetector | null>(null)
    const animationFrameRef = useRef<number | null>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const runningRef = useRef(false)
    const sessionRef = useRef(0)
    const handDetectedRef = useRef(false)

    // gesture state
    const smoothRef = useRef<Point | null>(null)
    const pinchingRef = useRef(false)
    const lastClickRef = useRef(0)
    const scrollActiveRef = useRef(false)
    const scrollPoseFramesRef = useRef(0)
    const otherPoseFramesRef = useRef(0)
    const scrollAnchorRef = useRef<number | null>(null)
    const scrollTargetRef = useRef(0) // px/s wanted by the hand
    const scrollVelRef = useRef(0) // px/s actually applied (eased)
    const scrollTickerRef = useRef<number | null>(null)
    const scrollLastTsRef = useRef(0)
    const scrollRemainderRef = useRef(0)

    // keep the latest callbacks without restarting the loop
    const callbacks = useRef({ onStreamChange, onHandStatusChange, onCursorMove })
    callbacks.current = { onStreamChange, onHandStatusChange, onCursorMove }

    useImperativeHandle(ref, () => ({ startCamera, stopCamera }))

    useEffect(() => {
      return () => stopCamera()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const setHandStatus = (detected: boolean) => {
      if (handDetectedRef.current === detected) return
      handDetectedRef.current = detected
      callbacks.current.onHandStatusChange?.(detected)
    }

    const stopScroll = () => {
      scrollActiveRef.current = false
      scrollAnchorRef.current = null
      scrollTargetRef.current = 0
      scrollPoseFramesRef.current = 0
    }

    const resetGesture = () => {
      smoothRef.current = null
      pinchingRef.current = false
      otherPoseFramesRef.current = 0
      stopScroll()
    }

    // Applies the scroll speed on every display frame so scrolling is smooth
    // even though hand detection runs at a lower, uneven rate.
    const scrollTick = (ts: number) => {
      const dt = scrollLastTsRef.current ? Math.min(0.05, (ts - scrollLastTsRef.current) / 1000) : 0
      scrollLastTsRef.current = ts
      const v = scrollVelRef.current + (scrollTargetRef.current - scrollVelRef.current) * Math.min(1, dt * 10)
      scrollVelRef.current = Math.abs(v) < 2 && scrollTargetRef.current === 0 ? 0 : v
      if (scrollVelRef.current !== 0 && dt > 0) {
        // carry sub-pixel amounts over, and scroll instantly: the site's CSS
        // smooth-scrolling would otherwise restart (and cancel) every frame
        scrollRemainderRef.current += scrollVelRef.current * dt
        const step = Math.trunc(scrollRemainderRef.current)
        if (step !== 0) {
          scrollRemainderRef.current -= step
          window.scrollBy({ top: step, behavior: "instant" as ScrollBehavior })
        }
      }
      if (runningRef.current) scrollTickerRef.current = requestAnimationFrame(scrollTick)
    }

    const startCamera = async () => {
      if (runningRef.current) return
      runningRef.current = true
      const session = ++sessionRef.current

      try {
        if (!detectorRef.current) {
          detectorRef.current = await handPoseDetection.createDetector(
            handPoseDetection.SupportedModels.MediaPipeHands,
            {
              runtime: "mediapipe",
              modelType: "full",
              maxHands: 1,
              solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915",
            }
          )
        }
        if (!runningRef.current || session !== sessionRef.current) return

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, min: 15 },
            facingMode: "user",
          },
        })

        if (!runningRef.current || session !== sessionRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream
        callbacks.current.onStreamChange?.(stream)

        if (!videoRef.current) {
          stopCamera()
          return
        }

        videoRef.current.srcObject = stream
        await videoRef.current.play()
        if (!runningRef.current || session !== sessionRef.current) {
          stopCamera()
          return
        }
        processFrame()
        scrollLastTsRef.current = 0
        scrollTickerRef.current = requestAnimationFrame(scrollTick)
      } catch (error) {
        console.error("Error starting hand tracking:", error)
        if (session === sessionRef.current) stopCamera()
      }
    }

    const stopCamera = () => {
      sessionRef.current += 1
      runningRef.current = false

      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
      if (scrollTickerRef.current !== null) {
        cancelAnimationFrame(scrollTickerRef.current)
        scrollTickerRef.current = null
      }
      scrollVelRef.current = 0

      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      callbacks.current.onStreamChange?.(null)

      if (videoRef.current) videoRef.current.srcObject = null

      setHandStatus(false)
      resetGesture()
      lastClickRef.current = 0
    }

    const processFrame = async () => {
      const video = videoRef.current
      if (!runningRef.current || !video || !detectorRef.current) return

      try {
        if (video.videoWidth > 0) {
          const hands = await detectorRef.current.estimateHands(video, { flipHorizontal: true })
          if (hands.length > 0) handleHand(hands[0].keypoints, video.videoWidth, video.videoHeight)
          else {
            setHandStatus(false)
            resetGesture()
          }
        }
      } catch (error) {
        console.error("Hand tracking frame error:", error)
      }

      if (runningRef.current) animationFrameRef.current = requestAnimationFrame(processFrame)
    }

    const handleHand = (k: Point[], vw: number, vh: number) => {
      const wrist = k[0], thumbTip = k[4], indexMcp = k[5], indexPip = k[6], indexTip = k[8]
      const middleMcp = k[9], middlePip = k[10], middleTip = k[12]
      const ringPip = k[14], ringTip = k[16], pinkyPip = k[18], pinkyTip = k[20]
      if (!wrist || !indexTip || !thumbTip || !middleMcp) return
      setHandStatus(true)

      const handSize = Math.max(1, dist(wrist, middleMcp))
      // a finger is extended when its tip is clearly farther from the wrist than its middle joint
      const extended = (tip: Point, pip: Point) => !!tip && !!pip && dist(tip, wrist) > dist(pip, wrist) * 1.12
      const indexUp = extended(indexTip, indexPip)
      const middleUp = extended(middleTip, middlePip)
      const ringUp = extended(ringTip, ringPip)
      const pinkyUp = extended(pinkyTip, pinkyPip)

      const pinchRatio = dist(thumbTip, indexTip) / handSize
      const wasPinching = pinchingRef.current
      const pinching = wasPinching ? pinchRatio < PINCH_OFF : pinchRatio < PINCH_ON
      pinchingRef.current = pinching

      const fist = !indexUp && !middleUp && !ringUp && !pinkyUp && !pinching
      const scrollPose = indexUp && middleUp && !ringUp && !pinkyUp && !pinching

      // Steer with the index knuckle while pinching (the fingertip moves toward
      // the thumb when you pinch) and with the fingertip otherwise.
      const anchor = pinching ? indexMcp : indexTip
      const nx = clamp((anchor.x / vw - ACTIVE.left) / (ACTIVE.right - ACTIVE.left), 0, 1)
      const ny = clamp((anchor.y / vh - ACTIVE.top) / (ACTIVE.bottom - ACTIVE.top), 0, 1)
      const target = { x: nx * (window.innerWidth - 1), y: ny * (window.innerHeight - 1) }

      // two fingers = joystick scroll (pose must be held a few frames to start/stop,
      // so a flicker of the detector doesn't toggle it)
      if (scrollPose) { scrollPoseFramesRef.current += 1; otherPoseFramesRef.current = 0 }
      else { otherPoseFramesRef.current += 1; scrollPoseFramesRef.current = 0 }
      if (!scrollActiveRef.current && scrollPoseFramesRef.current >= SCROLL_ENTER_FRAMES) scrollActiveRef.current = true
      if (scrollActiveRef.current && otherPoseFramesRef.current >= SCROLL_EXIT_FRAMES) stopScroll()

      if (scrollActiveRef.current) {
        const y = (indexTip.y + middleTip.y) / 2 / vh
        if (scrollAnchorRef.current === null) scrollAnchorRef.current = y
        const offset = y - scrollAnchorRef.current
        const beyond = Math.abs(offset) - SCROLL_DEADZONE
        if (beyond > 0) {
          const k = Math.min(1, beyond / SCROLL_FULL)
          scrollTargetRef.current = Math.sign(offset) * Math.pow(k, 1.4) * SCROLL_MAX_SPEED
        } else {
          scrollTargetRef.current = 0
        }
        emit(false)
        return
      }

      // closed hand: pause, the cursor stays put
      if (fist) {
        emit(false)
        return
      }

      // move: adaptive smoothing (freeze while pinching so the click lands where you aimed)
      const prev = smoothRef.current
      if (!prev) smoothRef.current = target
      else if (!pinching) {
        const speed = dist(prev, target) / Math.max(window.innerWidth, 1)
        const a = clamp(SMOOTH_MIN + speed * 6, SMOOTH_MIN, SMOOTH_MAX)
        smoothRef.current = { x: prev.x + (target.x - prev.x) * a, y: prev.y + (target.y - prev.y) * a }
      }

      // click once at the start of each pinch
      const now = Date.now()
      if (pinching && !wasPinching && now - lastClickRef.current > CLICK_COOLDOWN_MS && smoothRef.current) {
        lastClickRef.current = now
        virtualClick(smoothRef.current.x, smoothRef.current.y)
      }
      emit(pinching)
    }

    const emit = (pressed: boolean) => {
      const p = smoothRef.current
      if (!p) return
      const t = scrollTargetRef.current
      callbacks.current.onCursorMove?.({
        x: p.x,
        y: p.y,
        pressed,
        scrolling: scrollActiveRef.current,
        scroll: t > 0 ? 1 : t < 0 ? -1 : 0,
      })
    }

    const virtualClick = (x: number, y: number) => {
      const element = document.elementFromPoint(x, y) as HTMLElement | null
      if (!element) return
      const target =
        (element.closest("a, button, input, textarea, select, label, summary, [role='button'], [onclick]") as HTMLElement | null) ??
        element
      const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window }
      target.dispatchEvent(new PointerEvent("pointerdown", init))
      target.dispatchEvent(new MouseEvent("mousedown", init))
      target.dispatchEvent(new PointerEvent("pointerup", init))
      target.dispatchEvent(new MouseEvent("mouseup", init))
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) target.focus()
      // .click() follows links and triggers React onClick handlers
      target.click()
    }

    return (
      <div className={styles.container}>
        <video ref={videoRef} style={{ display: "none" }} muted playsInline />
        {/* The visible cursor is drawn by the page that uses this component. */}
      </div>
    )
  }
)

HandTrackingMouse.displayName = "HandTrackingMouse"

export default HandTrackingMouse
