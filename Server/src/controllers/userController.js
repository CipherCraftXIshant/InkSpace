import { User, serializeUser } from '../models/User.js';
import { Post } from '../models/Post.js';
import { Comment } from '../models/Comment.js';
import { AppError } from '../utils/errors.js';
import { revokeAllUserSessions } from '../utils/session.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getAllUsers(request, response) {
  const { role, search } = request.query;
  const query = {};

  if (typeof role === 'string' && role && role !== 'all') {
    query.role = role.trim().toLowerCase();
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ fullName: regex }, { email: regex }];
  }

  const users = await User.find(query).sort({ createdAt: -1 }).lean();
  return response.json({
    success: true,
    count: users.length,
    data: users.map(serializeUser),
  });
}

export async function updateUserRole(request, response) {
  const { role, status } = request.body || {};
  const updates = {};

  if (typeof role === 'string') {
    updates.role = role.trim().toLowerCase();
  }
  if (typeof status === 'string') {
    updates.status = status;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'Provide role or status to update.');
  }

  const user = await User.findOneAndUpdate(
    { id: request.params.id },
    updates,
    { returnDocument: 'after', runValidators: true }
  );

  if (!user) {
    throw new AppError(404, 'User not found.');
  }

  if (updates.status && updates.status !== 'Active') {
    await revokeAllUserSessions(user._id);
  }

  return response.json({
    success: true,
    message: 'User updated successfully.',
    data: serializeUser(user),
  });
}

export async function deleteUser(request, response) {
  if (request.user.id === request.params.id) {
    throw new AppError(400, 'Administrators cannot delete their own active account.');
  }

  const user = await User.findOneAndDelete({ id: request.params.id });
  if (!user) {
    throw new AppError(404, 'User not found.');
  }

  await revokeAllUserSessions(user._id);

  return response.json({
    success: true,
    message: 'User deleted successfully.',
  });
}

export async function getStatsOverview(request, response) {
  const [
    totalUsers,
    totalPosts,
    publishedPosts,
    draftPosts,
    featuredPosts,
    totalComments,
    pendingReports,
    authorsCount,
    adminsCount,
  ] = await Promise.all([
    User.countDocuments(),
    Post.countDocuments(),
    Post.countDocuments({ status: /^published$/i }),
    Post.countDocuments({ status: /^draft$/i }),
    Post.countDocuments({ isFeatured: true }),
    Comment.countDocuments(),
    Comment.countDocuments({ status: { $in: ['Pending', 'Flagged'] } }),
    User.countDocuments({ role: 'author' }),
    User.countDocuments({ role: 'admin' }),
  ]);

  return response.json({
    success: true,
    data: {
      totalUsers,
      totalPosts,
      publishedPosts,
      draftPosts,
      featuredPosts,
      totalComments,
      pendingReports,
      authorsCount,
      adminsCount,
      readersCount: Math.max(0, totalUsers - authorsCount - adminsCount),
    },
  });
}
