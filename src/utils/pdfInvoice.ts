import PDFDocument from "pdfkit";
import type { Response } from "express";

export interface InvoicePayload {
  bookingReference: string;
  transactionId: string;
  paymentStatus: string;
  paidAt?: Date | string;
  patientName: string;
  patientEmail: string;
  doctorName: string;
  specialization: string;
  registrationNumber: string;
  clinicAffiliation: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: string;
  feeAmount: number;
  currency: string;
  appointmentStatus: string;
}

export function streamConsultationInvoicePdf(
  res: Response,
  invoice: InvoicePayload
): void {
  const doc = new PDFDocument({ size: "A4", margin: 50 });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="CareSync-Invoice-${invoice.bookingReference}.pdf"`
  );

  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 95).fill("#0f766e");
  doc
    .fillColor("#ffffff")
    .fontSize(24)
    .font("Helvetica-Bold")
    .text("CareSync", 50, 28);
  doc
    .fontSize(10)
    .font("Helvetica")
    .text("Next-Gen Telehealth & Specialist Care Booking Platform", 50, 58);

  doc
    .fontSize(14)
    .font("Helvetica-Bold")
    .text("CONSULTATION INVOICE", 340, 32, { align: "right", width: 205 });
  doc
    .fontSize(9)
    .font("Helvetica")
    .text(`Ref: ${invoice.bookingReference}`, 340, 54, { align: "right", width: 205 });

  doc.fillColor("#0f172a").y = 120;

  // Status summary
  doc
    .fontSize(10)
    .font("Helvetica-Bold")
    .text("Payment Status:", 50, 120)
    .font("Helvetica")
    .fillColor(invoice.paymentStatus === "Paid" ? "#059669" : "#d97706")
    .text(invoice.paymentStatus.toUpperCase(), 150, 120);

  doc
    .fillColor("#0f172a")
    .font("Helvetica-Bold")
    .text("Transaction ID:", 320, 120)
    .font("Helvetica")
    .text(invoice.transactionId || "N/A", 415, 120);

  doc
    .font("Helvetica-Bold")
    .text("Appointment Status:", 50, 140)
    .font("Helvetica")
    .text(invoice.appointmentStatus, 165, 140);

  doc
    .font("Helvetica-Bold")
    .text("Payment Date:", 320, 140)
    .font("Helvetica")
    .text(
      invoice.paidAt ? new Date(invoice.paidAt).toLocaleString("en-GB") : "Pending",
      415,
      140
    );

  // Divider
  doc.moveTo(50, 168).lineTo(545, 168).strokeColor("#cbd5e1").stroke();

  // Patient & Doctor details
  doc
    .fillColor("#0f766e")
    .fontSize(11)
    .font("Helvetica-Bold")
    .text("Patient Information", 50, 185)
    .text("Specialist Information", 310, 185);

  doc.fillColor("#1e293b").fontSize(10).font("Helvetica");
  doc.text(`Name: ${invoice.patientName}`, 50, 206);
  doc.text(`Email: ${invoice.patientEmail}`, 50, 224);

  doc.text(`Doctor: ${invoice.doctorName}`, 310, 206);
  doc.text(`Specialty: ${invoice.specialization}`, 310, 224);
  doc.text(`Reg. No: ${invoice.registrationNumber}`, 310, 242);
  doc.text(`Clinic: ${invoice.clinicAffiliation}`, 310, 260);

  // Consultation Schedule Table
  const tableTop = 305;
  doc.rect(50, tableTop, 495, 28).fill("#f1f5f9");
  doc.fillColor("#0f172a").fontSize(10).font("Helvetica-Bold");
  doc.text("Description", 62, tableTop + 9);
  doc.text("Date & Time", 250, tableTop + 9);
  doc.text("Mode", 390, tableTop + 9);
  doc.text("Amount", 465, tableTop + 9, { width: 68, align: "right" });

  doc.font("Helvetica").fillColor("#334155");
  doc.text(`Specialist Consultation (${invoice.specialization})`, 62, tableTop + 42, {
    width: 180,
  });
  doc.text(`${invoice.date} | ${invoice.startTime} - ${invoice.endTime}`, 250, tableTop + 42, {
    width: 135,
  });
  doc.text(invoice.mode, 390, tableTop + 42);
  doc.text(`${invoice.currency} ${invoice.feeAmount.toFixed(2)}`, 455, tableTop + 42, {
    width: 78,
    align: "right",
  });

  doc.moveTo(50, tableTop + 78).lineTo(545, tableTop + 78).strokeColor("#cbd5e1").stroke();

  // Fee Breakdown
  const platformFee = 0;
  const total = invoice.feeAmount + platformFee;
  doc.font("Helvetica").fillColor("#475569").fontSize(10);
  doc.text("Consultation Fee:", 360, tableTop + 96);
  doc.text(`${invoice.currency} ${invoice.feeAmount.toFixed(2)}`, 455, tableTop + 96, {
    width: 78,
    align: "right",
  });
  doc.text("Platform Fee:", 360, tableTop + 114);
  doc.text(`${invoice.currency} ${platformFee.toFixed(2)}`, 455, tableTop + 114, {
    width: 78,
    align: "right",
  });
  doc.font("Helvetica-Bold").fillColor("#0f766e").fontSize(12);
  doc.text("Total Paid:", 360, tableTop + 138);
  doc.text(`${invoice.currency} ${total.toFixed(2)}`, 445, tableTop + 138, {
    width: 88,
    align: "right",
  });

  // Footer disclaimer
  doc
    .fontSize(8)
    .font("Helvetica")
    .fillColor("#64748b")
    .text(
      "This is a computer-generated receipt issued by CareSync. For billing or appointment assistance, contact support@caresync.com.",
      50,
      740,
      { align: "center", width: 495 }
    );

  doc.end();
}
