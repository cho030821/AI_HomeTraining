const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');

let dbPromise;

async function initDb() {
  if (dbPromise) return dbPromise;

  dbPromise = open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  const db = await dbPromise;

  // Create tables if they don't exist
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      userId TEXT PRIMARY KEY,
      name TEXT,
      weight REAL,
      height REAL,
      age INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workout_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId TEXT NOT NULL,
      workout TEXT NOT NULL,
      reps INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      calories REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS daily_steps (
      userId TEXT NOT NULL,
      date TEXT NOT NULL,
      steps INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (userId, date)
    );
  `);

  // Add new columns if they don't exist
  try { 
    await db.exec(`ALTER TABLE users ADD COLUMN ai_recommendation TEXT;`); 
  } catch(e) { /* ignores error if column exists */ }
  try { 
    await db.exec(`ALTER TABLE users ADD COLUMN video_link TEXT;`); 
  } catch(e) { /* ignores error if column exists */ }

  try {
    const userTableInfo = await db.all('PRAGMA table_info(users)');
    const hasRecommendationDate = userTableInfo.some(column => column.name === 'ai_recommendation_date');
    if (!hasRecommendationDate) {
      await db.run('ALTER TABLE users ADD COLUMN ai_recommendation_date TEXT');
    }
    const hasCachedSteps = userTableInfo.some(column => column.name === 'ai_cached_steps');
    if (!hasCachedSteps) {
      await db.run('ALTER TABLE users ADD COLUMN ai_cached_steps INTEGER DEFAULT 0');
    }
  } catch (error) {
    console.error('Error adding new columns:', error);
  }

  console.log("Database initialized.");
  return db;
}

async function saveWorkoutResult(userId, workout, reps, durationSeconds, calories) {
  const db = await initDb();
  const result = await db.run(
    `INSERT INTO workout_results (userId, workout, reps, duration_seconds, calories) VALUES (?, ?, ?, ?, ?)`,
    [userId, workout, reps, durationSeconds, calories]
  );
  return result.lastID;
}

async function getUserResults(userId) {
  const db = await initDb();
  return db.all(`SELECT * FROM workout_results WHERE userId = ? ORDER BY created_at DESC`, [userId]);
}

async function upsertUser(userId, name, weight, height, age) {
  const db = await initDb();
  await db.run(
    `INSERT INTO users (userId, name, weight, height, age) 
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET 
       name=excluded.name, 
       weight=excluded.weight, 
       height=excluded.height, 
       age=excluded.age`,
    [userId, name, weight, height, age]
  );
  return await getUser(userId);
}

async function getUser(userId) {
  const db = await initDb();
  return db.get(`SELECT * FROM users WHERE userId = ?`, [userId]);
}

async function updateUserRecommendation(userId, recommendation, link, dateStr = null, todaySteps = 0) {
  const db = await initDb();
  if (dateStr) {
    await db.run(
      `UPDATE users SET ai_recommendation = ?, video_link = ?, ai_recommendation_date = ?, ai_cached_steps = ? WHERE userId = ?`,
      [recommendation, link, dateStr, todaySteps, userId]
    );
  } else {
    await db.run(
      `UPDATE users SET ai_recommendation = ?, video_link = ? WHERE userId = ?`,
      [recommendation, link, userId]
    );
  }
}

async function saveDailySteps(userId, dateStr, steps) {
  const db = await initDb();
  await db.run(
    `INSERT INTO daily_steps (userId, date, steps) VALUES (?, ?, ?)
     ON CONFLICT(userId, date) DO UPDATE SET steps = excluded.steps`,
    [userId, dateStr, steps]
  );
}

async function getTodaySteps(userId, dateStr) {
  const db = await initDb();
  const row = await db.get(`SELECT steps FROM daily_steps WHERE userId = ? AND date = ?`, [userId, dateStr]);
  return row ? row.steps : 0;
}

async function getMonthlyStepAverage(userId) {
  const db = await initDb();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateLimit = thirtyDaysAgo.toISOString().split('T')[0];

  const row = await db.get(
    `SELECT AVG(steps) as avgSteps FROM daily_steps WHERE userId = ? AND date >= ?`,
    [userId, dateLimit]
  );
  return row && row.avgSteps ? Math.round(row.avgSteps) : 0;
}

module.exports = {
  initDb,
  saveWorkoutResult,
  getUserResults,
  upsertUser,
  getUser,
  updateUserRecommendation,
  saveDailySteps,
  getTodaySteps,
  getMonthlyStepAverage
};
