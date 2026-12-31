/** Phase 1: explicit consent + allowlisted public page views.
 * Do not activate conversion or payment events without a separate verified
 * aggregate approach. Checkout does not load the analytics library.
 */
export const YM_ID = Number(process.env.NEXT_PUBLIC_YM_ID ?? "") || 0;

export function goal(_name: "order_sent" | "pay_start" | "paid") {
  // Intentionally disabled. Do not send customer/order/payment data.
}
