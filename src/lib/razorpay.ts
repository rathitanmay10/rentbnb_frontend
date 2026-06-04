declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay: new (options: Record<string, unknown>) => { open(): void }
  }
}

export function openRazorpayCheckout(opts: {
  keyId: string
  orderId: string
  amountDecimal: string
  name?: string
  userEmail?: string
  onDismiss?: () => void
}): void {
  const rzp = new window.Razorpay({
    key: opts.keyId,
    amount: Math.round(parseFloat(opts.amountDecimal) * 100),
    currency: 'INR',
    order_id: opts.orderId,
    name: opts.name ?? 'RentBnB',
    prefill: { email: opts.userEmail ?? '' },
    theme: { color: '#ef4444' },
    modal: { ondismiss: opts.onDismiss },
  })
  rzp.open()
}
