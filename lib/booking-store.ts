import { createSupabaseBrowserClient } from "@/lib/supabase/client"

export type BookingRequestStatus = "pending" | "accepted" | "declined"
export type BookingRequestPaymentStatus = "unpaid" | "paid"

export type BookingRequest = {
  id: string
  listingId?: string | null
  artisanId: string
  artisanName: string
  lessonTitle: string
  date: string
  time: string
  notes: string
  status: BookingRequestStatus
  paymentStatus: BookingRequestPaymentStatus
  createdAt: string
}

type LocalBookingRequest = BookingRequest & {
  syncState?: "pending" | "synced"
}

const BOOKING_REQUESTS_KEY = "artisans-workshop:booking-requests"

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback
  }

  const rawValue = window.localStorage.getItem(key)

  if (!rawValue) {
    return fallback
  }

  try {
    return JSON.parse(rawValue) as T
  } catch {
    return fallback
  }
}

function safeWrite<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(key, JSON.stringify(value))
}

export function readBookingRequests(): BookingRequest[] {
  const localRequests = safeRead<LocalBookingRequest[]>(BOOKING_REQUESTS_KEY, []) as LocalBookingRequest[]
  return localRequests.map(({ syncState: _syncState, ...request }) => ({
    ...request,
    paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
  })) as BookingRequest[]
}

function readLocalBookingRequests() {
  return safeRead<LocalBookingRequest[]>(BOOKING_REQUESTS_KEY, [])
}

function writeLocalBookingRequests(requests: LocalBookingRequest[], notify = true) {
  safeWrite(BOOKING_REQUESTS_KEY, requests)

  if (notify) {
    window.dispatchEvent(new Event("artisans-workshop:booking-requests-updated"))
  }
}

function parseDateTime(date: string, time: string) {
  const parsedDate = new Date(`${date} ${time}`)

  if (Number.isNaN(parsedDate.getTime())) {
    return null
  }

  return parsedDate.toISOString()
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function splitDateTime(isoValue: string) {
  const parsedDate = new Date(isoValue)

  if (Number.isNaN(parsedDate.getTime())) {
    return { date: "TBD", time: "TBD" }
  }

  return {
    date: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(parsedDate),
    time: new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(parsedDate),
  }
}

export async function fetchBookingRequests(): Promise<BookingRequest[]> {
  const client = createSupabaseBrowserClient()
  const localRequests = readLocalBookingRequests().map((request) => ({
    ...request,
    paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
  }))

  if (!client) {
    return localRequests.map(({ syncState: _syncState, ...request }) => ({
      ...request,
      paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
    }))
  }

  const { data: authData } = await client.auth.getUser()

  if (!authData.user) {
    return localRequests.map(({ syncState: _syncState, ...request }) => ({
      ...request,
      paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
    }))
  }

  const pendingLocalRequests = localRequests.filter((request) => request.syncState === "pending")

  if (pendingLocalRequests.length > 0) {
    for (const request of pendingLocalRequests) {
      const scheduledFor = parseDateTime(request.date, request.time)

      if (!scheduledFor) {
        continue
      }

      const { error } = await client.from("booking_requests").insert({
        id: request.id,
        listing_id: request.listingId ?? null,
        artisan_id: request.artisanId,
        artisan_name: request.artisanName,
        learner_id: authData.user.id,
        lesson_title: request.lessonTitle,
        scheduled_for: scheduledFor,
        notes: request.notes,
        status: request.status,
        created_by: authData.user.id,
        updated_by: authData.user.id,
      })

      if (!error) {
        request.syncState = "synced"
      }
    }

    writeLocalBookingRequests(localRequests, false)
  }

  const { data, error } = (await client
    .from("booking_requests")
    .select("id, listing_id, artisan_id, artisan_name, learner_id, lesson_title, scheduled_for, notes, status, created_at")
    .or(`artisan_id.eq.${authData.user.id},learner_id.eq.${authData.user.id}`)
    .order("created_at", { ascending: false })) as {
    data: Array<Record<string, any>> | null
    error: any
  }

  if (error || !data) {
    return localRequests.map(({ syncState: _syncState, ...request }) => ({
      ...request,
      paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
    })) as BookingRequest[]
  }

  const remoteRequests: LocalBookingRequest[] = data.map((request: Record<string, any>) => {
    const { date, time } = splitDateTime(request.scheduled_for)
    const localRequest = localRequests.find((currentRequest) => currentRequest.id === request.id)

    return {
      id: request.id,
      listingId: request.listing_id,
      artisanId: request.artisan_id,
      artisanName: request.artisan_name || request.artisan_id,
      lessonTitle: request.lesson_title,
      date,
      time,
      notes: request.notes,
      status: request.status as BookingRequestStatus,
      paymentStatus: localRequest?.paymentStatus ?? ("unpaid" as BookingRequestPaymentStatus),
      createdAt: request.created_at,
      syncState: "synced" as const,
    }
  })

  const mergedRequests: LocalBookingRequest[] = [...remoteRequests]

  for (const localRequest of localRequests) {
    if (localRequest.syncState === "pending" && !mergedRequests.some((request) => request.id === localRequest.id)) {
      mergedRequests.push(localRequest)
    }
  }

  writeLocalBookingRequests(mergedRequests, false)

  return mergedRequests.map(({ syncState: _syncState, ...request }) => ({
    ...request,
    paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
  })) as BookingRequest[]
}

export async function writeBookingRequests(requests: BookingRequest[]) {
  const localRequests: LocalBookingRequest[] = requests.map((request) => ({
    ...request,
    listingId: request.listingId ?? null,
    paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
    syncState: "synced",
  }))

  writeLocalBookingRequests(localRequests)
}

export async function appendBookingRequest(request: BookingRequest) {
  const localRequest: LocalBookingRequest = {
    ...request,
    paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus,
    syncState: "pending",
  }
  const existingLocalRequests = readLocalBookingRequests()
  writeLocalBookingRequests([localRequest, ...existingLocalRequests])

  const client = createSupabaseBrowserClient()

  if (!client || !isUuid(request.artisanId)) {
    return
  }

  const { data: authData } = await client.auth.getUser()

  if (!authData.user) {
    return
  }

  const scheduledFor = parseDateTime(request.date, request.time)

  if (!scheduledFor) {
    return
  }

  const { error } = await client.from("booking_requests").insert({
    id: request.id,
    listing_id: request.listingId ?? null,
    artisan_id: request.artisanId,
    artisan_name: request.artisanName,
    learner_id: authData.user.id,
    lesson_title: request.lessonTitle,
    scheduled_for: scheduledFor,
    notes: request.notes,
    status: request.status,
    created_by: authData.user.id,
    updated_by: authData.user.id,
  })

  if (error) {
    return
  }

  const syncedLocalRequests = readLocalBookingRequests().map((currentRequest) =>
    currentRequest.id === request.id ? { ...currentRequest, paymentStatus: (request.paymentStatus ?? "unpaid") as BookingRequestPaymentStatus, syncState: "synced" as const } : currentRequest,
  )
  writeLocalBookingRequests(syncedLocalRequests)
}

export async function updateBookingRequestStatus(requestId: string, status: BookingRequestStatus) {
  const existingRequests = readLocalBookingRequests()
  const nextRequests = existingRequests.map((request) =>
    request.id === requestId ? { ...request, status } : request,
  )

  writeLocalBookingRequests(nextRequests)

  const client = createSupabaseBrowserClient()
  if (!client || !isUuid(requestId)) {
    return
  }

  const { data: authData } = await client.auth.getUser()
  if (!authData.user) {
    return
  }

  const { error } = await client.from("booking_requests").update({ status, updated_by: authData.user.id }).eq("id", requestId)
  if (error) {
    return
  }

  const syncedRequests = readLocalBookingRequests().map((request) =>
    request.id === requestId ? { ...request, syncState: "synced" as const } : request,
  )
  writeLocalBookingRequests(syncedRequests)
}

export async function updateBookingRequestPaymentStatus(requestId: string, paymentStatus: BookingRequestPaymentStatus) {
  const existingRequests = readLocalBookingRequests()
  const nextRequests = existingRequests.map((request) =>
    request.id === requestId ? { ...request, paymentStatus } : request,
  )

  writeLocalBookingRequests(nextRequests)
}

export function createBookingRequest(
  input: Omit<BookingRequest, "id" | "status" | "paymentStatus" | "createdAt"> & {
    paymentStatus?: BookingRequestPaymentStatus
  },
) {
  return {
    ...input,
    id: crypto.randomUUID(),
    status: "pending" as const,
    paymentStatus: input.paymentStatus ?? "unpaid",
    createdAt: new Date().toISOString(),
  }
}