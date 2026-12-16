import mongoose from 'mongoose';

const ContactReplySchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ['admin', 'customer'],
      default: 'admin',
    },
    senderName: {
      type: String,
      default: 'PERY SPORT CSKH',
      trim: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const ContactSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    guestToken: {
      type: String,
      default: '',
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'replied'],
      default: 'pending',
      index: true,
    },
    adminReply: {
      type: String,
      default: '',
      trim: true,
    },
    repliedBy: {
      type: String,
      default: '',
      trim: true,
    },
    repliedAt: {
      type: Date,
      default: null,
    },
    replies: {
      type: [ContactReplySchema],
      default: [],
    },
    isReadByAdmin: {
      type: Boolean,
      default: false,
    },
    isReadByCustomer: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Contact || mongoose.model('Contact', ContactSchema);
