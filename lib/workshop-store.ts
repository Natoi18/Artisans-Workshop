import { createSupabaseBrowserClient } from "@/lib/supabase/client"

export type WorkshopComposerState = {
  title: string
  craft: string
  date: string
  time: string
  duration: string
  price: string
  description: string
}

export type WorkshopListing = {
  id: string
  artisanId?: string | null
  title: string
  craft: string
  artisan: string
  date: string
  time: string
  students: number
  price: number
  duration: string
  description: string
  status: "draft" | "published"
}

export type PublishedWorkshopInput = WorkshopComposerState

const WORKSHOPS_STORAGE_KEY = "artisans-workshop:listings"
const COMPOSER_STORAGE_KEY = "artisans-workshop:composer"

export const defaultComposerState: WorkshopComposerState = {
  title: "",
  craft: "Pottery",
  date: "",
  time: "",
  duration: "2 hours",
  price: "",
  description: "",
}

function readStoredState<T>(key: string, fallback: T): T {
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

function writeStoredState<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(key, JSON.stringify(value))
}

function formatDuration(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return hours === 1 ? "1 hour" : `${hours} hours`
  }

  return `${minutes} minutes`
}

function formatDateTime(dateValue: string) {
  const date = new Date(dateValue)

  if (Number.isNaN(date.getTime())) {
    return { date: "TBD", time: "TBD" }
  }

  return {
    date: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date),
    time: new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date),
  }
}

export const workshopSeedListings: WorkshopListing[] = [
  {
    id: "seed-pottery-masterclass",
    title: "Complete Pottery Masterclass",
    craft: "Pottery",
    artisan: "Maria Santos",
    date: "Dec 20, 2024",
    time: "10:00 AM",
    students: 156,
    price: 50,
    duration: "3 hours",
    description: "",
    status: "published",
  },
  {
    id: "seed-advanced-woodcarving",
    title: "Advanced Woodcarving",
    craft: "Woodworking",
    artisan: "John Doe",
    date: "Dec 22, 2024",
    time: "2:00 PM",
    students: 89,
    price: 65,
    duration: "2.5 hours",
    description: "",
    status: "published",
  },
  {
    id: "seed-jewelry-design-workshop",
    title: "Jewelry Design Workshop",
    craft: "Jewelry",
    artisan: "Sarah Chen",
    date: "Dec 25, 2024",
    time: "11:00 AM",
    students: 112,
    price: 55,
    duration: "3 hours",
    description: "",
    status: "published",
  },
]

export function readWorkshopDrafts() {
  return readStoredState<WorkshopListing[]>(WORKSHOPS_STORAGE_KEY, [])
}

export function writeWorkshopDrafts(listings: WorkshopListing[]) {
  writeStoredState(WORKSHOPS_STORAGE_KEY, listings)
  window.dispatchEvent(new Event("artisans-workshop:workshops-updated"))
}

export function readWorkshopComposer() {
  return readStoredState<WorkshopComposerState>(COMPOSER_STORAGE_KEY, defaultComposerState)
}

export function writeWorkshopComposer(composer: WorkshopComposerState) {
  writeStoredState(COMPOSER_STORAGE_KEY, composer)
}

function parseListingDateTime(input: PublishedWorkshopInput) {
  if (!input.date.trim() || !input.time.trim()) {
    return null
  }

  const parsed = new Date(`${input.date.trim()} ${input.time.trim()}`)

  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed.toISOString()
}

function parseDurationMinutes(duration: string) {
  const normalized = duration.trim().toLowerCase()

  if (normalized.includes("hour")) {
    const hours = Number.parseFloat(normalized)

    if (Number.isFinite(hours) && hours > 0) {
      return Math.round(hours * 60)
    }
  }

  const minutes = Number.parseInt(normalized, 10)

  return Number.isFinite(minutes) && minutes > 0 ? minutes : 120
}

async function readCurrentUserName() {
  const client = createSupabaseBrowserClient()

  if (!client) {
    return null
  }

  const { data } = await client.auth.getUser()
  const user = data.user

  if (!user) {
    return null
  }

  const fullName = user.user_metadata?.full_name || user.user_metadata?.name

  if (typeof fullName === "string" && fullName.trim()) {
    return fullName.trim()
  }

  if (user.email) {
    return user.email.split("@")[0]
  }

  return user.id
}

export async function fetchPublishedWorkshopListings() {
  const client = createSupabaseBrowserClient()

  if (!client) {
    return [] as WorkshopListing[]
  }

  const { data, error } = (await client
    .from("workshop_listings")
    .select("id,artisan_id,artisan_name,title,craft,description,starts_at,duration_minutes,price_pi,status")
    .eq("status", "published")
    .order("starts_at", { ascending: true })) as {
    data: Array<Record<string, any>> | null
    error: any
  }

  if (error || !data) {
    return [] as WorkshopListing[]
  }

  return data.map((listing: Record<string, any>) => {
    const { date, time } = formatDateTime(listing.starts_at)

    return {
      id: listing.id,
      artisanId: listing.artisan_id,
      title: listing.title,
      craft: listing.craft,
      artisan: listing.artisan_name,
      date,
      time,
      students: 0,
      price: Number(listing.price_pi),
      duration: formatDuration(listing.duration_minutes),
      description: listing.description,
      status: "published" as const,
    }
  })
}

export async function publishWorkshopListing(input: PublishedWorkshopInput) {
  const listingId = crypto.randomUUID()

  const listing: WorkshopListing = {
    id: listingId,
    title: input.title.trim(),
    craft: input.craft.trim(),
    artisan: (await readCurrentUserName()) || "You",
    date: input.date.trim() || "TBD",
    time: input.time.trim() || "TBD",
    students: 0,
    price: Number(input.price),
    duration: input.duration.trim() || "2 hours",
    description: input.description.trim(),
    status: "draft",
  }

  const existingDrafts = readWorkshopDrafts()
  writeStoredState(WORKSHOPS_STORAGE_KEY, [listing, ...existingDrafts])
  window.dispatchEvent(new Event("artisans-workshop:workshops-updated"))

  const client = createSupabaseBrowserClient()

  if (!client) {
    return listing
  }

  const { data: authData } = await client.auth.getUser()

  if (!authData.user) {
    return listing
  }

  const startsAt = parseListingDateTime(input)

  if (!startsAt) {
    return listing
  }

  const { error } = await client.from("workshop_listings").insert({
    id: listingId,
    artisan_id: authData.user.id,
    artisan_name: listing.artisan,
    title: listing.title,
    craft: listing.craft,
    description: listing.description,
    starts_at: startsAt,
    duration_minutes: parseDurationMinutes(listing.duration),
    price_pi: listing.price,
    status: "published",
    created_by: authData.user.id,
    updated_by: authData.user.id,
  })

  if (error) {
    return listing
  }

  const publishedListing: WorkshopListing = {
    ...listing,
    status: "published",
  }

  const updatedDrafts = readWorkshopDrafts().map((draft) => (draft.id === listingId ? publishedListing : draft))
  writeStoredState(WORKSHOPS_STORAGE_KEY, updatedDrafts)
  window.dispatchEvent(new Event("artisans-workshop:workshops-updated"))

  return publishedListing
}
