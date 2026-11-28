import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, default: 'Draft' },
    category: { type: String, default: 'General' },
    categorySlug: { type: String, default: 'general' },
    tags: { type: [String], default: [] },
    content: { type: String, default: '' },
  },
  {
    strict: false,
    versionKey: false,
  }
);

export const Post = mongoose.model('Post', postSchema);

export function serializePost(post) {
  const record = typeof post.toObject === 'function' ? post.toObject() : { ...post };
  delete record._id;
  delete record.__v;
  return record;
}
