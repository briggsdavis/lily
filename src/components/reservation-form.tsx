"use client"

import {
  FormEvent,
  MouseEvent,
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { OpenTableWidget } from "@/components/opentable-widget"
import { useDisabledPages } from "@/components/page-visibility"
import { PillButton } from "@/components/pill-button"
import { isPageEnabled } from "@/lib/page-visibility"

const inquiryOptions = [
  { label: "Reservations", value: "reservation" },
  { label: "Events", value: "events" },
  { label: "Inquiries", value: "general" },
] as const

export type InquiryReason = (typeof inquiryOptions)[number]["value"] | null

const inquiryFieldsClass = "relative z-20 grid animate-inquiry-fields gap-5 md:gap-6"

// Smoothly animates height when the fields swap, so the centered form never jolts.
function AnimatedHeight({
  children,
  transitionKey,
}: {
  children: ReactNode
  transitionKey: string
}) {
  const innerRef = useRef<HTMLDivElement>(null)
  const [previousKey, setPreviousKey] = useState(transitionKey)
  const [height, setHeight] = useState<number>()
  const [animating, setAnimating] = useState(false)

  if (previousKey !== transitionKey) {
    setPreviousKey(transitionKey)
    setAnimating(!matchMedia("(prefers-reduced-motion: reduce)").matches)
  }

  // Fallback for swaps that don't change height, where transitionend never fires.
  useEffect(() => {
    if (!animating) return
    const timer = setTimeout(() => setAnimating(false), 720)
    return () => clearTimeout(timer)
  }, [animating, transitionKey])

  useLayoutEffect(() => {
    const inner = innerRef.current
    if (!inner) return
    const measure = () => setHeight(inner.offsetHeight)
    const observer = new ResizeObserver(measure)
    observer.observe(inner)
    measure()
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className={`relative z-20 ${
        animating ? "overflow-clip transition-[height] duration-[680ms] ease-lily" : ""
      }`}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) setAnimating(false)
      }}
      style={{ height }}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  )
}

export function ReservationForm({
  inquiryReason,
  onInquiryReasonChange,
  onSubmitInquiry,
}: {
  inquiryReason: InquiryReason
  onInquiryReasonChange: (reason: Exclude<InquiryReason, null>) => void
  onSubmitInquiry?: (values: {
    email: string
    message?: string
    name: string
    phone: string
    reason: Exclude<InquiryReason, null>
  }) => Promise<unknown>
}) {
  const disabledPages = useDisabledPages()
  const eventsEnabled = isPageEnabled("/events", disabledPages)
  const availableInquiryOptions = inquiryOptions.filter(
    (option) => option.value !== "events" || eventsEnabled,
  )

  const [submitted, setSubmitted] = useState(false)
  const [reasonError, setReasonError] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!inquiryReason) {
        setReasonError(true)
        return
      }
      if (inquiryReason === "reservation") return
      const form = event.currentTarget
      const data = new FormData(form)
      setSubmitting(true)
      setSubmitError("")
      try {
        await onSubmitInquiry?.({
          email: String(data.get("email") || ""),
          message: String(data.get("message") || "") || undefined,
          name: String(data.get("name") || ""),
          phone: String(data.get("phone") || ""),
          reason: inquiryReason,
        })
        setSubmitted(true)
        form.reset()
      } catch {
        setSubmitError("Something went wrong.\nPlease try again or call us at (724) 502-4572.")
      } finally {
        setSubmitting(false)
      }
    },
    [inquiryReason, onSubmitInquiry],
  )

  const chooseReason = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const reason = event.currentTarget.dataset.reason as Exclude<InquiryReason, null> | undefined
      if (!reason || !inquiryOptions.some((option) => option.value === reason)) return
      setReasonError(false)
      setSubmitted(false)
      onInquiryReasonChange(reason)
    },
    [onInquiryReasonChange],
  )

  return (
    <form className="grid gap-5 md:gap-6" onSubmit={handleSubmit}>
      <fieldset
        aria-describedby={reasonError ? "inquiry-reason-error" : undefined}
        className="min-w-0"
      >
        <legend className="mb-3 eyebrow">Reason for inquiry</legend>
        <div className={`grid grid-cols-1 gap-2 lg:gap-3 ${eventsEnabled ? "sm:grid-cols-3" : ""}`}>
          {availableInquiryOptions.map((option) => (
            <button
              aria-pressed={inquiryReason === option.value}
              className={`group relative isolate inline-flex min-h-12 cursor-pointer items-center justify-center overflow-hidden rounded-full border-[1.5px] border-current px-3 py-2.5 text-xs font-bold uppercase outline-none ${reasonError ? "ring-1 ring-pink" : ""}`}
              data-reason={option.value}
              key={option.value}
              onClick={chooseReason}
              type="button"
            >
              <span className="relative text-center">{option.label}</span>
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center rounded-[inherit] bg-cream px-3 py-2.5 text-center text-olive-charcoal transition-[clip-path] duration-500 ease-curtain [clip-path:inset(100%_0_0_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] group-aria-pressed:[clip-path:inset(0)]"
              >
                {option.label}
              </span>
            </button>
          ))}
        </div>
        {reasonError && (
          <p className="mt-2 text-xs" id="inquiry-reason-error">
            Choose a reason for your inquiry.
          </p>
        )}
      </fieldset>

      <AnimatedHeight transitionKey={inquiryReason ?? "unselected"}>
        <div className={inquiryReason === "reservation" ? inquiryFieldsClass : "hidden"}>
          <OpenTableWidget />
        </div>
        {inquiryReason === "reservation" ? null : (
          <div className={inquiryFieldsClass} key={inquiryReason ?? "unselected"}>
            <div className="grid gap-4 sm:grid-cols-2 md:gap-8">
              <div className="relative grid">
                <label className="sr-only" htmlFor="name">
                  Name
                </label>
                <input
                  className="field-input"
                  id="name"
                  name="name"
                  placeholder="NAME"
                  required
                  type="text"
                />
              </div>
              <div className="relative grid">
                <label className="sr-only" htmlFor="email">
                  Email
                </label>
                <input
                  className="field-input"
                  id="email"
                  name="email"
                  placeholder="EMAIL"
                  required
                  type="email"
                />
              </div>
            </div>

            <div className="relative grid">
              <label className="sr-only" htmlFor="phone">
                Phone number
              </label>
              <input
                className="field-input"
                id="phone"
                name="phone"
                placeholder="PHONE"
                required
                type="tel"
              />
            </div>

            <div className="relative grid">
              <label className="sr-only" htmlFor="message">
                Message
              </label>
              <textarea
                className="field-input min-h-20 resize-y"
                id="message"
                name="message"
                placeholder="MESSAGE"
                required
                rows={3}
              />
            </div>

            <div className="relative z-0 flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between">
              <PillButton
                className="w-full sm:w-auto sm:min-w-44"
                color="cream"
                disabled={submitting}
                type="submit"
              >
                {submitting ? "Sending…" : "Send inquiry"}
              </PillButton>
            </div>

            {submitError ? (
              <p className="text-sm whitespace-pre-line text-pink" role="alert">
                {submitError}
              </p>
            ) : null}

            {submitted && (
              <output className="border-l-2 border-current pl-3 text-sm whitespace-pre-line">
                {
                  "Thanks for reaching out.\nWe’ll reply within one business day.\nNeed us sooner? Call (724) 502-4572."
                }
              </output>
            )}
          </div>
        )}
      </AnimatedHeight>
    </form>
  )
}
