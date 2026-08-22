import { NextResponse } from "next/server"
import { getAuthenticatedUser, getServerSupabase, piRequest } from "@/lib/pi-server"

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 })

    const { paymentId, bookingRequestId } = await request.json()
    if (typeof paymentId !== "string" || typeof bookingRequestId !== "string") {
      return NextResponse.json({ error: "Payment and booking identifiers are required." }, { status: 400 })
    }

    const supabase = getServerSupabase()
    const { data: booking, error: bookingError } = await supabase
      .from("booking_requests")
      .select("id, learner_id, artisan_id, listing_id, status, workshop_listings(price_pi)")
      .eq("id", bookingRequestId)
      .eq("learner_id", user.id)
      .single()

    if (bookingError || !booking || booking.status !== "accepted" || !booking.listing_id) {
      return NextResponse.json({ error: "Booking is not eligible for payment." }, { status: 400 })
    }

    const payment = await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}`)
    const metadataBookingId = payment.metadata?.bookingRequestId
    const workshopListing = Array.isArray(booking.workshop_listings) ? booking.workshop_listings[0] : booking.workshop_listings
    const expectedAmount = Number(workshopListing?.price_pi ?? 0) * 1.05

    if (metadataBookingId !== bookingRequestId || Number(payment.amount) !== Number(expectedAmount.toFixed(2))) {
      return NextResponse.json({ error: "Payment details do not match this booking." }, { status: 400 })
    }

    await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}/approve`, { method: "POST" })

    const { error: transactionError } = await supabase.from("payment_transactions").upsert({
      booking_request_id: bookingRequestId,
      learner_id: booking.learner_id,
      artisan_id: booking.artisan_id,
      pi_payment_id: paymentId,
      amount_pi: Number(payment.amount),
      platform_fee_pi: Number((Number(payment.amount) * (0.05 / 1.05)).toFixed(2)),
      status: "approved",
      created_by: user.id,
      updated_by: user.id,
    }, { onConflict: "booking_request_id" })

    if (transactionError) throw transactionError
    return NextResponse.json({ approved: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Payment approval failed." }, { status: 500 })
  }
}
