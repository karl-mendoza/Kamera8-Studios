/** Deliver a validated contact message via Resend (email) or a generic webhook. */
export async function deliverContactMessage(config, message, fetchImpl = fetch) {
  const { resendApiKey, to, from, webhookUrl } = config.contact
  const text = [`Name: ${message.name}`, `Email: ${message.email}`, `Subject: ${message.subject}`, '', message.message].join('\n')

  if (resendApiKey && to && from) {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: to.split(',').map((address) => address.trim()).filter(Boolean),
        reply_to: message.email,
        subject: `Website enquiry: ${message.subject}`,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Resend responded with HTTP ${response.status}`)
    return
  }

  if (webhookUrl) {
    const response = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...message, text, receivedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Contact webhook responded with HTTP ${response.status}`)
    return
  }

  throw new Error('No contact transport configured')
}
