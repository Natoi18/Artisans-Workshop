type PiPaymentCallbacks = {
  onReadyForServerApproval: (paymentId: string) => void
  onReadyForServerCompletion: (paymentId: string, transactionId: string | null) => void
  onCancel: (paymentId: string) => void
  onError: (error: Error, payment?: unknown) => void
}

type PiSdk = {
  init: (options: { version: string; sandbox?: boolean }) => void
  authenticate: (scopes: string[], onIncompletePaymentFound: (payment: unknown) => void) => Promise<unknown>
  createPayment: (payment: { amount: number; memo: string; metadata: Record<string, string> }, callbacks: PiPaymentCallbacks) => void
}

declare global {
  interface Window {
    Pi?: PiSdk
  }
}

async function getAccessToken() {
  const { createSupabaseBrowserClient } = await import("@/lib/supabase/client")
  const client = createSupabaseBrowserClient()
  if (!client) return null

  const { data } = await client.auth.getSession()
  return data.session?.access_token ?? null
}

async function callPaymentRoute(path: string, body: Record<string, string>) {
  const accessToken = await getAccessToken()
  if (!accessToken) throw new Error("Sign in before starting a Pi payment.")

  const response = await fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "Pi payment request failed.")
  return result
}

export async function startPiPayment(input: {
  amount: number
  memo: string
  bookingRequestId: string
  onStatus: (status: string) => void
}) {
  if (!window.Pi) {
    throw new Error("Pi Wallet is not available in this browser.")
  }

  window.Pi.init({ version: "2.0" })
  await window.Pi.authenticate(["payments"], () => undefined)

  window.Pi.createPayment(
    {
      amount: input.amount,
      memo: input.memo,
      metadata: { bookingRequestId: input.bookingRequestId },
    },
    {
      onReadyForServerApproval: async (paymentId) => {
        input.onStatus("Verifying payment...")
        await callPaymentRoute("/api/payments/approve", { paymentId, bookingRequestId: input.bookingRequestId })
      },
      onReadyForServerCompletion: async (paymentId, transactionId) => {
        input.onStatus("Completing payment...")
        await callPaymentRoute("/api/payments/complete", {
          paymentId,
          transactionId: transactionId ?? "",
          bookingRequestId: input.bookingRequestId,
        })
        input.onStatus("Payment confirmed")
      },
      onCancel: () => input.onStatus("Payment cancelled"),
      onError: (error) => input.onStatus(error.message),
    },
  )
}
