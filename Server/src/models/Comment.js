import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    postId: { type: String, required: true, index: true },
    postSlug: { type: String, required: true, lowercase: true, trim: true, index: true },
    articleTitle: { type: String, default: '', trim: true },
    author: {
      id: { type: String, default: '' },
      name: { type: String, required: true, trim: true, maxlength: 100 },
      email: { type: String, default: '', lowercase: true, trim: true, maxlength: 254 },
      avatar: { type: String, default: '' },
    },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['Approved', 'Pending', 'Flagged'],
      default: 'Approved',
      index: true,
    },
    flagReason: { type: String, default: '', maxlength: 300 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Comment = mongoose.model('Comment', commentSchema);

export function serializeComment(comment) {
  const record = typeof comment.toObject === 'function' ? comment.toObject() : { ...comment };
  delete record._id;
  delete record.__v;
  return record;
}
