import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { User } from "../modules/users/user.model.js";
import { Department } from "../modules/departments/department.model.js";
import { DoctorProfile } from "../modules/doctors/doctor.model.js";
import { Slot } from "../modules/slots/slot.model.js";
import { Appointment } from "../modules/appointments/appointment.model.js";
import { Payment } from "../modules/payments/payment.model.js";
import { Review } from "../modules/reviews/review.model.js";
import {
  APPOINTMENT_STATUS,
  AUTH_PROVIDERS,
  CONSULTATION_MODES,
  PAYMENT_GATEWAY,
  PAYMENT_STATUS,
  SLOT_STATUS,
  USER_ROLES,
  VERIFICATION_STATUS,
} from "../types/enums.js";
import { hashPassword } from "../utils/password.js";
import { generateBookingReference, generateTransactionId } from "../utils/bookingRef.js";

const DEPARTMENTS_DATA = [
  {
    name: "Cardiology",
    slug: "cardiology",
    description: "Heart health, hypertension, arrhythmia, ECG review, and preventive cardiac care.",
    icon: "HeartPulse",
    clinicPartners: ["CareSync Heart Institute", "Square Cardiac Center", "United Heart Clinic"],
  },
  {
    name: "Neurology",
    slug: "neurology",
    description: "Migraine, epilepsy, stroke recovery, neuropathy, and sleep disorder consultations.",
    icon: "Brain",
    clinicPartners: ["Dhaka Neuro Care", "Evercare Brain & Spine Center"],
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    description: "Infant growth, childhood immunization, respiratory care, and adolescent wellness.",
    icon: "Baby",
    clinicPartners: ["LittleCare Children Clinic", "Metropolitan Kids Hospital"],
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    description: "Clinical dermatology, eczema, acne management, hair loss, and skin allergy care.",
    icon: "Sparkles",
    clinicPartners: ["DermaPlus Skin Studio", "ClearSkin Medical Center"],
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    description: "Joint pain, sports injuries, spine care, fracture recovery, and rehabilitation.",
    icon: "Bone",
    clinicPartners: ["Apex Ortho & Trauma Care", "City Spine Center"],
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    description: "Primary care, fever, diabetes, thyroid disorders, and preventive health checkups.",
    icon: "Stethoscope",
    clinicPartners: ["CareSync Central Clinic", "Popular Medical Complex"],
  },
];

const DOCTORS_SEED = [
  {
    name: "Dr. Mahfuzul Karim",
    email: "mahfuz.karim@caresync.com",
    department: "Cardiology",
    specialization: "Interventional Cardiologist",
    clinic: "CareSync Heart Institute",
    regNo: "BMDC-A-48219",
    qualifications: ["MBBS (DMC)", "MD (Cardiology)", "FCPS"],
    experienceYears: 14,
    city: "Dhaka",
    address: "House 18, Road 27, Dhanmondi, Dhaka",
    fee: 1500,
    conditions: ["Chest Pain", "Hypertension", "Arrhythmia", "Cholesterol", "Shortness of Breath"],
    bio: "Senior interventional cardiologist specializing in preventive heart screening, complex hypertension, and echocardiography-guided care.",
    avatar: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=500&q=80",
    rating: 4.9,
  },
  {
    name: "Dr. Nusrat Jahan",
    email: "nusrat.jahan@caresync.com",
    department: "Neurology",
    specialization: "Clinical Neurologist",
    clinic: "Dhaka Neuro Care",
    regNo: "BMDC-A-51904",
    qualifications: ["MBBS", "MD (Neurology)", "MRCP (UK)"],
    experienceYears: 11,
    city: "Dhaka",
    address: "Plot 42, Gulshan Avenue, Dhaka",
    fee: 1600,
    conditions: ["Migraine", "Dizziness", "Numbness", "Epilepsy", "Insomnia"],
    bio: "Focuses on evidence-based migraine management, neuropathic disorders, and tele-neurology follow-up care.",
    avatar: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=500&q=80",
    rating: 4.8,
  },
  {
    name: "Dr. Tanvir Ahmed",
    email: "tanvir.ahmed@caresync.com",
    department: "Pediatrics",
    specialization: "Consultant Pediatrician",
    clinic: "LittleCare Children Clinic",
    regNo: "BMDC-A-60312",
    qualifications: ["MBBS", "DCH", "FCPS (Pediatrics)"],
    experienceYears: 9,
    city: "Chattogram",
    address: "GEC Circle, Nasirabad, Chattogram",
    fee: 1000,
    conditions: ["Child Fever", "Asthma", "Allergies", "Vaccination", "Nutrition"],
    bio: "Dedicated pediatrician providing calm, family-centered care for newborns, children, and adolescents.",
    avatar: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=500&q=80",
    rating: 4.9,
  },
  {
    name: "Dr. Farhana Rahman",
    email: "farhana.rahman@caresync.com",
    department: "Dermatology",
    specialization: "Dermatologist & Venereologist",
    clinic: "DermaPlus Skin Studio",
    regNo: "BMDC-A-55821",
    qualifications: ["MBBS", "DDV", "FCPS (Dermatology)"],
    experienceYears: 10,
    city: "Dhaka",
    address: "Block E, Banani, Dhaka",
    fee: 1200,
    conditions: ["Acne", "Eczema", "Skin Rash", "Hair Loss", "Fungal Infection"],
    bio: "Combines clinical dermatology with compassionate long-term care plans for chronic skin and hair concerns.",
    avatar: "https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=500&q=80",
    rating: 4.7,
  },
  {
    name: "Dr. Kamrul Hasan",
    email: "kamrul.hasan@caresync.com",
    department: "Orthopedics",
    specialization: "Orthopedic & Spine Surgeon",
    clinic: "Apex Ortho & Trauma Care",
    regNo: "BMDC-A-43770",
    qualifications: ["MBBS", "MS (Orthopedics)", "Fellowship in Spine"],
    experienceYears: 16,
    city: "Sylhet",
    address: "Zindabazar Medical Tower, Sylhet",
    fee: 1400,
    conditions: ["Back Pain", "Knee Pain", "Arthritis", "Sports Injury", "Fracture"],
    bio: "Experienced specialist treating degenerative joint pain, sports injuries, and minimally invasive spine recovery.",
    avatar: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=500&q=80",
    rating: 4.8,
  },
  {
    name: "Dr. Sadia Islam",
    email: "sadia.islam@caresync.com",
    department: "General Medicine",
    specialization: "Internal Medicine Specialist",
    clinic: "CareSync Central Clinic",
    regNo: "BMDC-A-64210",
    qualifications: ["MBBS", "FCPS (Medicine)", "MACP"],
    experienceYears: 8,
    city: "Rajshahi",
    address: "Shaheb Bazar Road, Rajshahi",
    fee: 800,
    conditions: ["Diabetes", "Thyroid", "Viral Fever", "Fatigue", "Blood Pressure"],
    bio: "Primary care specialist focused on chronic disease prevention, diabetes management, and holistic diagnostics.",
    avatar: "https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=500&q=80",
    rating: 4.8,
  },
];

function getFutureDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

async function seed() {
  await connectDatabase();

  console.log("[SEED] Seeding departments...");
  const departmentMap = new Map<string, string>();
  for (const dept of DEPARTMENTS_DATA) {
    const doc = await Department.findOneAndUpdate(
      { slug: dept.slug },
      { $set: dept },
      { upsert: true, new: true }
    );
    departmentMap.set(doc.name, doc._id.toString());
  }

  // Admin account (password comes strictly from env or fallback prompt notice)
  const adminPassword = env.SEED_ADMIN_PASSWORD || "Admin@1234";
  const adminHash = await hashPassword(adminPassword);
  await User.findOneAndUpdate(
    { email: env.SEED_ADMIN_EMAIL.toLowerCase() },
    {
      $set: {
        name: env.SEED_ADMIN_NAME,
        role: USER_ROLES.ADMIN,
        authProvider: AUTH_PROVIDERS.LOCAL,
        isSuspended: false,
      },
      $setOnInsert: {
        passwordHash: adminHash,
        avatarUrl: "",
        phone: "+880-1700-000001",
      },
    },
    { upsert: true, new: true }
  );
  console.log(`[SEED] Ensured admin account: ${env.SEED_ADMIN_EMAIL}`);

  // Sample Patient account
  const patientHash = await hashPassword("Patient@123");
  const patient = await User.findOneAndUpdate(
    { email: "patient@caresync.com" },
    {
      $set: {
        name: "Rafiqul Islam",
        role: USER_ROLES.USER,
        authProvider: AUTH_PROVIDERS.LOCAL,
        isSuspended: false,
      },
      $setOnInsert: {
        passwordHash: patientHash,
        phone: "+880-1711-223344",
        bio: "Regular telehealth user managing family checkups.",
        medicalHistory: "Mild seasonal allergy; no known drug allergies.",
      },
    },
    { upsert: true, new: true }
  );

  // Seed Doctors & Slots
  const doctorHash = await hashPassword("Doctor@123");
  const createdDoctors = [];

  for (const item of DOCTORS_SEED) {
    const docUser = await User.findOneAndUpdate(
      { email: item.email },
      {
        $set: {
          name: item.name,
          role: USER_ROLES.OPERATOR,
          avatarUrl: item.avatar,
          authProvider: AUTH_PROVIDERS.LOCAL,
          isSuspended: false,
        },
        $setOnInsert: {
          passwordHash: doctorHash,
          bio: item.bio,
        },
      },
      { upsert: true, new: true }
    );

    const doctor = await DoctorProfile.findOneAndUpdate(
      { registrationNumber: item.regNo },
      {
        $set: {
          userId: docUser._id,
          departmentId: departmentMap.get(item.department),
          doctorName: item.name,
          departmentName: item.department,
          specialization: item.specialization,
          clinicAffiliation: item.clinic,
          qualifications: item.qualifications,
          experienceYears: item.experienceYears,
          locationCity: item.city,
          chamberAddress: item.address,
          baseConsultationFee: item.fee,
          conditionsTreated: item.conditions,
          modes: [CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE],
          avatarUrl: item.avatar,
          bio: item.bio,
          verificationStatus: VERIFICATION_STATUS.APPROVED,
          isVerified: true,
          averageRating: item.rating,
          totalReviews: 1,
        },
      },
      { upsert: true, new: true }
    );
    createdDoctors.push(doctor);

    // Seed upcoming consultation slots (avoid duplicates)
    const timeWindows = [
      { start: "09:30", end: "10:00", mode: CONSULTATION_MODES.ONLINE },
      { start: "10:30", end: "11:00", mode: CONSULTATION_MODES.IN_PERSON },
      { start: "16:00", end: "16:30", mode: CONSULTATION_MODES.ONLINE },
      { start: "17:00", end: "17:30", mode: CONSULTATION_MODES.IN_PERSON },
    ];

    for (let day = 1; day <= 3; day++) {
      const date = getFutureDate(day);
      for (const win of timeWindows) {
        await Slot.findOneAndUpdate(
          { doctorId: doctor._id, date, startTime: win.start },
          {
            $setOnInsert: {
              doctorUserId: docUser._id,
              doctorName: doctor.doctorName,
              clinicAffiliation: doctor.clinicAffiliation,
              endTime: win.end,
              consultationFee: doctor.baseConsultationFee,
              mode: win.mode,
              status: SLOT_STATUS.AVAILABLE,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // Seed sample completed appointments, paid payments & verified reviews for analytics + testimonials
  const existingReviews = await Review.countDocuments();
  if (existingReviews === 0) {
    const sampleComments = [
      "Clear diagnosis and very patient explanation of my ECG results. Booking was effortless.",
      "Online consultation started right on time and the digital prescription was immediately downloadable.",
      "Very warm approach with children and gave practical home-care advice without unnecessary tests.",
      "Noticed real improvement within two weeks of following the skincare regimen prescribed here.",
      "Helpful mobility exercises and accurate guidance for lower back pain recovery.",
      "Thorough follow-up on blood work and easy-to-follow diabetes nutrition targets.",
    ];

    for (let i = 0; i < createdDoctors.length; i++) {
      const doctor = createdDoctors[i];
      const slot = await Slot.findOne({ doctorId: doctor._id });
      if (!slot) continue;

      const appt = await Appointment.create({
        bookingReference: generateBookingReference(),
        patientId: patient._id,
        doctorId: doctor._id,
        doctorUserId: doctor.userId,
        slotId: slot._id,
        doctorName: doctor.doctorName,
        clinicAffiliation: doctor.clinicAffiliation,
        departmentName: doctor.departmentName,
        date: getFutureDate(-3 - i),
        startTime: "11:00",
        endTime: "11:30",
        mode: i % 2 === 0 ? CONSULTATION_MODES.ONLINE : CONSULTATION_MODES.IN_PERSON,
        feeAmount: doctor.baseConsultationFee,
        symptoms: "Routine specialist consultation and follow-up.",
        status: APPOINTMENT_STATUS.COMPLETED,
        paymentStatus: PAYMENT_STATUS.PAID,
        prescription: {
          diagnosis: "Initial clinical evaluation completed",
          medicines: [
            {
              medicine: "Vitamin D3 2000 IU",
              dosage: "1 capsule daily",
              duration: "30 days",
              instructions: "After lunch",
            },
          ],
          advice: "Stay hydrated, maintain sleep routine, and upload updated lab report before follow-up.",
          issuedAt: new Date(),
        },
      });

      await Payment.create({
        appointmentId: appt._id,
        patientId: patient._id,
        doctorId: doctor._id,
        bookingReference: appt.bookingReference,
        transactionId: generateTransactionId(),
        gateway: PAYMENT_GATEWAY.SSLCOMMERZ,
        validationId: `SEED-VAL-${i + 1}`,
        amount: doctor.baseConsultationFee,
        currency: "BDT",
        status: PAYMENT_STATUS.PAID,
        paidAt: new Date(),
      });

      await Review.create({
        appointmentId: appt._id,
        doctorId: doctor._id,
        patientId: patient._id,
        patientName: patient.name,
        rating: i === 3 ? 4 : 5,
        comment: sampleComments[i],
        isFeaturedTestimonial: i < 4,
      });
    }
  }

  console.log("[SEED] CareSync database seeding complete!");
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error("[SEED] Error:", err);
  await disconnectDatabase();
  process.exit(1);
});
