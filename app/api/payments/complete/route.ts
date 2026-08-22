import { NextResponse } from "next/server"
import { getAuthenticatedUser, getServerSupabase, piRequest } from "@/lib/pi-server"

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 })

    const { paymentId, transactionId, bookingRequestId } = await request.json()
    if (typeof paymentId !== "string" || typeof transactionId !== "string" || typeof bookingRequestId !== "string" || !transactionId) {
      return NextResponse.json({ error: "Payment, transaction, and booking identifiers are required." }, { status: 400 })
    }

    const supabase = getServerSupabase()
    const { data: payment, error: paymentError } = await supabase
      .from("payment_transactions")
      .select("id, booking_request_id, learner_id, status")
      .eq("pi_payment_id", paymentId)
      .eq("booking_request_id", bookingRequestId)
      .eq("learner_id", user.id)
      .single()

    if (paymentError || !payment || payment.status === "refunded") {
      return NextResponse.json({ error: "Approved payment record was not found." }, { status: 400 })
    }

    await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}/complete`, {
      method: "POST",
      body: JSON.stringify({ txid: transactionId }),
    })

    const { error: updateError } = await supabase
      .from("payment_transactions")
      .update({ pi_transaction_id: transactionId, status: "completed", completed_at: new Date().toISOString(), updated_by: user.id })
      .eq("id", payment.id)

    if (updateError) throw updateError
    return NextResponse.json({ completed: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Payment completion failed." }, { status: 500 })
  }
}
