export const USER_ROLES = {
  USER: "user",
  OPERATOR: "operator",
  ADMIN: "admin",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const AUTH_PROVIDERS = {
  LOCAL: "local",
  GOOGLE: "google",
} as const;

export type AuthProvider = (typeof AUTH_PROVIDERS)[keyof typeof AUTH_PROVIDERS];

export const VERIFICATION_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

export type VerificationStatus =
  (typeof VERIFICATION_STATUS)[keyof typeof VERIFICATION_STATUS];

export const CONSULTATION_MODES = {
  IN_PERSON: "In-Person",
  ONLINE: "Online",
} as const;

export type ConsultationMode =
  (typeof CONSULTATION_MODES)[keyof typeof CONSULTATION_MODES];

export const SLOT_STATUS = {
  AVAILABLE: "available",
  HELD: "held",
  BOOKED: "booked",
  CANCELLED: "cancelled",
} as const;

export type SlotStatus = (typeof SLOT_STATUS)[keyof typeof SLOT_STATUS];

export const APPOINTMENT_STATUS = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In-Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export type AppointmentStatus =
  (typeof APPOINTMENT_STATUS)[keyof typeof APPOINTMENT_STATUS];

export const ATTENDANCE_STATUS = {
  PENDING: "pending",
  PRESENT: "present",
  ABSENT: "absent",
} as const;

export type AttendanceStatus =
  (typeof ATTENDANCE_STATUS)[keyof typeof ATTENDANCE_STATUS];

export const PAYMENT_STATUS = {
  UNPAID: "Unpaid",
  PAID: "Paid",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_GATEWAY = {
  SSLCOMMERZ: "sslcommerz",
  STRIPE: "stripe",
} as const;

export type PaymentGateway =
  (typeof PAYMENT_GATEWAY)[keyof typeof PAYMENT_GATEWAY];

export const TICKET_STATUS = {
  OPEN: "open",
  IN_REVIEW: "in_review",
  RESOLVED: "resolved",
} as const;

export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS];
