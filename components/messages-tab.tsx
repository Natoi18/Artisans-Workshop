"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search } from "lucide-react"
import {
  type BookingRequest,
  fetchBookingRequests,
  updateBookingRequestPaymentStatus,
  updateBookingRequestStatus,
} from "@/lib/booking-store"

export function MessagesTab() {
  const [bookingRequests, setBookingRequests] = useState<BookingRequest[]>([])

  const handleStatusUpdate = async (requestId: string, status: BookingRequest["status"]) => {
    setBookingRequests((current) =>
      current.map((request) => (request.id === requestId ? { ...request, status } : request)),
    )
    await updateBookingRequestStatus(requestId, status)
  }

  const handlePaymentUpdate = async (requestId: string, paymentStatus: BookingRequest["paymentStatus"]) => {
    setBookingRequests((current) =>
      current.map((request) => (request.id === requestId ? { ...request, paymentStatus } : request)),
    )
    await updateBookingRequestPaymentStatus(requestId, paymentStatus)
  }

  useEffect(() => {
    let isMounted = true

    const syncRequests = async () => {
      const requests = await fetchBookingRequests()
      if (isMounted) {
        setBookingRequests(requests as BookingRequest[])
      }
    }

    void syncRequests()

    window.addEventListener("storage", syncRequests)
    window.addEventListener("artisans-workshop:booking-requests-updated", syncRequests)

    return () => {
      isMounted = false
      window.removeEventListener("storage", syncRequests)
      window.removeEventListener("artisans-workshop:booking-requests-updated", syncRequests)
    }
  }, [])

  const conversations = [
    {
      name: "Maria Santos",
      lastMessage: "Thank you for joining the workshop!",
      time: "2m ago",
      unread: 2,
      online: true,
    },
    { name: "Sarah Chen", lastMessage: "The materials list has been sent", time: "1h ago", unread: 0, online: true },
    {
      name: "John Doe",
      lastMessage: "Looking forward to our session tomorrow",
      time: "3h ago",
      unread: 1,
      online: false,
    },
    { name: "Ahmed Hassan", lastMessage: "Here are the practice exercises", time: "1d ago", unread: 0, online: false },
    {
      name: "Elena Rodriguez",
      lastMessage: "Great progress on your weaving!",
      time: "2d ago",
      unread: 0,
      online: false,
    },
  ]

  return (
    <div className="space-y-4">
      {/* Booking Requests */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Lesson requests</h3>
          <Badge className="bg-primary text-primary-foreground border-0">{bookingRequests.length}</Badge>
        </div>

        {bookingRequests.length > 0 ? (
          <div className="space-y-2">
            {bookingRequests.map((request) => (
              <Card key={request.id} className="p-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="font-semibold">{request.lessonTitle}</h4>
                    <p className="text-sm text-muted-foreground">
                      {request.date} at {request.time} · {request.artisanName}
                    </p>
                    {request.notes ? <p className="text-sm text-muted-foreground line-clamp-2">{request.notes}</p> : null}
                  </div>
                  <Badge className="bg-secondary text-secondary-foreground border-0 capitalize">{request.status}</Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="outline" className={request.paymentStatus === "paid" ? "border-emerald-500 text-emerald-600" : "border-amber-500 text-amber-600"}>
                    {request.paymentStatus === "paid" ? "Payment confirmed" : "Awaiting payment"}
                  </Badge>

                  {request.status === "pending" && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => void handleStatusUpdate(request.id, "declined")}>
                        Decline
                      </Button>
                      <Button size="sm" onClick={() => void handleStatusUpdate(request.id, "accepted")}>
                        Accept
                      </Button>
                    </div>
                  )}

                  {request.status === "accepted" && (
                    <Button
                      size="sm"
                      className={request.paymentStatus === "paid" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                      onClick={() =>
                        void handlePaymentUpdate(request.id, request.paymentStatus === "paid" ? "unpaid" : "paid")
                      }
                    >
                      {request.paymentStatus === "paid" ? "Mark unpaid" : "Mark paid"}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-4 text-sm text-muted-foreground">
            No booking requests yet. Lesson requests will appear here once a learner books a session.
          </Card>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search messages..." className="pl-10" />
      </div>

      {/* Conversations */}
      <div className="space-y-2">
        {conversations.map((conversation, idx) => (
          <Card key={idx} className="p-3 cursor-pointer hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar className="w-12 h-12">
                  <AvatarImage src="/placeholder-user.jpg" alt={conversation.name} />
                  <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                    {conversation.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                {conversation.online && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-card rounded-full" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h4 className="font-semibold truncate">{conversation.name}</h4>
                  <span className="text-xs text-muted-foreground shrink-0">{conversation.time}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground truncate">{conversation.lastMessage}</p>
                  {conversation.unread > 0 && (
                    <Badge className="bg-primary text-primary-foreground border-0 rounded-full h-5 min-w-5 px-1.5 text-xs shrink-0">
                      {conversation.unread}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
