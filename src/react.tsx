"use client"

import {useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject} from "react"
import {Dolphins as DolphinsAnimation} from "./dolphins.js"
import type {DolphinsSettings} from "./types.js"

export {JUMP_NAMES, type DolphinsSettings, type JumpName} from "./types.js"

/** Everything you can pass to the component. */
export interface DolphinsProps extends Partial<DolphinsSettings> {
  /** The element the dolphins jump out of. Its top edge is the water. */
  anchor: RefObject<HTMLElement | null>
  /** Turns the dolphins into smoke when it turns true, and brings them back when it turns false. */
  isDissolving?: boolean
  /** Runs when the smoke starts to rise. This is the moment to change the page. */
  onDissolve?: () => void
  className?: string
}

const COVER: CSSProperties = {position: "absolute", inset: 0, pointerEvents: "none"}

// React 18 warns about layout effects on a server.
const useUnmountEffect = typeof document === "undefined" ? useEffect : useLayoutEffect

/**
 * Dolphins made of dots that jump out of an element and dive back in.
 * It covers the nearest parent that has a CSS position, and the smoke can drift over all of that parent.
 * It never catches a click.
 * Smoke that still drifts stays on the page when the component goes away.
 */
export const Dolphins = ({
  anchor, isDissolving = false, onDissolve, className,
  jump, maxWidth, maxHeight, align, size, height, distance, splash, speed, fade, dots, color, onJump,
}: DolphinsProps) => {
  const container = useRef<HTMLDivElement>(null)
  const animation = useRef<DolphinsAnimation>(null)
  const callbacks = useRef({onDissolve: onDissolve, onJump: onJump})

  // The anchor can be a new element after any render, for example after the user comes back to a page.
  useEffect(() => {
    callbacks.current = {onDissolve: onDissolve, onJump: onJump}
    if (!container.current || !anchor.current) return
    const settings = {jump: jump, maxWidth: maxWidth, maxHeight: maxHeight, align: align, size: size, height: height, distance: distance, splash: splash, speed: speed, fade: fade, dots: dots, color: color}
    if (animation.current) animation.current.set({...settings, anchor: anchor.current})
    else animation.current = new DolphinsAnimation({...settings, container: container.current, anchor: anchor.current, onJump: (name) => callbacks.current.onJump?.(name)})
  })

  // This runs while the canvas is still on the page, so its place is known.
  useUnmountEffect(() => () => {
    animation.current?.destroy()
    animation.current = null
  }, [])

  useEffect(() => {
    if (!isDissolving) return
    animation.current?.dissolve(() => callbacks.current.onDissolve?.())
    return () => animation.current?.reset()
  }, [isDissolving])

  return <div ref={container} aria-hidden="true" className={className} style={COVER}/>
}
