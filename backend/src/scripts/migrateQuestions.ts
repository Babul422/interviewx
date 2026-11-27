import mongoose from 'mongoose';
import { seedQuestionBank } from '../seeds/questionBank.seed.js';
import { Question } from '../models/Question.js';

async function main() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai_interview_platform';
  console.log(`Connecting to MongoDB at ${uri}...`);
  await mongoose.connect(uri);

  const res = await seedQuestionBank();
  console.log('Seed result:', res);

  const q = await Question.findOne({ slug: 'longest-substring-without-repeating-characters' }).select('+hiddenTestCases');
  if (!q) {
    console.error('Question not found!');
  } else {
    console.log('Question title:', q.title);
    console.log('Hidden test cases count:', q.hiddenTestCases.length);
    console.log('Hidden test cases:');
    q.hiddenTestCases.forEach((tc, idx) => {
      console.log(`  [${idx + 1}] Input: ${tc.input} | Expected: ${tc.expectedOutput}`);
    });
  }

  await mongoose.disconnect();
  console.log('Done.');
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});

