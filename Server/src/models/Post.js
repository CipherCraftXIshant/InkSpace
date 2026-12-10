import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, default: 'Draft', index: true },
    category: { type: String, default: 'General' },
    categorySlug: { type: String, default: 'general', index: true },
    tags: { type: [String], default: [] },
    content: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false, index: true },
  },
  {
    strict: false,
    versionKey: false,
  }
);

postSchema.index({ 'author.id': 1 });

export const Post = mongoose.model('Post', postSchema);

export function serializePost(post) {
  const record = typeof post.toObject === 'function' ? post.toObject() : { ...post };
  delete record._id;
  delete record.__v;
  return record;
}
