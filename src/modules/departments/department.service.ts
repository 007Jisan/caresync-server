import { Department } from "./department.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { ApiError } from "../../utils/ApiError.js";
import { VERIFICATION_STATUS } from "../../types/enums.js";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const departmentService = {
  async list(includeInactive = false) {
    const filter = includeInactive ? {} : { isActive: true };
    const [departments, doctorCounts] = await Promise.all([
      Department.find(filter).sort({ name: 1 }).lean(),
      DoctorProfile.aggregate<{ _id: string; count: number }>([
        { $match: { verificationStatus: VERIFICATION_STATUS.APPROVED } },
        { $group: { _id: "$departmentName", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(doctorCounts.map((item) => [item._id.toLowerCase(), item.count]));

    return departments.map((dept) => ({
      ...dept,
      doctorCount: countMap.get(dept.name.toLowerCase()) || 0,
    }));
  },

  async create(payload: {
    name: string;
    slug?: string;
    description?: string;
    icon?: string;
    clinicPartners?: string[];
    isActive?: boolean;
  }) {
    const slug = payload.slug || toSlug(payload.name);
    const exists = await Department.findOne({ $or: [{ name: payload.name }, { slug }] });
    if (exists) {
      throw ApiError.conflict("A department with this name or slug already exists.");
    }
    return Department.create({
      ...payload,
      slug,
    });
  },

  async update(
    id: string,
    payload: {
      name?: string;
      slug?: string;
      description?: string;
      icon?: string;
      clinicPartners?: string[];
      isActive?: boolean;
    }
  ) {
    const nextPayload = { ...payload };
    if (payload.name && !payload.slug) {
      nextPayload.slug = toSlug(payload.name);
    }
    const updated = await Department.findByIdAndUpdate(id, { $set: nextPayload }, { new: true });
    if (!updated) throw ApiError.notFound("Department not found.");
    return updated;
  },

  async remove(id: string) {
    const deleted = await Department.findByIdAndDelete(id);
    if (!deleted) throw ApiError.notFound("Department not found.");
    return deleted;
  },
};
