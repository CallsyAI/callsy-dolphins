"use client"

import {useEffect, useRef, type CSSProperties, type RefObject} from "react"
import {Dolphins as DolphinsAnimation} from "./dolphins.js"
import type {DolphinsSettings} from "./types.js"

export {JUMP_NAMES, type DolphinsSettings, type JumpName} from "./types.js"

/** Everything you can pass to the component. */
export interface DolphinsProps extends Partial<DolphinsSettings> {
  /** The element the dolphins jump out of. Its top edge is the water. */
  anchor: RefObject<HTMLElement | null>
  /** Explodes the dolphins when it turns true, and brings them back when it turns false. */
  isExploding?: boolean
  /** Runs when the dots start to fly out. This is the moment to change the page. */
  onBurst?: () => void
  className?: string
}

const COVER: CSSProperties = {position: "absolute", inset: 0, pointerEvents: "none"}

/**
 * Dolphins made of dots that jump out of an element and dive back in.
 * It covers the nearest parent that has a CSS position, and the explosion fills that parent.
 * It never catches a click.
 */
export const Dolphins = ({
  anchor, isExploding = false, onBurst, className,
  jump, maxWidth, maxHeight, align, size, height, distance, splash, speed, fade, color, onJump,
}: DolphinsProps) => {
  const container = useRef<HTMLDivElement>(null)
  const animation = useRef<DolphinsAnimation>(null)
  const callbacks = useRef({onBurst: onBurst, onJump: onJump})

  // The anchor can be a new element after any render, for example after the user comes back to a page.
  useEffect(() => {
    callbacks.current = {onBurst: onBurst, onJump: onJump}
    if (!container.current || !anchor.current) return
    const settings = {jump: jump, maxWidth: maxWidth, maxHeight: maxHeight, align: align, size: size, height: height, distance: distance, splash: splash, speed: speed, fade: fade, color: color}
    if (animation.current) animation.current.set({...settings, anchor: anchor.current})
    else animation.current = new DolphinsAnimation({...settings, container: container.current, anchor: anchor.current, onJump: (name) => callbacks.current.onJump?.(name)})
  })

  useEffect(() => () => {
    animation.current?.destroy()
    animation.current = null
  }, [])

  useEffect(() => {
    if (!isExploding) return
    animation.current?.explode(() => callbacks.current.onBurst?.())
    return () => animation.current?.reset()
  }, [isExploding])

  return <div ref={container} aria-hidden="true" className={className} style={COVER}/>
}
