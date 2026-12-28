import { OAuth2Client } from "google-auth-library";
import axios from "axios";
import crypto from "crypto";
import { User, type IUser } from "../users/user.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { Department } from "../departments/department.model.js";
import { AUTH_PROVIDERS, USER_ROLES, VERIFICATION_STATUS } from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import { comparePassword, hashPassword } from "../../utils/password.js";
import { signAccessToken } from "../../utils/jwt.js";
import { env } from "../../config/env.js";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID || undefined);

function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    authProvider: user.authProvider,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    bio: user.bio,
    medicalHistory: user.medicalHistory,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
  };
}

async function buildSessionPayload(user: IUser) {
  let doctorProfile: {
    _id: { toString(): string };
    doctorName: string;
    clinicAffiliation: string;
    verificationStatus: string;
    isVerified: boolean;
  } | null = null;

  if (user.role === USER_ROLES.OPERATOR) {
    doctorProfile = await DoctorProfile.findOne({ userId: user._id }).select(
      "_id doctorName clinicAffiliation verificationStatus isVerified"
    );
  }

  const token = signAccessToken({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    doctorProfileId: doctorProfile?._id.toString(),
    doctorName: doctorProfile?.doctorName,
    clinicAffiliation: doctorProfile?.clinicAffiliation,
  });

  return {
    token,
    user: {
      ...sanitizeUser(user),
      ...(doctorProfile
        ? {
            doctorProfileId: doctorProfile._id.toString(),
            verificationStatus: doctorProfile.verificationStatus,
            isVerified: doctorProfile.isVerified,
          }
        : {}),
    },
  };
}

async function createDefaultDoctorProfile(
  user: IUser,
  extra?: {
    specialization?: string;
    departmentName?: string;
    clinicAffiliation?: string;
    registrationNumber?: string;
    locationCity?: string;
    baseConsultationFee?: number;
  }
) {
  const deptName = extra?.departmentName || "General Medicine";
  const department = await Department.findOne({
    name: { $regex: `^${deptName}$`, $options: "i" },
  });

  const regNo =
    extra?.registrationNumber?.trim() ||
    `BMDC-PEND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  return DoctorProfile.create({
    userId: user._id,
    departmentId: department?._id,
    doctorName: user.name,
    departmentName: department?.name || deptName,
    specialization: extra?.specialization || `${deptName} Specialist`,
    clinicAffiliation: extra?.clinicAffiliation || "CareSync Partner Clinic",
    registrationNumber: regNo,
    locationCity: extra?.locationCity || "Dhaka",
    baseConsultationFee: extra?.baseConsultationFee ?? 1000,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    verificationStatus: VERIFICATION_STATUS.PENDING,
    isVerified: false,
  });
}

export const authService = {
  async register(input: {
    name: string;
    email: string;
    password: string;
    role: "user" | "operator";
    avatarUrl?: string;
    phone?: string;
    specialization?: string;
    departmentName?: string;
    clinicAffiliation?: string;
    registrationNumber?: string;
    locationCity?: string;
    baseConsultationFee?: number;
  }) {
    const existing = await User.findOne({ email: input.email });
    if (existing) {
      throw ApiError.conflict("An account with this email already exists.");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      authProvider: AUTH_PROVIDERS.LOCAL,
      role: input.role,
      avatarUrl: input.avatarUrl || "",
      phone: input.phone || "",
    });

    if (user.role === USER_ROLES.OPERATOR) {
      await createDefaultDoctorProfile(user, input);
    }

    return buildSessionPayload(user);
  },

  async login(input: { email: string; password: string }) {
    const user = await User.findOne({ email: input.email }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      throw ApiError.unauthorized("Invalid email or password.");
    }
    if (user.isSuspended) {
      throw ApiError.forbidden("Your account has been suspended. Please contact support.");
    }

    const matches = await comparePassword(input.password, user.passwordHash);
    if (!matches) {
      throw ApiError.unauthorized("Invalid email or password.");
    }

    return buildSessionPayload(user);
  },

  async googleLogin(input: {
    credential?: string;
    accessToken?: string;
    role?: "user" | "operator";
  }) {
    if (!env.GOOGLE_CLIENT_ID) {
      throw ApiError.internal("GOOGLE_CLIENT_ID is not configured on the server.");
    }

    let email = "";
    let name = "";
    let googleId = "";
    let avatarUrl = "";

    if (input.credential) {
      const ticket = await googleClient.verifyIdToken({
        idToken: input.credential,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        throw ApiError.unauthorized("Invalid Google authentication token.");
      }
      email = payload.email.toLowerCase();
      name = payload.name || email.split("@")[0];
      googleId = payload.sub;
      avatarUrl = payload.picture || "";
    } else if (input.accessToken) {
      // Verify access token directly against Google userinfo endpoint
      const userInfoRes = await axios.get("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${input.accessToken}` },
        timeout: 10000,
      });
      const info = userInfoRes.data as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      if (!info?.email || !info.sub || info.email_verified === false) {
        throw ApiError.unauthorized("Invalid or unverified Google account.");
      }
      email = info.email.toLowerCase();
      name = info.name || email.split("@")[0];
      googleId = info.sub;
      avatarUrl = info.picture || "";
    } else {
      throw ApiError.badRequest("Google credential or access token is required.");
    }

    let user = await User.findOne({ email });

    if (!user) {
      const assignedRole = input.role || USER_ROLES.USER;
      user = await User.create({
        name,
        email,
        authProvider: AUTH_PROVIDERS.GOOGLE,
        googleId,
        role: assignedRole,
        avatarUrl,
      });

      if (assignedRole === USER_ROLES.OPERATOR) {
        await createDefaultDoctorProfile(user);
      }
    } else if (user.isSuspended) {
      throw ApiError.forbidden("Your account has been suspended. Please contact support.");
    }

    return buildSessionPayload(user);
  },

  async getCurrentUser(userId: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound("User not found.");
    }
    let doctorProfile = null;
    if (user.role === USER_ROLES.OPERATOR) {
      doctorProfile = await DoctorProfile.findOne({ userId: user._id }).select(
        "_id doctorName clinicAffiliation departmentName specialization verificationStatus isVerified rejectionReason"
      );
    }
    return {
      ...sanitizeUser(user),
      ...(doctorProfile
        ? {
            doctorProfileId: doctorProfile._id.toString(),
            verificationStatus: doctorProfile.verificationStatus,
            isVerified: doctorProfile.isVerified,
            doctorProfile,
          }
        : {}),
    };
  },
};
