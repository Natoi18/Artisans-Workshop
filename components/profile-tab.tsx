"use client"

import { useEffect, useMemo, useState } from "react"
import { Session } from "@supabase/supabase-js"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Coins,
  TrendingUp,
  Award,
  Settings,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
  Star,
  Video,
  Sparkles,
  ClipboardList,
  CreditCard,
  LogIn,
  CalendarClock,
} from "lucide-react"
import { createSupabaseBrowserClient } from "@/lib/supabase/client"
import { type BookingRequest, fetchBookingRequests } from "@/lib/booking-store"

interface ProfileTabProps {
  role: "learner" | "artisan"
  onRoleChange: (role: "learner" | "artisan") => void
  onCreateListing: () => void
}

export function ProfileTab({ role, onRoleChange, onCreateListing }: ProfileTabProps) {
  const isArtisan = role === "artisan"
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState("")
  const [authMessage, setAuthMessage] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [bookingRequests, setBookingRequests] = useState<BookingRequest[]>([])
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)
  const [profileName, setProfileName] = useState("Your Name")
  const [profileCraft, setProfileCraft] = useState("Pottery artisan")

  useEffect(() => {
    if (!supabase) {
      return
    }

    let isMounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session)
      }
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => {
      isMounted = false
      authListener.subscription.unsubscribe()
    }
  }, [supabase])

  useEffect(() => {
    let isMounted = true

    const syncBookings = async () => {
      const requests = await fetchBookingRequests()
      if (isMounted) {
        setBookingRequests(requests as BookingRequest[])
      }
    }

    void syncBookings()

    window.addEventListener("artisans-workshop:booking-requests-updated", syncBookings)

    return () => {
      isMounted = false
      window.removeEventListener("artisans-workshop:booking-requests-updated", syncBookings)
    }
  }, [])

  useEffect(() => {
    const savedProfile = window.localStorage.getItem("artisans-workshop:profile")
    if (!savedProfile) return

    try {
      const profile = JSON.parse(savedProfile) as { name?: string; craft?: string }
      if (profile.name) setProfileName(profile.name)
      if (profile.craft) setProfileCraft(profile.craft)
    } catch {
      window.localStorage.removeItem("artisans-workshop:profile")
    }
  }, [])

  const saveProfile = () => {
    const name = profileName.trim() || "Your Name"
    const craft = profileCraft.trim() || "Pottery artisan"
    setProfileName(name)
    setProfileCraft(craft)
    window.localStorage.setItem("artisans-workshop:profile", JSON.stringify({ name, craft }))
    setProfileEditorOpen(false)
  }

  const pendingRequestCount = bookingRequests.filter((request) => request.status === "pending").length
  const confirmedSessionCount = bookingRequests.filter((request) => request.status === "accepted").length
  const paidRevenue = bookingRequests
    .filter((request) => request.status === "accepted" && request.paymentStatus === "paid")
    .reduce((total, request) => total + 1, 0)

  const upcomingBookings = bookingRequests
    .filter((request) => request.status !== "declined")
    .slice(0, 3)

  const handleSendMagicLink = async () => {
    if (!supabase || !email.trim()) {
      setAuthMessage("Enter an email address to receive a sign-in link.")
      return
    }

    setAuthLoading(true)
    setAuthMessage(null)

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    setAuthLoading(false)

    if (error) {
      setAuthMessage(error.message)
      return
    }

    setAuthMessage("Check your inbox for the sign-in link.")
  }

  const handleSignOut = async () => {
    if (!supabase) {
      return
    }

    setAuthLoading(true)
    setAuthMessage(null)

    const { error } = await supabase.auth.signOut()

    setAuthLoading(false)

    if (error) {
      setAuthMessage(error.message)
      return
    }

    setAuthMessage("Signed out.")
  }

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-4 border-primary/20 bg-gradient-to-br from-background via-primary/5 to-secondary/5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <Badge className="bg-primary text-primary-foreground border-0">Supabase auth</Badge>
            <h2 className="text-xl font-bold">Connect your account</h2>
            <p className="text-sm text-muted-foreground">
              Sign in with a magic link so workshop publishing and booking requests can sync to the backend.
            </p>
          </div>
          <div className="rounded-full bg-primary/10 p-3 text-primary">
            <LogIn className="h-6 w-6" />
          </div>
        </div>

        {session?.user ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-border bg-background/70 p-4 text-sm">
              <div className="font-medium">Signed in</div>
              <div className="text-muted-foreground">{session.user.email || session.user.id}</div>
            </div>
            <Button variant="outline" className="w-full bg-transparent" onClick={handleSignOut} disabled={authLoading}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="auth-email">
                Email address
              </label>
              <Input
                id="auth-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <Button className="w-full" onClick={handleSendMagicLink} disabled={authLoading}>
              Send magic link
            </Button>
          </div>
        )}

        {authMessage ? <p className="text-sm text-muted-foreground">{authMessage}</p> : null}
      </Card>

      {isArtisan ? (
        <Card className="p-4 space-y-4 border-primary/20 bg-gradient-to-br from-secondary/10 via-background to-primary/10">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Studio dashboard</p>
              <h2 className="text-xl font-bold">Bookings</h2>
            </div>
            <Badge className="bg-primary text-primary-foreground border-0">
              {pendingRequestCount} pending
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Pending", value: pendingRequestCount, icon: CalendarClock },
              { label: "Confirmed", value: confirmedSessionCount, icon: Award },
              { label: "Paid", value: paidRevenue, icon: Coins },
            ].map((stat) => {
              const Icon = stat.icon
              return (
                <div key={stat.label} className="rounded-lg border border-border bg-background/70 p-3 text-center">
                  <Icon className="mx-auto mb-2 h-4 w-4 text-primary" />
                  <div className="text-lg font-bold">{stat.value}</div>
                  <div className="text-[11px] text-muted-foreground">{stat.label}</div>
                </div>
              )
            })}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Upcoming sessions</h3>
              <span className="text-xs text-muted-foreground">{upcomingBookings.length} items</span>
            </div>

            {upcomingBookings.length > 0 ? (
              upcomingBookings.map((request) => (
                <div key={request.id} className="rounded-lg border border-border bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{request.lessonTitle}</p>
                      <p className="text-xs text-muted-foreground">
                        {request.date} at {request.time} · {request.artisanName}
                      </p>
                    </div>
                    <Badge
                      className={`border-0 capitalize ${
                        request.status === "accepted"
                          ? "bg-emerald-500 text-white"
                          : request.status === "pending"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-500 text-white"
                      }`}
                    >
                      {request.status}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{request.paymentStatus === "paid" ? "Payment confirmed" : "Awaiting payment"}</span>
                    <span>{request.notes ? request.notes.slice(0, 32) : "No notes"}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                No bookings yet. Once learners request a lesson, they will appear here.
              </div>
            )}
          </div>
        </Card>
      ) : null}

      {!isArtisan ? (
        <Card className="p-6 space-y-4 border-primary/20 bg-gradient-to-br from-primary/10 via-background to-accent/10">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold">Turn your craft into income</h2>
              <p className="text-sm text-muted-foreground">
                Publish your first class, set a price, and start accepting bookings.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: ClipboardList, label: "Create profile" },
              { icon: CreditCard, label: "Set pricing" },
              { icon: Award, label: "Get verified" },
            ].map((step) => {
              const Icon = step.icon
              return (
                <div key={step.label} className="rounded-lg border border-border bg-background/70 p-3 text-sm">
                  <Icon className="mb-2 h-4 w-4 text-primary" />
                  <span className="font-medium">{step.label}</span>
                </div>
              )
            })}
          </div>

          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                onRoleChange("artisan")
                onCreateListing()
              }}
            >
              Become an Artisan
            </Button>
            <Button variant="outline" className="flex-1 bg-transparent">
              See requirements
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-6 space-y-4 border-primary/20 bg-gradient-to-br from-secondary/10 via-background to-primary/10">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Badge className="bg-secondary text-secondary-foreground border-0">Artisan mode</Badge>
              <h2 className="text-xl font-bold">Your studio is ready</h2>
              <p className="text-sm text-muted-foreground">
                Finish your profile and publish the first lesson to start receiving bookings.
              </p>
            </div>
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <Sparkles className="h-6 w-6" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Profile completion", value: "70%" },
              { label: "Draft listings", value: "1" },
              { label: "Pending requests", value: "0" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-lg border border-border bg-background/70 p-3">
                <div className="text-xs text-muted-foreground">{stat.label}</div>
                <div className="mt-1 text-lg font-bold">{stat.value}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-background/70 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Setup checklist</span>
              <span className="text-muted-foreground">2 of 3 complete</span>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Profile photo and bio</span>
                <span className="text-primary">Done</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Set hourly rate</span>
                <span className="text-primary">Done</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Publish first listing</span>
                <span>Next</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button className="flex-1" onClick={onCreateListing}>
              Publish first lesson
            </Button>
            <Button variant="outline" className="flex-1 bg-transparent" onClick={() => onRoleChange("learner")}>
              Switch to learner
            </Button>
          </div>
        </Card>
      )}

      {/* Profile Header */}
      <Card className="p-6 space-y-4">
        <div className="flex items-start gap-4">
          <Avatar className="w-20 h-20 border-2 border-primary">
            <AvatarImage src="/placeholder-user.jpg" alt="Your Profile" />
            <AvatarFallback className="bg-primary/10 text-primary font-bold text-xl">YO</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h2 className="font-bold text-xl">{profileName}</h2>
            <p className="text-muted-foreground text-sm">{isArtisan ? profileCraft : "Learner"}</p>
            <Badge className="mt-2 bg-secondary/10 text-secondary border-0">
              {isArtisan ? "Verified creator" : "Member since Dec 2024"}
            </Badge>
          </div>
        </div>
        <Button variant="outline" className="w-full bg-transparent" onClick={() => setProfileEditorOpen(true)}>
          {isArtisan ? "Edit studio profile" : "Edit Profile"}
        </Button>
      </Card>

      <Dialog open={profileEditorOpen} onOpenChange={setProfileEditorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit studio profile</DialogTitle>
            <DialogDescription>Keep your public identity current for learners discovering your work.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="profile-name">Display name</label>
              <Input id="profile-name" value={profileName} onChange={(event) => setProfileName(event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="profile-craft">Craft</label>
              <Input id="profile-craft" value={profileCraft} onChange={(event) => setProfileCraft(event.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileEditorOpen(false)}>Cancel</Button>
            <Button onClick={saveProfile}>Save profile</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pi Wallet */}
      <Card className="p-6 bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 border-0 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Pi Balance</p>
            <div className="flex items-center gap-2">
              <Coins className="w-6 h-6 text-accent" />
              <span className="font-bold text-3xl">1,245</span>
              <span className="text-lg text-muted-foreground">π</span>
            </div>
          </div>
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
            {isArtisan ? "Withdraw Pi" : "Add Pi"}
          </Button>
        </div>
        <div className="flex items-center gap-2 text-sm text-green-600">
          <TrendingUp className="w-4 h-4" />
          <span className="font-medium">{isArtisan ? "+385π this month" : "+125π this month"}</span>
        </div>
      </Card>

      {isArtisan ? (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Earnings Overview</h3>
            <Button variant="ghost" size="sm" className="text-primary">
              View All
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Total", value: "2,450π", icon: Coins },
              { label: "This Month", value: "385π", icon: TrendingUp },
              { label: "Platform Fee", value: "122.5π", icon: Award },
            ].map((stat, idx) => {
              const Icon = stat.icon
              return (
                <div key={idx} className="text-center space-y-1">
                  <Icon className="w-5 h-5 mx-auto text-primary" />
                  <div className="font-bold text-lg">{stat.value}</div>
                  <div className="text-xs text-muted-foreground">{stat.label}</div>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground text-center pt-2 border-t border-border">
            5% platform fee supports app maintenance and community growth
          </p>
        </Card>
      ) : null}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: isArtisan ? "Videos" : "Enrolled", value: isArtisan ? "42" : "8", icon: Video },
          { label: isArtisan ? "Workshops" : "Completed", value: isArtisan ? "18" : "5", icon: Award },
          { label: isArtisan ? "Rating" : "Reviews", value: isArtisan ? "4.9" : "12", icon: Star },
        ].map((stat, idx) => {
          const Icon = stat.icon
          return (
            <Card key={idx} className="p-4 text-center space-y-2">
              <Icon className="w-6 h-6 mx-auto text-primary" />
              <div className="font-bold text-2xl">{stat.value}</div>
              <div className="text-xs text-muted-foreground">{stat.label}</div>
            </Card>
          )
        })}
      </div>

      {/* Menu Items */}
      <Card className="divide-y divide-border">
        {[
          { icon: Settings, label: "Settings", href: "#" },
          { icon: Bell, label: "Notifications", href: "#", badge: "3" },
          { icon: Award, label: isArtisan ? "Artisan profile" : "Become an Artisan", href: "#" },
          { icon: HelpCircle, label: "Help & Support", href: "#" },
        ].map((item, idx) => {
          const Icon = item.icon
          return (
            <button
              key={idx}
              className="w-full flex items-center justify-between p-4 hover:bg-accent/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Icon className="w-5 h-5 text-muted-foreground" />
                <span className="font-medium">{item.label}</span>
              </div>
              <div className="flex items-center gap-2">
                {item.badge && <Badge className="bg-primary text-primary-foreground border-0">{item.badge}</Badge>}
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </div>
            </button>
          )
        })}
        <button className="w-full flex items-center gap-3 p-4 hover:bg-destructive/5 transition-colors text-destructive">
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Log Out</span>
        </button>
      </Card>
    </div>
  )
}
