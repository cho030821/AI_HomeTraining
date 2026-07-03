const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const { initDb } = require('./db');

const userId = 'jaegyun'; // 현재 시연 중인 유저 아이디

console.log('--- 만보기 과거 데이터 (30일치) 주입 시작 ---');

(async () => {
  const db = await initDb();
  
  // 날짜 계산 및 데이터 주입 루프
  for (let i = 1; i <= 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    
    // 평균 8000보 근처로 나오게끔 6000 ~ 10000보 사이 랜덤 생성
    const randomSteps = Math.floor(Math.random() * (10000 - 6000 + 1)) + 6000;

    await db.run(
      `INSERT INTO daily_steps (userId, date, steps) VALUES (?, ?, ?)
       ON CONFLICT(userId, date) DO UPDATE SET steps = excluded.steps`,
      [userId, dateStr, randomSteps]
    );
    console.log(`[${dateStr}] ${randomSteps}보 주입 성공.`);
  }
  
  console.log('--- 데이터 주입 완료 ---');
})();
