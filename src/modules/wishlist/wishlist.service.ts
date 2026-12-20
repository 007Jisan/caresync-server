import { Wishlist } from "./wishlist.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { ApiError } from "../../utils/ApiError.js";

export const wishlistService = {
  async list(patientId: string) {
    const items = await Wishlist.find({ patientId })
      .sort({ createdAt: -1 })
      .populate({
        path: "doctorId",
        select: "-licenseDocumentUrl -rejectionReason",
      })
      .lean();
    return items.filter((item) => item.doctorId !== null);
  },

  async toggle(patientId: string, doctorId: string) {
    const doctor = await DoctorProfile.findById(doctorId).select("_id");
    if (!doctor) {
      throw ApiError.notFound("Specialist not found.");
    }

    const existing = await Wishlist.findOne({ patientId, doctorId });
    if (existing) {
      await Wishlist.findByIdAndDelete(existing._id);
      return { saved: false, doctorId };
    }

    await Wishlist.create({ patientId, doctorId });
    return { saved: true, doctorId };
  },
};
