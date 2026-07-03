const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');

async function seedData() {
  const db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  const userId = 'jaegyun'; // 현재 앱에서 주로 사용하는 아이디
  const workouts = ['squat', 'pushup', 'lunge'];

  // 현재 날짜(2026-06-07) 기준으로 30일 전부터 데이터 생성
  const endDate = new Date();
  
  let count = 0;
  for (let i = 30; i >= 0; i--) {
    // "대충대충" 느낌을 주기 위해 하루 걸러 하루 운동 (약 40% 확률로 운동)
    if (Math.random() > 0.4) continue;

    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    // 저녁 7시 ~ 밤 11시 사이 랜덤 시간
    d.setHours(19 + Math.floor(Math.random() * 4), Math.floor(Math.random() * 60));

    // 그 날 삘받으면 2종목, 아니면 1종목만 깔짝
    const sessions = Math.floor(Math.random() * 2) + 1;
    for(let j=0; j<sessions; j++) {
      const workout = workouts[Math.floor(Math.random() * workouts.length)];
      // 대충대충: 횟수는 5회에서 15회 사이
      const reps = Math.floor(Math.random() * 11) + 5; 
      // 시간은 1회당 3~5초
      const durationSeconds = reps * (Math.floor(Math.random() * 3) + 3); 
      // 칼로리도 3~10 사이
      const calories = parseFloat((Math.random() * 7 + 3).toFixed(2)); 
      
      // SQLite TIMESTAMP 포맷 (YYYY-MM-DD HH:MM:SS) 형식으로 맞춤 (UTC 기준)
      // JS의 toISOString()은 UTC 시간이므로 DB와 호환됨
      const created_at = d.toISOString().replace('T', ' ').substring(0, 19);

      await db.run(
        `INSERT INTO workout_results (userId, workout, reps, duration_seconds, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, workout, reps, durationSeconds, calories, created_at]
      );
      count++;
      
      // 두 번째 종목을 했다면 시간 5분 추가
      d.setMinutes(d.getMinutes() + 5);
    }
  }

  console.log(`=======================================`);
  console.log(`성공적으로 "대충대충 한 달 치" 데이터 ${count}개를 삽입했습니다!`);
  console.log(`아이디: ${userId}`);
  console.log(`=======================================`);
}

seedData().catch(console.error);
