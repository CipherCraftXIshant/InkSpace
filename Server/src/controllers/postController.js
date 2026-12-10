import { randomUUID } from 'node:crypto';
import { Post, serializePost } from '../models/Post.js';
import { AppError } from '../utils/errors.js';
import { generateUniqueSlug, slugify } from '../../utils/httpHelpers.js';

const isPublished = (post) =>
  typeof post.status === 'string' && post.status.toLowerCase() === 'published';

function postDate(post) {
  return new Date(post.publishedAt || post.createdAt || post.dateTimestamp || 0).getTime();
}

function estimateReadingTime(content) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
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

  if (request.query.featured === 'true') {
    filtered = filtered.filter((post) => Boolean(post.isFeatured));
  }

  const sortBy = request.query.sortBy || 'newest';
  filtered = filtered.filter(isPublished).sort((a, b) => {
    if (sortBy === 'popular') {
      return (b.views || 0) - (a.views || 0) || (b.likes || 0) - (a.likes || 0);
    }
    if (sortBy === 'oldest') {
      return postDate(a) - postDate(b);
    }
    return postDate(b) - postDate(a);
  });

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

export async function getMyPosts(request, response) {
  const posts = await Post.find({
    'author.id': request.user.id,
  }).lean();

  const serialized = posts.map(serializePost).sort((a, b) => postDate(b) - postDate(a));
  return response.json({
    success: true,
    count: serialized.length,
    data: serialized,
  });
}

export async function getAllPostsAdmin(request, response) {
  const posts = await Post.find({}).lean();
  const serialized = posts.map(serializePost).sort((a, b) => postDate(b) - postDate(a));
  return response.json({
    success: true,
    count: serialized.length,
    data: serialized,
  });
}

export async function getPostById(request, response) {
  const post = await Post.findOne({ id: request.params.id }).lean();
  if (!post) {
    throw new AppError(404, 'Post not found.');
  }

  const isOwner = Boolean(post.author?.id && post.author.id === request.user.id);
  const isAdmin = request.user.role === 'admin';
  if (!isPublished(post) && !isOwner && !isAdmin) {
    throw new AppError(403, 'You do not have permission to view this article.');
  }

  return response.json({ success: true, data: serializePost(post) });
}

export async function toggleFeaturePost(request, response) {
  const post = await Post.findOne({ id: request.params.id });
  if (!post) {
    throw new AppError(404, 'Post not found.');
  }

  post.isFeatured = !Boolean(post.isFeatured);
  post.set('updatedAt', new Date().toISOString());
  await post.save();

  return response.json({
    success: true,
    message: post.isFeatured ? 'Post marked as featured.' : 'Post removed from featured.',
    data: serializePost(post),
  });
}

export async function getPostBySlug(request, response) {
  const slug = request.params.slug.toLowerCase();
  const post = await Post.findOne({ slug }).lean();

  if (!post) {
    return response.status(404).json({
      success: false,
      error: 'Post not found or is unpublished',
      slug: request.params.slug,
    });
  }

  if (!isPublished(post)) {
    const canViewUnpublished =
      request.user &&
      (request.user.role === 'admin' ||
        (post.author?.id && post.author.id === request.user.id));

    if (!canViewUnpublished) {
      return response.status(404).json({
        success: false,
        error: 'Post not found or is unpublished',
        slug: request.params.slug,
      });
    }
  }

  return response.json({ success: true, data: serializePost(post) });
}

export async function createPost(request, response) {
  const body = request.body;
  const title = body.title.trim();
  const allSlugs = await Post.find({}, { slug: 1, _id: 0 }).lean();
  const slug = generateUniqueSlug(title, allSlugs);
  const requestedStatus = typeof body.status === 'string' ? body.status.toLowerCase() : 'draft';
  const status =
    requestedStatus === 'published'
      ? 'Published'
      : requestedStatus === 'scheduled'
        ? 'Scheduled'
        : 'Draft';
  const content = body.content.trim();
  const now = new Date().toISOString();
  const category = body.category?.trim() || 'General';
  const author = {
    id: request.user.id,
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
    readingTime: body.readingTime || estimateReadingTime(content),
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

export async function updatePost(request, response) {
  const post = await Post.findOne({ id: request.params.id });
  if (!post) {
    throw new AppError(404, 'Post not found.');
  }

  const isOwner = Boolean(post.author?.id && post.author.id === request.user.id);
  const isAdmin = request.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'You do not have permission to modify this article.');
  }

  const body = request.body || {};

  if (typeof body.title === 'string' && body.title.trim() && body.title.trim() !== post.title) {
    const newTitle = body.title.trim();
    const otherSlugs = await Post.find({ id: { $ne: post.id } }, { slug: 1, _id: 0 }).lean();
    post.title = newTitle;
    post.slug = generateUniqueSlug(newTitle, otherSlugs);
  }

  if (typeof body.subtitle === 'string') {
    post.set('subtitle', body.subtitle.trim());
  }
  if (typeof body.excerpt === 'string') {
    post.set('excerpt', body.excerpt.trim());
  }
  if (typeof body.content === 'string' && body.content.trim()) {
    const cleanContent = body.content.trim();
    post.content = cleanContent;
    post.set('readingTime', body.readingTime || estimateReadingTime(cleanContent));
  }
  if (typeof body.category === 'string' && body.category.trim()) {
    const cleanCategory = body.category.trim();
    post.category = cleanCategory;
    post.categorySlug = slugify(cleanCategory);
  }
  if (Array.isArray(body.tags)) {
    post.tags = body.tags.map((tag) => String(tag).trim()).filter(Boolean);
  }
  if (typeof body.coverImage === 'string' && body.coverImage.trim()) {
    post.set('coverImage', body.coverImage.trim());
  }

  const now = new Date().toISOString();
  if (typeof body.status === 'string') {
    const normalized = body.status.toLowerCase();
    const nextStatus =
      normalized === 'published'
        ? 'Published'
        : normalized === 'scheduled'
          ? 'Scheduled'
          : 'Draft';

    if (nextStatus === 'Published' && post.status !== 'Published') {
      post.set('publishedAt', now);
    }
    post.status = nextStatus;
  }

  post.set('updatedAt', now);
  await post.save();

  return response.json({
    success: true,
    message: 'Post updated successfully',
    data: serializePost(post),
  });
}

export async function deletePost(request, response) {
  const post = await Post.findOne({ id: request.params.id }).lean();
  if (!post) {
    throw new AppError(404, 'Post not found.');
  }

  const isOwner = Boolean(post.author?.id && post.author.id === request.user.id);
  const isAdmin = request.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'You do not have permission to delete this article.');
  }

  await Post.deleteOne({ id: post.id });
  return response.json({
    success: true,
    message: 'Post deleted successfully',
  });
}

export async function toggleLikePost(request, response) {
  const post = await Post.findOneAndUpdate(
    { id: request.params.id },
    { $inc: { likes: 1 } },
    { returnDocument: 'after' }
  ).lean();

  if (!post) {
    throw new AppError(404, 'Post not found.');
  }

  return response.json({
    success: true,
    likes: post.likes || 0,
  });
}
