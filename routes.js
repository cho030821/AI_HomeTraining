const { getUserResults, upsertUser, getUser, saveDailySteps, getTodaySteps, getMonthlyStepAverage, updateUserRecommendation } = require('./db');
const { generateDailyRecommendation } = require('./aiAnalysis');

// Workout Translation Map for Raspberry Pi compatibility
const WORKOUT_MAP = {
  "스쿼트": "squat",
  "squat": "squat",
  "런지": "lunge",
  "lunge": "lunge",
  "푸시업": "pushup",
  "푸쉬업": "pushup",
  "팔굽혀펴기": "pushup",
  "pushup": "pushup",
  "push-up": "pushup"
};

function normalizeWorkout(workoutName) {
  if (!workoutName) return "squat";
  const name = workoutName.toString().trim().toLowerCase();
  return WORKOUT_MAP[name] || name;
}

module.exports = function(app, io) {
  // HTTP POST Endpoint: Receives workout command from the App
  app.post('/api/start-workout', (req, res) => {
    const { userId, workout, reps } = req.body;

    console.log(`\n==================================================`);
    console.log(`[HTTP POST] /api/start-workout received from App!`);
    console.log(`User ID: ${userId}`);
    console.log(`Workout (Raw): ${workout}`);
    console.log(`Reps: ${reps}`);
    console.log(`==================================================\n`);

    // Simple validation
    if (!workout || !reps || !userId) {
      return res.status(400).json({
        success: false,
        message: "사용자 ID(userId), 운동 종류(workout)와 횟수(reps) 정보가 정확하지 않습니다."
      });
    }

    // Normalize Korean workout names to English names for Raspberry Pi
    const englishWorkout = normalizeWorkout(workout);

    const workoutPayload = {
      userId: userId,
      workout: englishWorkout,
      reps: parseInt(reps)
    };

    // Broadcast the command to all connected Socket.io clients (Raspberry Pi & Web Monitors)
    console.log(`[EMIT] Broadcasting start_workout command to Raspberry Pi...`);
    console.log(JSON.stringify(workoutPayload, null, 2));
    
    // Fallback: Save current session info in case Raspberry Pi drops them
    global.activeUserId = userId;
    global.activeWorkout = englishWorkout;

    // Send to all connected sockets
    io.emit('start_workout', workoutPayload);

    // Immediately respond to the app
    res.status(200).json({
      success: true,
      message: "카메라가 켜지는 중입니다.",
      normalizedWorkout: englishWorkout
    });
  });

  // HTTP POST Endpoint: Receives stop command from the App
  app.post('/api/stop-workout', (req, res) => {
    console.log(`\n==================================================`);
    console.log(`[HTTP POST] /api/stop-workout received from App!`);
    console.log(`==================================================\n`);

    console.log(`[EMIT] Broadcasting stop_workout command to Raspberry Pi...`);
    io.emit('stop_workout');

    res.status(200).json({
      success: true,
      message: "운동 정지 명령을 전송했습니다."
    });
  });

  // HTTP GET Endpoint: Get user workout results
  app.get('/api/results/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const results = await getUserResults(userId);
      res.status(200).json({
        success: true,
        data: results
      });
    } catch (error) {
      console.error('Error fetching user results:', error);
      res.status(500).json({
        success: false,
        message: '결과를 불러오는 중 오류가 발생했습니다.'
      });
    }
  });

  // HTTP POST Endpoint: Create or update user profile
  app.post('/api/users', async (req, res) => {
    try {
      const { userId, name, weight, height, age } = req.body;
      if (!userId) {
        return res.status(400).json({ success: false, message: 'userId가 필요합니다.' });
      }
      const user = await upsertUser(userId, name, weight || null, height || null, age || null);
      res.status(200).json({ success: true, message: '사용자 정보가 저장되었습니다.', data: user });
    } catch (error) {
      console.error('Error saving user:', error);
      res.status(500).json({ success: false, message: '사용자 정보를 저장하는 중 오류가 발생했습니다.' });
    }
  });

  // HTTP GET Endpoint: Get user profile
  app.get('/api/users/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await getUser(userId);
      if (!user) {
        return res.status(404).json({ success: false, message: '사용자를 찾을 수 없습니다.' });
      }

      // 스마트 캐싱: 날짜가 바뀌었거나, 사용자의 걸음 수가 유의미하게(50보 이상) 늘어났을 때만 새로 분석하여 실시간 갱신!
      const todayDateStr = new Date().toISOString().split('T')[0];
      const todaySteps = await getTodaySteps(userId, todayDateStr);
      
      const isDateChanged = user.ai_recommendation_date !== todayDateStr;
      const isStepsChanged = Math.abs((user.ai_cached_steps || 0) - todaySteps) >= 50;

      if (isDateChanged || isStepsChanged) {
        try {
          const avgSteps = await getMonthlyStepAverage(userId);
          const aiRec = await generateDailyRecommendation(avgSteps, todaySteps);
          if (aiRec && aiRec.message) {
            await updateUserRecommendation(userId, aiRec.message, aiRec.keyword || null, todayDateStr, todaySteps);
            console.log(`[AI] ${userId} 추천 갱신 완료 (사유: ${isDateChanged ? '날짜변경' : '걸음수증가'})`);
            
            // 응답 객체 즉시 업데이트 (프론트엔드가 두 번 새로고침할 필요 없도록)
            user.ai_recommendation = aiRec.message;
            user.video_link = aiRec.keyword;
          }
        } catch(e) { console.error("Daily Rec Error:", e); }
      }
      
      // 앱이 재시작되었을 때 걸음수 0으로 초기화되는 현상 방지용 데이터 주입
      user.todaySteps = todaySteps;

      res.status(200).json({ success: true, data: user });
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({ success: false, message: '사용자 정보를 불러오는 중 오류가 발생했습니다.' });
    }
  });

  // HTTP POST Endpoint: Save daily steps
  app.post('/api/steps', async (req, res) => {
    try {
      const { userId, date, steps } = req.body;
      if (!userId || !date || steps === undefined) {
        return res.status(400).json({ success: false, message: 'userId, date, steps가 모두 필요합니다.' });
      }
      await saveDailySteps(userId, date, steps);
      res.status(200).json({ success: true, message: '걸음 수가 저장되었습니다.' });
    } catch (error) {
      console.error('Error saving steps:', error);
      res.status(500).json({ success: false, message: '걸음 수를 저장하는 중 오류가 발생했습니다.' });
    }
  });
};
