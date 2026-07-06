declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay: new (options: Record<string, unknown>) => { open(): void }
  }
}

export interface RazorpaySuccess {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

export function openRazorpayCheckout(opts: {
  keyId: string
  orderId: string
  amountDecimal: string
  name?: string
  description?: string
  userEmail?: string
  /** Fires when payment completes in the popup. Backend reconciles the payment async;
   *  the caller should route to a page that polls booking status. */
  onSuccess?: (res: RazorpaySuccess) => void
  onDismiss?: () => void
}): void {
  const rzp = new window.Razorpay({
    key: opts.keyId,
    amount: Math.round(Number(Number(opts.amountDecimal).toFixed(2)) * 100), // paise
    currency: 'INR',
    order_id: opts.orderId,
    name: opts.name ?? 'RentBnB',
    description: opts.description,
    prefill: { email: opts.userEmail ?? '' },
    theme: { color: '#ef4444' },
    handler: opts.onSuccess
      ? (res: RazorpaySuccess) => opts.onSuccess!(res)
      : undefined,
    modal: { ondismiss: opts.onDismiss },
  })
  rzp.open()
}
