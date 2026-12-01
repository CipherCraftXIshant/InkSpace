import { randomUUID } from 'node:crypto';
import { Post, serializePost } from '../models/Post.js';
import { AppError } from '../utils/errors.js';
import { generateUniqueSlug, slugify } from '../../utils/httpHelpers.js';

const isPublished = (post) =>
  typeof post.status === 'string' && post.status.toLowerCase() === 'published';

function postDate(post) {
  return new Date(post.publishedAt || post.createdAt || post.dateTimestamp || 0).getTime();
}

export async function getPosts(request, response) {
  const allPosts = (await Post.find({ status: /^published$/i }).lean()).map(serializePost);
  let filtered = allPosts;

  const search = request.query.search || request.query.q;
  if (typeof search === 'string' && search.trim()) {
    const query = search.trim().toLowerCase();
    filtered = filtered.filter((post) =>
      post.title?.toLowerCase().includes(query) ||
      post.excerpt?.toLowerCase().includes(query) ||
      post.tags?.some((tag) => tag.toLowerCase().includes(query))
    );
  }

  const category = request.query.category;
  if (typeof category === 'string' && category && category !== 'all') {
    const normalizedCategory = category.trim().toLowerCase();
    filtered = filtered.filter(
      (post) =>
        post.categorySlug?.toLowerCase() === normalizedCategory ||
        post.category?.toLowerCase() === normalizedCategory
    );
  }

  filtered = filtered.filter(isPublished).sort((a, b) => postDate(b) - postDate(a));

  const requestedPage = Number.parseInt(request.query.page, 10);
  const requestedLimit = Number.parseInt(request.query.limit, 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 50)
    : 6;
  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const data = filtered.slice((page - 1) * limit, page * limit);

  return response.json({
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
    },
  });
}

export async function getPostBySlug(request, response) {
  const slug = request.params.slug.toLowerCase();
  const post = await Post.findOne({ slug }).lean();
  if (!post || !isPublished(post)) {
    return response.status(404).json({
      success: false,
      error: 'Post not found or is unpublished',
      slug: request.params.slug,
    });
  }

  return response.json({ success: true, data: serializePost(post) });
}

export async function createPost(request, response) {
  const body = request.body;
  const title = body.title.trim();
  const allSlugs = await Post.find({}, { slug: 1, _id: 0 }).lean();
  const slug = generateUniqueSlug(title, allSlugs);
  const status = body.status?.toLowerCase() === 'published' ? 'Published' : 'Draft';
  const content = body.content.trim();
  const now = new Date().toISOString();
  const category = body.category?.trim() || 'General';
  const wordCount = content.split(/\s+/).length;
  const author = {
    name: request.user.fullName,
    role: request.user.role === 'admin' ? 'Administrator' : 'Author',
    avatar: request.user.profilePicture || '',
  };

  const post = new Post({
    id: `post-${randomUUID()}`,
    title,
    slug,
    subtitle: body.subtitle?.trim() || '',
    excerpt: body.excerpt?.trim() ||
      `${content.slice(0, 160)}${content.length > 160 ? '...' : ''}`,
    content,
    category,
    categorySlug: slugify(category),
    tags: Array.isArray(body.tags) ? body.tags.map((tag) => tag.trim()).filter(Boolean) : [],
    coverImage: body.coverImage?.trim() ||
      'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80',
    author,
    status,
    readingTime: body.readingTime || `${Math.max(1, Math.ceil(wordCount / 200))} min read`,
    views: 0,
    likes: 0,
    createdAt: now,
    updatedAt: now,
    publishedAt: status === 'Published' ? now : null,
  });

  try {
    await post.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'A post with this slug already exists.');
    }
    throw error;
  }

  return response.status(201).json({
    success: true,
    message: 'Post created successfully',
    data: serializePost(post),
  });
}
