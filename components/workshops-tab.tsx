"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PlayCircle, Clock, Users, Coins, Calendar, Video, Camera, Mic, MessageCircle, LogOut } from "lucide-react"
import { appendBookingRequest, createBookingRequest } from "@/lib/booking-store"
import { createSupabaseBrowserClient } from "@/lib/supabase/client"
import {
  defaultComposerState,
  fetchPublishedWorkshopListings,
  readWorkshopComposer,
  readWorkshopDrafts,
  publishWorkshopListing,
  workshopSeedListings,
  type WorkshopComposerState,
  type WorkshopListing,
  writeWorkshopComposer,
  writeWorkshopDrafts,
} from "@/lib/workshop-store"

interface WorkshopsTabProps {
  composerOpen: boolean
  onComposerOpenChange: (open: boolean) => void
}

export function WorkshopsTab({ composerOpen, onComposerOpenChange }: WorkshopsTabProps) {
  const [upcomingWorkshops, setUpcomingWorkshops] = useState<WorkshopListing[]>(() => [
    ...workshopSeedListings,
    ...readWorkshopDrafts(),
  ])
  const [sessionRoomOpen, setSessionRoomOpen] = useState(false)
  const [selectedSession, setSelectedSession] = useState<WorkshopListing | null>(null)
  const [sessionJoined, setSessionJoined] = useState(false)
  const [cameraEnabled, setCameraEnabled] = useState(true)
  const [micEnabled, setMicEnabled] = useState(true)
  const [enrollmentOpen, setEnrollmentOpen] = useState(false)
  const [enrollmentStep, setEnrollmentStep] = useState<"details" | "payment">("details")
  const [enrollmentNotes, setEnrollmentNotes] = useState("")
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null)
  const [enrollmentSubmitting, setEnrollmentSubmitting] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null)

  const [composer, setComposer] = useState<WorkshopComposerState>(() =>
    readWorkshopComposer() ?? defaultComposerState,
  )

  useEffect(() => {
    writeWorkshopDrafts(upcomingWorkshops.filter((workshop) => workshop.status === "draft"))
  }, [upcomingWorkshops])

  useEffect(() => {
    writeWorkshopComposer(composer)
  }, [composer])

  useEffect(() => {
    let isMounted = true

    fetchPublishedWorkshopListings().then((publishedWorkshops) => {
      if (!isMounted || publishedWorkshops.length === 0) {
        return
      }

      setUpcomingWorkshops((current: WorkshopListing[]) => {
        const draftWorkshops: WorkshopListing[] = current.filter((workshop) => workshop.status === "draft")
        const seedById = new Map<string, WorkshopListing>(workshopSeedListings.map((workshop) => [workshop.id, workshop]))
        const publishedById = new Map<string, WorkshopListing>(publishedWorkshops.map((workshop) => [workshop.id, workshop]))

        const mergedPublished: WorkshopListing[] = [...seedById.values()].map(
          (seedWorkshop) => publishedById.get(seedWorkshop.id) ?? seedWorkshop,
        )

        const nonSeedPublished: WorkshopListing[] = [...publishedById.values()].filter(
          (workshop) => !seedById.has(workshop.id),
        )

        return [...nonSeedPublished, ...mergedPublished, ...draftWorkshops]
      })
    })

    return () => {
      isMounted = false
    }
  }, [])

  const resetComposer = () => {
    setComposer(defaultComposerState)
  }

  const openSessionRoom = (workshop: WorkshopListing) => {
    setSelectedSession(workshop)
    setSessionJoined(false)
    setCameraEnabled(true)
    setMicEnabled(true)
    setSessionRoomOpen(true)
  }

  const openEnrollment = (workshop: WorkshopListing) => {
    setSelectedSession(workshop)
    setEnrollmentStep("details")
    setEnrollmentNotes("")
    setEnrollmentError(null)
    setPaymentStatus(null)
    setEnrollmentOpen(true)
  }

  const submitEnrollment = async () => {
    if (!selectedSession) return

    setEnrollmentSubmitting(true)
    setEnrollmentError(null)

    const client = createSupabaseBrowserClient()
    if (client) {
      const { data } = await client.auth.getUser()
      if (!data.user) {
        setEnrollmentError("Sign in from your profile before enrolling in a workshop.")
        setEnrollmentSubmitting(false)
        return
      }
    }

    const request = createBookingRequest({
      listingId: selectedSession.id,
      artisanId: selectedSession.artisanId ?? selectedSession.artisan,
      artisanName: selectedSession.artisan,
      lessonTitle: selectedSession.title,
      date: selectedSession.date,
      time: selectedSession.time,
      notes: enrollmentNotes.trim(),
    })

    await appendBookingRequest(request)
    setEnrollmentStep("payment")
    setPaymentStatus("Awaiting artisan approval")
    setEnrollmentSubmitting(false)
  }

  const leaveSession = () => {
    setSessionJoined(false)
    setSessionRoomOpen(false)
  }

  const handlePublish = async () => {
    const title = composer.title.trim()
    const price = composer.price.trim()

    if (!title || !price) {
      return
    }

    const publishedListing = await publishWorkshopListing(composer)

    setUpcomingWorkshops((current) => [publishedListing, ...current])
    resetComposer()
    onComposerOpenChange(false)
  }

  const myWorkshops = [
    {
      title: "Introduction to Pottery",
      artisan: "Maria Santos",
      date: "Dec 15, 2024",
      progress: 75,
      nextSession: "Tomorrow, 10:00 AM",
    },
    {
      title: "Leather Basics",
      artisan: "Amara Okafor",
      date: "Dec 18, 2024",
      progress: 40,
      nextSession: "Dec 19, 3:00 PM",
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Workshops</h2>
          <p className="text-sm text-muted-foreground">Create a live lesson or manage your enrolled sessions.</p>
        </div>
        <Button onClick={() => onComposerOpenChange(true)}>Create listing</Button>
      </div>

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="w-full grid grid-cols-2">
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="enrolled">My Workshops</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-3 mt-4">
          {upcomingWorkshops.map((workshop, idx) => (
            <Card key={workshop.id} className="p-4 space-y-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-lg leading-tight">{workshop.title}</h4>
                  <Badge className={workshop.status === "draft" ? "bg-primary/10 text-primary border-0 shrink-0" : "bg-destructive/10 text-destructive border-0 shrink-0"}>
                    {workshop.status === "draft" ? (
                      "DRAFT"
                    ) : (
                      <>
                        <PlayCircle className="w-3 h-3 mr-1" />
                        LIVE
                      </>
                    )}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  by {workshop.artisan} {workshop.craft ? `· ${workshop.craft}` : ""}
                </p>
                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>{workshop.date}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>
                      {workshop.time} • {workshop.duration}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    <span>{workshop.students} enrolled</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <div className="flex items-center gap-1 text-accent">
                  <Coins className="w-5 h-5" />
                  <span className="font-bold text-lg">{workshop.price}π</span>
                  <span className="text-xs text-muted-foreground ml-1">(+{(workshop.price * 0.05).toFixed(1)}π fee)</span>
                </div>
                <Button
                  className={workshop.status === "draft" ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-secondary text-secondary-foreground hover:bg-secondary/90"}
                  onClick={() => {
                    if (workshop.status === "published") {
                      openEnrollment(workshop)
                    }
                  }}
                >
                  {workshop.status === "draft" ? "Edit listing" : "Enroll Now"}
                </Button>
              </div>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="enrolled" className="space-y-3 mt-4">
          {myWorkshops.map((workshop, idx) => (
            <Card key={idx} className="p-4 space-y-3">
              <div className="space-y-2">
                <h4 className="font-semibold text-lg leading-tight">{workshop.title}</h4>
                <p className="text-sm text-muted-foreground">by {workshop.artisan}</p>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-semibold text-primary">{workshop.progress}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${workshop.progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-sm bg-accent/10 text-accent-foreground p-2 rounded-lg">
                  <Video className="w-4 h-4 shrink-0" />
                  <span className="font-medium">Next session: {workshop.nextSession}</span>
                </div>
              </div>
              <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90">Continue Learning</Button>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <Dialog open={enrollmentOpen} onOpenChange={setEnrollmentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{enrollmentStep === "details" ? "Request enrollment" : "Approval pending"}</DialogTitle>
            <DialogDescription>
              {selectedSession?.title} · {selectedSession?.price}π
            </DialogDescription>
          </DialogHeader>

          {enrollmentStep === "details" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-background/70 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Workshop fee</span>
                  <span className="font-semibold">{selectedSession?.price}π</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-muted-foreground">Platform fee</span>
                  <span className="font-semibold">{((selectedSession?.price ?? 0) * 0.05).toFixed(1)}π</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                  <span className="font-medium">Total</span>
                  <span className="font-bold">{((selectedSession?.price ?? 0) * 1.05).toFixed(1)}π</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="enrollment-notes">Note for the artisan</Label>
                <Textarea
                  id="enrollment-notes"
                  value={enrollmentNotes}
                  onChange={(event) => setEnrollmentNotes(event.target.value)}
                  placeholder="Tell the artisan what you want to practice..."
                />
              </div>
              {enrollmentError ? <p className="text-sm text-destructive">{enrollmentError}</p> : null}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEnrollmentOpen(false)}>Cancel</Button>
                <Button onClick={() => void submitEnrollment()} disabled={enrollmentSubmitting}>
                  {enrollmentSubmitting ? "Creating request..." : "Continue to payment"}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
                <p className="font-medium">Request sent to the artisan</p>
                <p className="mt-1 text-muted-foreground">
                  Payment becomes available after the artisan accepts your request. You will not be charged while approval is pending.
                </p>
              </div>
              {enrollmentError ? <p className="text-sm text-destructive">{enrollmentError}</p> : null}
              {paymentStatus ? <p className="text-sm text-muted-foreground">{paymentStatus}</p> : null}
              <DialogFooter>
                <Button onClick={() => setEnrollmentOpen(false)}>Done</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={sessionRoomOpen} onOpenChange={setSessionRoomOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{selectedSession?.title ?? "Live session"}</DialogTitle>
            <DialogDescription>
              {sessionJoined
                ? `Live with ${selectedSession?.artisan ?? "the artisan"}`
                : `Hosted by ${selectedSession?.artisan ?? "the artisan"} · ${selectedSession?.date ?? "Today"} at ${selectedSession?.time ?? "TBD"}`}
            </DialogDescription>
          </DialogHeader>

          {!sessionJoined ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-gradient-to-br from-primary/10 via-background to-secondary/10 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <Badge className="bg-destructive text-destructive-foreground border-0">LIVE</Badge>
                  <span className="text-sm text-muted-foreground">{selectedSession?.students ?? 0} watching</span>
                </div>
                <div className="aspect-video rounded-lg bg-muted/70 flex items-center justify-center text-4xl text-primary/80">
                  <Video className="h-12 w-12" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-lg border border-border bg-background/70 p-3">
                  <div className="text-muted-foreground">Craft</div>
                  <div className="mt-1 font-medium">{selectedSession?.craft ?? "Workshop"}</div>
                </div>
                <div className="rounded-lg border border-border bg-background/70 p-3">
                  <div className="text-muted-foreground">Length</div>
                  <div className="mt-1 font-medium">{selectedSession?.duration ?? "2 hours"}</div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-background/70 p-3 text-sm text-muted-foreground">
                {selectedSession?.description || "Join the artisan in the live studio for a guided practice session, Q&A, and materials walkthrough."}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSessionRoomOpen(false)}>Close</Button>
                <Button onClick={() => setSessionJoined(true)}><Video className="mr-2 h-4 w-4" />Join live room</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950 p-4 text-white">
                <div className="flex items-center justify-between">
                  <Badge className="bg-destructive text-white border-0">LIVE</Badge>
                  <span className="text-sm text-white/70">{(selectedSession?.students ?? 0) + 1} participants</span>
                </div>
                <div className="flex h-full items-center justify-center pb-6">
                  <div className="text-center">
                    <Avatar className="mx-auto mb-3 h-16 w-16 border-2 border-white/40">
                      <AvatarFallback>{selectedSession?.artisan?.slice(0, 2).toUpperCase() ?? "AW"}</AvatarFallback>
                    </Avatar>
                    <p className="font-medium">{selectedSession?.artisan ?? "Artisan"} is teaching</p>
                    <p className="text-sm text-white/60">Ask questions in the session chat</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant={micEnabled ? "outline" : "secondary"} size="icon" onClick={() => setMicEnabled((enabled) => !enabled)} aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}>
                  <Mic className="h-4 w-4" />
                </Button>
                <Button variant={cameraEnabled ? "outline" : "secondary"} size="icon" onClick={() => setCameraEnabled((enabled) => !enabled)} aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"}>
                  <Camera className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" aria-label="Open session chat"><MessageCircle className="h-4 w-4" /></Button>
                <Button variant="destructive" onClick={leaveSession}><LogOut className="mr-2 h-4 w-4" />Leave session</Button>
              </div>

              <div className="rounded-lg border border-border bg-background/70 p-3 text-sm">
                <p className="font-medium">Session notes</p>
                <p className="mt-1 text-muted-foreground">{selectedSession?.description || "Follow along with the demonstration and keep your materials nearby."}</p>
              </div>
            </div>
          )}

        </DialogContent>
      </Dialog>

      <Dialog open={composerOpen} onOpenChange={onComposerOpenChange}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create your first listing</DialogTitle>
            <DialogDescription>
              Set the lesson details now. You can refine pricing and scheduling later.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium" htmlFor="lesson-title">
                Lesson title
              </label>
              <Input
                id="lesson-title"
                value={composer.title}
                onChange={(event) => setComposer((current) => ({ ...current, title: event.target.value }))}
                placeholder="Wheel Throwing for Beginners"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Craft</label>
              <Select value={composer.craft} onValueChange={(value) => setComposer((current) => ({ ...current, craft: value }))}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select craft" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pottery">Pottery</SelectItem>
                  <SelectItem value="Woodworking">Woodworking</SelectItem>
                  <SelectItem value="Jewelry">Jewelry</SelectItem>
                  <SelectItem value="Textiles">Textiles</SelectItem>
                  <SelectItem value="Leather">Leather</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="lesson-price">
                Price in Pi
              </label>
              <Input
                id="lesson-price"
                type="number"
                min="1"
                value={composer.price}
                onChange={(event) => setComposer((current) => ({ ...current, price: event.target.value }))}
                placeholder="50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="lesson-date">
                Date
              </label>
              <Input
                id="lesson-date"
                value={composer.date}
                onChange={(event) => setComposer((current) => ({ ...current, date: event.target.value }))}
                placeholder="Dec 28, 2024"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="lesson-time">
                Time
              </label>
              <Input
                id="lesson-time"
                value={composer.time}
                onChange={(event) => setComposer((current) => ({ ...current, time: event.target.value }))}
                placeholder="10:00 AM"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="lesson-duration">
                Duration
              </label>
              <Input
                id="lesson-duration"
                value={composer.duration}
                onChange={(event) => setComposer((current) => ({ ...current, duration: event.target.value }))}
                placeholder="2 hours"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium" htmlFor="lesson-description">
                Description
              </label>
              <Textarea
                id="lesson-description"
                value={composer.description}
                onChange={(event) => setComposer((current) => ({ ...current, description: event.target.value }))}
                placeholder="Tell learners what they will make and what materials they need."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onComposerOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handlePublish} disabled={!composer.title.trim() || !composer.price.trim()}>
              Publish listing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
