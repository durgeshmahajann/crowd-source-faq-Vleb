import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../modules/auth/user.model.js';
import CommunityPost from '../modules/community/community-post.model.js';
import FAQ from '../modules/faq/faq.model.js';
import Batch from '../modules/program/batch.model.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/yaksha-faq';

const targetUsers = [
  { name: 'Rohith', email: 'rohith@yaksha.com', password: 'password123', role: 'user', points: 150, reputation: 150 },
  { name: 'Durgesh', email: 'durgesh@yaksha.com', password: 'password123', role: 'user', points: 230, reputation: 230 },
  { name: 'Sharanu', email: 'sharanu@yaksha.com', password: 'password123', role: 'user', points: 180, reputation: 180 },
];

async function seedThreeUsers() {
  try {
    console.log('Connecting to MongoDB at:', MONGODB_URI);
    await mongoose.connect(MONGODB_URI);

    const userDocs: Record<string, any> = {};

    console.log('\n[1/3] Creating Student Users (Rohith, Durgesh, Sharanu)...');
    for (const u of targetUsers) {
      let existing = await User.findOne({ email: u.email });
      if (!existing) {
        existing = await User.create({
          name: u.name,
          email: u.email,
          role: u.role,
          points: u.points,
          reputation: u.reputation,
          password: u.password, // bcrypt pre-save hook handles hashing
        });
        console.log(`  ✓ Created user: ${u.name} (${u.email})`);
      } else {
        existing.name = u.name;
        existing.role = u.role as any;
        existing.points = u.points;
        existing.reputation = u.reputation;
        existing.password = u.password;
        await existing.save();
        console.log(`  ✓ Updated user: ${u.name} (${u.email})`);
      }
      userDocs[u.name.toLowerCase()] = existing;
    }

    const defaultBatch = await Batch.findOne({ isDefault: true }) || await Batch.findOne({});

    console.log('\n[2/3] Adding Community Posts & Answers for Students...');
    const postsData = [
      {
        author: userDocs['rohith']._id,
        title: 'How do I connect to the local Redis server for cache testing?',
        body: 'I am working on reducing the latency of vector search queries. Is there a local Redis docker setup recommended for testing?',
        status: 'answered',
        tags: ['redis', 'caching', 'dev-setup'],
        batchId: defaultBatch?._id,
        comments: [
          {
            author: userDocs['durgesh']._id,
            body: 'You can spin up Redis locally with `docker run -d -p 6379:6379 redis:alpine` or set Upstash credentials in `apps/backend/.env.local`!',
            verified: true,
            isExpertAnswer: true,
            upvotes: [userDocs['rohith']._id, userDocs['sharanu']._id],
          },
        ],
      },
      {
        author: userDocs['durgesh']._id,
        title: 'Best practices for handling large file uploads in FAQ attachments?',
        body: 'When uploading multiple VTT transcript files, should we process them asynchronously via a BullMQ worker queue or inline in Express?',
        status: 'answered',
        tags: ['uploads', 'express', 'async'],
        batchId: defaultBatch?._id,
        comments: [
          {
            author: userDocs['sharanu']._id,
            body: 'Using a BullMQ queue with Redis is the best approach for long-running VTT parsing. That keeps the API server responsive!',
            verified: true,
            isExpertAnswer: true,
            upvotes: [userDocs['durgesh']._id, userDocs['rohith']._id],
          },
        ],
      },
      {
        author: userDocs['sharanu']._id,
        title: 'How to trigger automatic FAQ sync from Zoom recordings?',
        body: 'What is the required webhook URL configuration in the Zoom developer portal to receive meeting completion notifications automatically?',
        status: 'unanswered',
        tags: ['zoom', 'webhook', 'automation'],
        batchId: defaultBatch?._id,
        comments: [],
      },
      {
        author: userDocs['durgesh']._id,
        title: 'Understanding Reciprocal Rank Fusion (RRF) in hybrid search',
        body: 'Could someone explain how vector similarity scores and text match ranks are weighted together during search queries?',
        status: 'answered',
        tags: ['search', 'vector', 'algorithm'],
        batchId: defaultBatch?._id,
        comments: [
          {
            author: userDocs['rohith']._id,
            body: 'RRF combines keyword search rankings (BM25/$text) with dense vector distance rankings (Atlas Vector Search) using standard 1/(k + rank) scoring!',
            verified: true,
            upvotes: [userDocs['durgesh']._id],
          },
        ],
      },
      {
        author: userDocs['rohith']._id,
        title: 'How do Spurti Points (SP) get earned for Golden Tickets?',
        body: 'I want to escalate an unanswered question to the priority queue. How are SP points granted to active contributors?',
        status: 'answered',
        tags: ['sp-points', 'golden-ticket', 'rewards'],
        batchId: defaultBatch?._id,
        comments: [
          {
            author: userDocs['sharanu']._id,
            body: 'You earn Spurti Points by contributing high-quality answers that get marked as accepted or helpful by peers!',
            verified: true,
            upvotes: [userDocs['rohith']._id, userDocs['durgesh']._id],
          },
        ],
      },
    ];

    for (const p of postsData) {
      const existing = await CommunityPost.findOne({ title: p.title });
      if (!existing) {
        await CommunityPost.create(p);
        console.log(`  + Post added: "${p.title}"`);
      } else {
        existing.comments = p.comments as any;
        existing.status = p.status as any;
        await existing.save();
        console.log(`  . Post updated: "${p.title}"`);
      }
    }

    console.log('\n[3/3] Verifying Database Count...');
    const userCount = await User.countDocuments({ email: { $in: ['rohith@yaksha.com', 'durgesh@yaksha.com', 'sharanu@yaksha.com'] } });
    const postCount = await CommunityPost.countDocuments();
    console.log(`  ✓ Target Student Users in MongoDB: ${userCount}/3`);
    console.log(`  ✓ Total Community Posts in MongoDB: ${postCount}`);

    console.log('\n✅ Successfully created 3 student users and saved data in MongoDB!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error seeding users:', err);
    process.exit(1);
  }
}

seedThreeUsers();
