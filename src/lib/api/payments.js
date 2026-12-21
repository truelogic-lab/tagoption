import { http } from "./client";

export const paymentsApi = {
  provider: () => http.get("/payments/provider"),
  startDeposit: ({ amount, method, phone, email, currency }) =>
    http.post("/payments/deposit", { amount, method, phone, email, currency }),
  status: (orderTrackingId) => http.get(`/payments/status/${encodeURIComponent(orderTrackingId)}`),
};
