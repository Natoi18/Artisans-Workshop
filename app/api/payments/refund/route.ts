import { NextResponse } from "next/server"
import { getAuthenticatedUser, getServerSupabase, piRequest } from "@/lib/pi-server"

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 })

    const { bookingRequestId } = await request.json()
    if (typeof bookingRequestId !== "string") {
      return NextResponse.json({ error: "Booking identifier is required." }, { status: 400 })
    }

    const supabase = getServerSupabase()
    const { data: payment, error } = await supabase
      .from("payment_transactions")
      .select("id, pi_payment_id, status, booking_request_id, learner_id")
      .eq("booking_request_id", bookingRequestId)
      .eq("learner_id", user.id)
      .eq("status", "completed")
      .single()

    if (error || !payment) {
      return NextResponse.json({ error: "No completed payment is eligible for refund." }, { status: 400 })
    }

    await piRequest(`/v2/payments/${encodeURIComponent(payment.pi_payment_id)}/refund`, { method: "POST" })

    const now = new Date().toISOString()
    const { error: paymentUpdateError } = await supabase
      .from("payment_transactions")
      .update({ status: "refunded", updated_at: now, updated_by: user.id })
      .eq("id", payment.id)

    if (paymentUpdateError) throw paymentUpdateError

    const { error: bookingUpdateError } = await supabase
      .from("booking_requests")
      .update({ status: "refunded", updated_at: now, updated_by: user.id })
      .eq("id", bookingRequestId)
      .eq("learner_id", user.id)

    if (bookingUpdateError) throw bookingUpdateError
    return NextResponse.json({ refunded: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Refund failed." }, { status: 500 })
  }
}
