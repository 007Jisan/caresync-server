import crypto from "crypto";

export function generateBookingReference(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CS-${datePart}-${randomPart}`;
}

export function generateTransactionId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `TXN-${ts}-${rand}`;
}

export function generateMeetingLink(bookingReference: string): string {
  const slug = bookingReference.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `https://meet.jit.si/caresync-${slug}`;
}
