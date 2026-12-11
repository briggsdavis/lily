"use client"

import { useEffect, useRef } from "react"
import { openTableRid, reservationUrl } from "@/data/site-navigation"

const loaderUrl = `https://www.opentable.com/widget/reservation/loader?rid=${openTableRid}&type=standard&theme=standard&color=1&dark=false&iframe=true&domain=com&lang=en-US&newtab=false&ot_source=Restaurant%20website&cfe=true`

export function OpenTableWidget() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || container.childElementCount) return
    const script = document.createElement("script")
    script.src = loaderUrl
    script.async = true
    container.appendChild(script)
  }, [])

  return (
    <div className="grid gap-4">
      <div className="min-h-75 [&_iframe]:max-w-full" ref={containerRef} />
      <a
        className="text-xs uppercase underline underline-offset-4"
        href={reservationUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        Open reservations on OpenTable
      </a>
    </div>
  )
}
