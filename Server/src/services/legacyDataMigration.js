import { readJSON, POSTS_FILE, USERS_FILE } from '../../utils/fileHandler.js';
import { Post } from '../models/Post.js';
import { User } from '../models/User.js';

export async function migrateLegacyJsonData() {
  const [legacyPosts, legacyUsers] = await Promise.all([
    readJSON(POSTS_FILE, []),
    readJSON(USERS_FILE, []),
  ]);

  let importedPosts = 0;
  for (const post of legacyPosts) {
    if (!post.id || !post.slug) continue;
    const normalizedSlug = post.slug.toLowerCase();
    const result = await Post.updateOne(
      { $or: [{ id: String(post.id) }, { slug: normalizedSlug }] },
      { $setOnInsert: { ...post, id: String(post.id), slug: normalizedSlug } },
      { upsert: true }
    );
    if (result.upsertedCount) importedPosts += 1;
  }

  let importedUsers = 0;
  for (const user of legacyUsers) {
    const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!email || typeof user.name !== 'string') continue;

    const createdAt = user.joinedDate && !Number.isNaN(Date.parse(user.joinedDate))
      ? new Date(user.joinedDate)
      : new Date();
    const result = await User.updateOne(
      { email },
      {
        $setOnInsert: {
          id: user.id || `user-${email}`,
          fullName: user.name.trim(),
          email,
          profilePicture: user.avatar || '',
          authProvider: 'password',
          salt: user.salt,
          passwordHash: user.passwordHash,
          role: ['reader', 'author', 'admin'].includes(user.role) ? user.role : 'author',
          status: user.status || 'Active',
          createdAt,
          lastLoginDate: null,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount) importedUsers += 1;
  }

  console.log(`Legacy JSON import complete (${importedPosts} posts, ${importedUsers} users added).`);
}
