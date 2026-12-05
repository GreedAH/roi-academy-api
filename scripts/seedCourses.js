require('dotenv').config();
const mongoose = require('mongoose');
const Course = require('../models/Course');

// Source: roiacademy.net (checked 2026-12-05). Descriptions are short summaries.
const sixMonths = [
  ['Programim', 'Programim web dhe aplikacione: HTML, CSS, JavaScript, React, Node.js, MongoDB dhe Git.'],
  ['Digital Marketing', 'Për të filluar ose avancuar karrierën në marketing digjital.'],
  ['Cyber Security', 'Module të avancuara për fushat kryesore të sigurisë kibernetike.'],
  ['Design & Video', 'Dizajn grafik, editim video dhe animacion.'],
];

// Listed as 1-2 month programs; stored as 2
const shortCourses = [
  'Social Media', 'Full Stack', 'Dizajn Grafik', 'Python',
  'Java', 'Video Editing', 'UI/UX', 'Burime Njerëzore',
];

const courses = [
  ...sixMonths.map(([title, description]) => ({ title, description, durationMonths: 6 })),
  ...shortCourses.map((title) => ({
    title,
    description: `Trajnim 1-2 mujor për ${title}, me punë praktike dhe certifikatë.`,
    durationMonths: 2,
  })),
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    for (const course of courses) {
      // Only inserts missing titles, so running it twice is safe
      await Course.updateOne(
        { title: course.title },
        { $setOnInsert: { ...course, status: 'published' } },
        { upsert: true, runValidators: true }
      );
    }
    console.log(`Seeded ${courses.length} courses`);
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
