import { createClient } from "@supabase/supabase-js"

export function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) throw new Error("Supabase server configuration is missing.")
  return createClient<any>(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
}

export async function getAuthenticatedUser(request: Request) {
  const authorization = request.headers.get("authorization")
  const accessToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null
  if (!accessToken) return null

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) throw new Error("Supabase configuration is missing.")

  const client = createClient<any>(url, anonKey, { global: { headers: { Authorization: `Bearer ${accessToken}` } } })
  const { data, error } = await client.auth.getUser(accessToken)
  if (error || !data.user) return null
  return data.user
}

export async function piRequest(path: string, init?: RequestInit) {
  const apiKey = process.env.PI_API_KEY
  if (!apiKey) throw new Error("PI_API_KEY is not configured on the server.")

  const response = await fetch(`${process.env.PI_API_URL ?? "https://api.mainnet.minepi.com"}${path}`, {
    ...init,
    headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  })
  const body = await response.json()
  if (!response.ok) throw new Error(body?.error || "Pi API request failed.")
  return body
}
