import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/inkspace';
process.env.JWT_SECRET ||= randomBytes(32).toString('hex');
process.env.FRONTEND_URL ||= 'http://localhost:5173';
process.env.NODE_ENV = 'test';

const [
  { default: request },
  mongooseModule,
  appModule,
  databaseModule,
  migrationModule,
  userModule,
  postModule,
  sessionModule,
  errorsModule,
  jwtModule,
] =
  await Promise.all([
    import('supertest'),
    import('mongoose'),
    import('../src/app.js'),
    import('../src/config/database.js'),
    import('../src/services/legacyDataMigration.js'),
    import('../src/models/User.js'),
    import('../src/models/Post.js'),
    import('../src/models/Session.js'),
    import('../src/utils/errors.js'),
    import('jsonwebtoken'),
  ]);

const mongoose = mongooseModule.default;
const { createApp } = appModule;
const { connectDatabase, disconnectDatabase } = databaseModule;
const { migrateLegacyJsonData } = migrationModule;
const { User } = userModule;
const { Post } = postModule;
const { Session } = sessionModule;
const { AppError } = errorsModule;
const jwt = jwtModule.default;
const databaseName = `inkspace_test_${process.pid}`;

function assertTest(condition, message) {
  assert.ok(condition, message);
  console.log(`  ✓ ${message}`);
}

function extractCookieValue(setCookieHeaders, cookieName) {
  const match = (setCookieHeaders || []).find((cookie) => cookie.startsWith(`${cookieName}=`));
  if (!match) return null;
  return match.split(';')[0].slice(cookieName.length + 1);
}

async function runTests() {
  await connectDatabase(process.env.MONGODB_URI, { dbName: databaseName });
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Post.init(), Session.init()]);
  await migrateLegacyJsonData();

  const app = createApp({
    verifyGoogleToken: async (credential) => {
      const identities = {
        'valid-test-google-id-token': {
          googleId: 'google-subject-test-1',
          fullName: 'Google Test User',
          email: 'google.test@example.com',
          profilePicture: 'https://example.com/google-test-user.png',
        },
        'link-test-google-id-token': {
          googleId: 'google-subject-test-2',
          fullName: 'Linked Google User',
          email: 'linked.test@example.com',
          profilePicture: 'https://example.com/linked-google-user.png',
        },
      };
      const identity = identities[credential];
      if (!identity) throw new AppError(401, 'Google ID token is invalid or expired.');
      return identity;
    },
    exchangeGoogleCode: async (code) => {
      if (code === 'valid-oauth-code') {
        return {
          googleId: 'google-oauth-code-sub-1',
          fullName: 'OAuth Redirect User',
          email: 'oauth.redirect@example.com',
          profilePicture: 'https://example.com/oauth-redirect.png',
        };
      }
      throw new AppError(401, 'Google authorization code is invalid or expired.');
    },
  });
  try {
    console.log('🧪 Testing InkSpace Express API with an isolated MongoDB database...\n');

    const health = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assertTest(health.status === 200 && health.body.status === 'ok', 'Health check reports a connected API');
    assertTest(
      health.headers['access-control-allow-origin'] === 'http://localhost:5173',
      'CORS allows the configured frontend origin'
    );
    assertTest(!health.headers['x-powered-by'], 'Express server-identifying header is disabled');
    assertTest(
      (await request(app).get('/api/health').set('Origin', 'https://untrusted.example'))
        .headers['access-control-allow-origin'] === undefined,
      'CORS does not grant an untrusted origin access'
    );
    assertTest(
      (await request(app)
        .post('/api/auth/logout')
        .set('Origin', 'https://untrusted.example')
        .send({})).status === 403,
      'State-changing requests reject untrusted browser origins'
    );

    const providers = await request(app).get('/api/auth/providers');
    assertTest(
      providers.status === 200 && providers.body.providers.googleOAuthRedirect === true,
      'Auth providers endpoint reports available OAuth modes'
    );

    const legacyUser = await User.findOne({ email: 'test1@example.com' }).select('+salt +passwordHash');
    assertTest(Boolean(legacyUser?.salt && legacyUser.passwordHash), 'Legacy user password hashes are imported');
    assertTest((await Post.countDocuments()) === 12, 'Existing JSON posts are imported into MongoDB');
    await migrateLegacyJsonData();
    assertTest((await Post.countDocuments()) === 12, 'Legacy JSON import is idempotent');

    const list = await request(app).get('/api/posts?search=future');
    assertTest(list.status === 200 && list.body.data.length > 0, 'Published post search remains available');
    assertTest(
      list.body.pagination.limit === 6 && list.body.pagination.page === 1,
      'Post listing retains its default pagination contract'
    );
    const firstPost = list.body.data[0];
    const post = await request(app).get(`/api/posts/${firstPost.slug}`);
    assertTest(post.status === 200 && post.body.data.id === firstPost.id, 'Published post detail remains available');
    const missingPost = await request(app).get('/api/posts/missing-post-for-test');
    assertTest(missingPost.status === 404 && missingPost.body.slug === 'missing-post-for-test', 'Unknown post returns the existing 404 shape');

    const invalidRegistration = await request(app).post('/api/auth/register').send({});
    assertTest(
      invalidRegistration.status === 400 && invalidRegistration.body.details.email,
      'Registration input is validated'
    );
    const malformedJson = await request(app)
      .post('/api/posts')
      .set('Content-Type', 'application/json')
      .send('{ invalid json');
    assertTest(
      malformedJson.status === 400 && malformedJson.body.error.includes('Malformed JSON'),
      'Malformed JSON is returned as a client error'
    );
    const deniedCreate = await request(app).post('/api/posts').send({
      title: 'Unauthorized post',
      content: 'This request must be authenticated.',
    });
    assertTest(deniedCreate.status === 401, 'Post creation rejects unauthenticated requests');
    const invalidSession = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'inkspace_session=invalid-token');
    assertTest(invalidSession.status === 401, 'Invalid session tokens are rejected');
    const expiredToken = jwt.sign(
      { sub: 'expired-test-user' },
      process.env.JWT_SECRET,
      { issuer: 'inkspace', expiresIn: -1 }
    );
    const expiredSession = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `inkspace_session=${expiredToken}`);
    assertTest(expiredSession.status === 401, 'Expired session tokens are rejected');

    const registration = await request(app).post('/api/auth/register').send({
      fullName: 'InkSpace Test Author',
      email: 'author.test@example.com',
      password: 'TestPassword2026!',
    });
    assertTest(registration.status === 201, 'New password account is created in MongoDB');
    assertTest(!registration.body.user.passwordHash && !registration.body.user.salt, 'Password material is never returned');
    assertTest(
      registration.headers['set-cookie']?.some((cookie) => /HttpOnly/i.test(cookie)),
      'Authentication is issued in an HttpOnly cookie'
    );
    const duplicateRegistration = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate User',
      email: 'AUTHOR.TEST@example.com',
      password: 'AnotherPassword2026!',
    });
    assertTest(duplicateRegistration.status === 409, 'Duplicate email registration is rejected');

    const loginAgent = request.agent(app);
    const invalidPassword = await request(app).post('/api/auth/login').send({
      email: 'author.test@example.com',
      password: 'IncorrectPassword2026!',
    });
    assertTest(invalidPassword.status === 401, 'Invalid password login is rejected');
    const login = await loginAgent.post('/api/auth/login').send({
      email: 'AUTHOR.TEST@example.com',
      password: 'TestPassword2026!',
      rememberMe: true,
    });
    assertTest(login.status === 200 && login.body.user.id === registration.body.user.id, 'Existing password account can log in');
    const sessionCookieToken = extractCookieValue(login.headers['set-cookie'], 'inkspace_session');
    assertTest(Boolean(sessionCookieToken), 'Login returns an inkspace_session cookie');
    const sessionCountBeforeLogout = await Session.countDocuments();
    assertTest(sessionCountBeforeLogout >= 2, 'Server-side sessions are stored in MongoDB');

    const session = await loginAgent.get('/api/auth/me');
    assertTest(session.status === 200 && session.body.user.email === 'author.test@example.com', 'Authenticated session lookup returns the current user');
    const profileUpdate = await loginAgent.patch('/api/auth/profile').send({
      fullName: 'Updated Test Author',
      profilePicture: 'https://example.com/updated-author.png',
      headline: 'Essayist',
      bio: 'A short author biography.',
      email: 'unverified@example.com',
      role: 'admin',
    });
    assertTest(
      profileUpdate.status === 200 && profileUpdate.body.user.name === 'Updated Test Author',
      'Authenticated profile fields can be updated'
    );
    assertTest(
      profileUpdate.body.user.role === 'author' &&
        profileUpdate.body.user.email === 'author.test@example.com',
      'Profile updates cannot change account email or access role'
    );
    const emptyProfileUpdate = await loginAgent.patch('/api/auth/profile').send({});
    assertTest(emptyProfileUpdate.status === 400, 'Empty profile updates are rejected');

    const createdPost = await loginAgent.post('/api/posts').send({
      title: 'Authenticated API article',
      content: 'This article is persisted to MongoDB.',
      status: 'Published',
      author: { name: 'Untrusted Client', role: 'admin' },
    });
    assertTest(createdPost.status === 201, 'Authenticated author can create a MongoDB post');
    assertTest(createdPost.body.data.author.name === 'Updated Test Author', 'Post author is taken from the verified session');

    const fetchedById = await loginAgent.get(`/api/posts/id/${createdPost.body.data.id}`);
    assertTest(fetchedById.status === 200 && fetchedById.body.data.id === createdPost.body.data.id, 'Author can fetch their own post by ID');

    const myPosts = await loginAgent.get('/api/posts/my/posts');
    assertTest(myPosts.status === 200 && myPosts.body.data.length >= 1, 'Author can fetch their own posts');

    const updatedPost = await loginAgent.put(`/api/posts/${createdPost.body.data.id}`).send({
      excerpt: 'Updated editorial excerpt for MongoDB post.',
    });
    assertTest(
      updatedPost.status === 200 && updatedPost.body.data.excerpt.includes('Updated editorial excerpt'),
      'Author can update their own post'
    );

    const likedPost = await request(app).post(`/api/posts/${createdPost.body.data.id}/like`).send({});
    assertTest(likedPost.status === 200 && likedPost.body.likes === 1, 'Post like counter increments in MongoDB');

    const commentRes = await loginAgent.post('/api/comments').send({
      postSlug: createdPost.body.data.slug,
      content: 'Great insights on MongoDB persistence!',
    });
    assertTest(commentRes.status === 201 && commentRes.body.data.author.name === 'Updated Test Author', 'Authenticated user can create a comment');

    const commentsList = await request(app).get(`/api/comments/post/${createdPost.body.data.slug}`);
    assertTest(commentsList.status === 200 && commentsList.body.count === 1, 'Approved comments load for post slug');

    const nonAdminUsersAttempt = await loginAgent.get('/api/users');
    assertTest(nonAdminUsersAttempt.status === 403, 'Non-admin author is blocked from admin user list');

    const authorDbUser = await User.findOne({ email: 'author.test@example.com' });
    const adminBearerToken = jwt.sign(
      { sub: authorDbUser._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: '1h', issuer: 'inkspace' }
    );
    await User.updateOne({ _id: authorDbUser._id }, { role: 'admin' });
    const adminOverview = await request(app)
      .get('/api/users/stats/overview')
      .set('Authorization', `Bearer ${adminBearerToken}`);
    assertTest(
      adminOverview.status === 200 &&
        adminOverview.body.data.totalPosts >= 1 &&
        typeof adminOverview.body.data.pendingReports === 'number',
      'Bearer JWT admin can read overview stats'
    );
    const featuredToggle = await request(app)
      .patch(`/api/posts/${createdPost.body.data.id}/feature`)
      .set('Authorization', `Bearer ${adminBearerToken}`)
      .send({});
    assertTest(featuredToggle.status === 200 && featuredToggle.body.data.isFeatured === true, 'Admin can toggle featured status on a post');
    await User.updateOne({ _id: authorDbUser._id }, { role: 'author' });

    const deletedPost = await loginAgent.delete(`/api/posts/${createdPost.body.data.id}`);
    assertTest(deletedPost.status === 200, 'Author can delete their own post');

    const googleAgent = request.agent(app);
    const googleLogin = await googleAgent.post('/api/auth/google').send({
      credential: 'valid-test-google-id-token',
    });
    assertTest(googleLogin.status === 200 && googleLogin.body.user.name === 'Google Test User', 'Verified Google identity creates a user');
    const googleLoginAgain = await googleAgent.post('/api/auth/google').send({
      credential: 'valid-test-google-id-token',
    });
    assertTest(googleLoginAgain.body.user.id === googleLogin.body.user.id, 'Repeat Google sign-in reuses the same user');
    assertTest(
      await User.countDocuments({ email: 'google.test@example.com' }) === 1,
      'Repeated Google sign-in does not create duplicates'
    );
    const invalidGoogle = await request(app).post('/api/auth/google').send({ credential: 'bad-token' });
    assertTest(invalidGoogle.status === 401, 'Invalid Google ID tokens are rejected');

    // Test OAuth 2.0 Authorization Code callback flow with state verification
    const oauthState = 'test-oauth-state-123';
    const oauthAgent = request.agent(app);
    const oauthCallback = await oauthAgent
      .get(`/api/auth/google/callback?code=valid-oauth-code&state=${oauthState}`)
      .set(
        'Cookie',
        `inkspace_oauth_state=${encodeURIComponent(JSON.stringify({ state: oauthState, redirectPath: '/dashboard' }))}`
      );
    assertTest(
      oauthCallback.status === 302 && oauthCallback.headers.location === 'http://localhost:5173/dashboard',
      'Google OAuth 2.0 callback issues session cookie and redirects to frontend'
    );
    const oauthMe = await oauthAgent.get('/api/auth/me');
    assertTest(
      oauthMe.status === 200 && oauthMe.body.user.email === 'oauth.redirect@example.com',
      'OAuth 2.0 callback session authenticates subsequent API requests'
    );

    // Ensure author isolation when a user changes their display name
    await oauthAgent.patch('/api/auth/profile').send({ fullName: 'Alex Morgan' });
    const isolatedMyPosts = await oauthAgent.get('/api/posts/my/posts');
    assertTest(
      isolatedMyPosts.status === 200 && isolatedMyPosts.body.data.length === 0,
      'Changing display name does not expose another author’s posts'
    );

    const linkedRegistration = await request(app).post('/api/auth/register').send({
      fullName: 'Linked Account',
      email: 'linked.test@example.com',
      password: 'LinkedPassword2026!',
    });
    const linkedGoogle = await request(app).post('/api/auth/google').send({
      credential: 'link-test-google-id-token',
    });
    assertTest(
      linkedGoogle.status === 200 && linkedGoogle.body.user.id === linkedRegistration.body.user.id,
      'Google sign-in links to an existing account with the same verified email'
    );
    const linkedUser = await User.findOne({ email: 'linked.test@example.com' }).select('+salt +passwordHash');
    assertTest(
      linkedUser.authProvider === 'password+google' &&
        Boolean(linkedUser.salt && linkedUser.passwordHash),
      'Linked account retains password authentication and records both providers'
    );

    const logout = await loginAgent.post('/api/auth/logout').send({});
    assertTest(logout.status === 200, 'Logout clears the session cookie');
    assertTest((await loginAgent.get('/api/auth/me')).status === 401, 'Logged-out session cannot access protected routes');
    const replayLoggedOutCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `inkspace_session=${sessionCookieToken}`);
    assertTest(
      replayLoggedOutCookie.status === 401,
      'Replaying a logged-out session cookie is rejected because the server-side session was deleted'
    );

    const logoutAll = await googleAgent.post('/api/auth/logout-all').send({});
    assertTest(logoutAll.status === 200, 'Logout-all revokes all active sessions for the user');
    assertTest((await googleAgent.get('/api/auth/me')).status === 401, 'Revoked sessions cannot access protected routes');

    const unknownRoute = await request(app).get('/api/unknown-route');
    assertTest(
      unknownRoute.status === 404 &&
        unknownRoute.body.method === 'GET' &&
        unknownRoute.body.path === '/api/unknown-route',
      'Unknown API route retains its 404 response shape'
    );
    console.log('\n✅ Express API and MongoDB integration checks passed.');
  } finally {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  }
}

runTests().catch(async (error) => {
  console.error('\n❌ Backend integration tests failed:', error);
  await disconnectDatabase();
  process.exitCode = 1;
});
