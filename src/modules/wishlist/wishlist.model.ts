import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IWishlist extends Document {
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  createdAt: Date;
}

const wishlistSchema = new Schema<IWishlist>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
    },
  },
  { timestamps: true }
);

wishlistSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

export const Wishlist = mongoose.model<IWishlist>("Wishlist", wishlistSchema);
