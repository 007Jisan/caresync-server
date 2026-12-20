import { User } from "./user.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { ApiError } from "../../utils/ApiError.js";
import { USER_ROLES } from "../../types/enums.js";

export const userService = {
  async getProfile(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw ApiError.notFound("User not found.");
    return user;
  },

  async updateProfile(
    userId: string,
    payload: {
      name?: string;
      phone?: string;
      bio?: string;
      medicalHistory?: string;
      avatarUrl?: string;
    }
  ) {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!user) throw ApiError.notFound("User not found.");

    // Sync avatar/name updates to DoctorProfile if operator
    if (user.role === USER_ROLES.OPERATOR && (payload.avatarUrl !== undefined || payload.name !== undefined)) {
      await DoctorProfile.findOneAndUpdate(
        { userId: user._id },
        {
          $set: {
            ...(payload.avatarUrl !== undefined ? { avatarUrl: payload.avatarUrl } : {}),
            ...(payload.name !== undefined ? { doctorName: payload.name } : {}),
          },
        }
      );
    }

    return user;
  },
};
