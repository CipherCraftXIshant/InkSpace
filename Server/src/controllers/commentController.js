import { randomUUID } from 'node:crypto';
import { Comment, serializeComment } from '../models/Comment.js';
import { Post } from '../models/Post.js';
import { AppError } from '../utils/errors.js';

export async function getCommentsByPostSlug(request, response) {
  const slug = decodeURIComponent(request.params.slug).trim().toLowerCase();
  const comments = await Comment.find({ postSlug: slug, status: 'Approved' })
    .sort({ createdAt: -1 })
    .lean();

  return response.json({
    success: true,
    count: comments.length,
    data: comments.map(serializeComment),
  });
}

export async function createComment(request, response) {
  const postSlug = request.body.postSlug.trim().toLowerCase();
  const content = request.body.content.trim();

  const post = await Post.findOne({ slug: postSlug }).lean();
  if (!post || post.status?.toLowerCase() !== 'published') {
    throw new AppError(404, 'Article not found.');
  }

  const author = request.user
    ? {
        id: request.user.id,
        name: request.user.fullName,
        email: request.user.email,
        avatar: request.user.profilePicture || '',
      }
    : {
        id: '',
        name: request.body.name?.trim() || 'Curious Reader',
        email: request.body.email?.trim().toLowerCase() || '',
        avatar: '',
      };

  const comment = new Comment({
    id: `comm-${randomUUID()}`,
    postId: post.id,
    postSlug: post.slug,
    articleTitle: post.title,
    author,
    content,
    status: 'Approved',
  });

  await comment.save();

  return response.status(201).json({
    success: true,
    message: 'Comment posted successfully.',
    data: serializeComment(comment),
  });
}

export async function getAllComments(request, response) {
  const query = {};
  if (request.query.status && request.query.status !== 'all') {
    query.status = request.query.status;
  }

  const comments = await Comment.find(query).sort({ createdAt: -1 }).lean();
  return response.json({
    success: true,
    count: comments.length,
    data: comments.map(serializeComment),
  });
}

export async function deleteComment(request, response) {
  const comment = await Comment.findOne({ id: request.params.id });
  if (!comment) {
    throw new AppError(404, 'Comment not found.');
  }

  const isOwner = Boolean(comment.author?.id && comment.author.id === request.user.id);
  const isAdmin = request.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'You do not have permission to delete this comment.');
  }

  await Comment.deleteOne({ id: comment.id });
  return response.json({
    success: true,
    message: 'Comment deleted successfully.',
  });
}

export async function moderateComment(request, response) {
  const { status, flagReason = '' } = request.body;
  const comment = await Comment.findOneAndUpdate(
    { id: request.params.id },
    { status, flagReason: flagReason.trim() },
    { returnDocument: 'after' }
  );

  if (!comment) {
    throw new AppError(404, 'Comment not found.');
  }

  return response.json({
    success: true,
    message: `Comment status updated to ${status}.`,
    data: serializeComment(comment),
  });
}
