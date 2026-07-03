const { saveWorkoutResult, getUser, updateUserRecommendation, getTodaySteps } = require('./db');
const { analyzeWorkout, generateNextWorkoutRecommendation } = require('./aiAnalysis');

module.exports = function(io) {
  io.on('connection', (socket) => {
    console.log(`\n==================================================`);
    console.log(`[CONNECTED] Client connected!`);
    console.log(`ID: ${socket.id}`);
    console.log(`IP/Address: ${socket.handshake.address}`);
    console.log(`Time: ${new Date().toLocaleString()}`);
    console.log(`==================================================\n`);

    // Listen to 'workout_started' event from Raspberry Pi
    socket.on('workout_started', (data) => {
      console.log(`\n[RECEIVE - workout_started] Raspberry Pi successfully started the workout!`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        // Relay (Broadcast) this event to the Web Dashboard
        io.emit('workout_started', parsedData);
      } catch (e) {
        console.log(`Raw data:`, data);
        io.emit('workout_started', data);
      }
    });

    // Listen to 'workout_progress' event from Raspberry Pi
    socket.on('workout_progress', async (data) => {
      console.log(`\n[RECEIVE - workout_progress] Progress update from Raspberry Pi:`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        // Fetch user weight
        let userWeight = 70;
        if (parsedData.userId) {
          const user = await getUser(parsedData.userId);
          if (user && user.weight) userWeight = user.weight;
        }

        // Run AI Analysis for real-time progress (isFinal = false)
        const workoutType = parsedData.workout || 'default';
        const reps = parsedData.reps || parsedData.count || 0;
        const analysis = await analyzeWorkout(workoutType, reps, false, userWeight);

        const enrichedData = { ...parsedData, ai_analysis: analysis };

        // Relay to Web Dashboard & App
        io.emit('workout_progress', enrichedData);
      } catch (e) {
        console.log(`Raw data:`, data);
        io.emit('workout_progress', data);
      }
    });

    // Listen to 'workout_stopped' event from Raspberry Pi
    socket.on('workout_stopped', (data) => {
      console.log(`\n[RECEIVE - workout_stopped] Workout stopped by Raspberry Pi:`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        // Relay to Web Dashboard & App
        io.emit('workout_stopped', parsedData);
      } catch (e) {
        console.log(`Raw data:`, data);
        io.emit('workout_stopped', data);
      }
    });

    // Listen to 'workout_error' event from Raspberry Pi
    socket.on('workout_error', (data) => {
      console.log(`\n[RECEIVE - workout_error] Raspberry Pi reported an error:`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        // Relay to Web Dashboard
        io.emit('workout_error', parsedData);
      } catch (e) {
        console.log(`Raw data:`, data);
        io.emit('workout_error', data);
      }
    });

    // Listen to 'workout_result' event from Raspberry Pi
    socket.on('workout_result', async (data) => {
      console.log(`\n[RECEIVE - workout_result] Received real-time/final data from Raspberry Pi:`);
      
      let parsedData;
      try {
        parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
      } catch (e) {
        console.log(`Raw data (could not parse as JSON):`, data);
        io.emit('workout_result', data);
        return; // Exit early if unparseable
      }

      try {
        // Fetch user weight & height
        let userWeight = 70;
        let userHeight = null;
        const userId = parsedData.device_id || parsedData.userId || global.activeUserId;
        if (userId) {
          const user = await getUser(userId);
          if (user) {
            if (user.weight) userWeight = user.weight;
            if (user.height) userHeight = user.height;
          }
        }

        // Run AI Analysis (isFinal = true)
        const workoutType = parsedData.exercise || parsedData.workout || global.activeWorkout || 'default';
        const correctReps = parsedData.correct_reps || parsedData.count || parsedData.reps || 0;
        const incorrectReps = parsedData.incorrect_reps || 0;
        const totalRepsToSave = parsedData.total_reps || (correctReps + incorrectReps);
        const actualDuration = parsedData.duration_sec || null;
        const repIntervals = parsedData.rep_intervals || [];
        
        let todaySteps = 0;
        if (userId) {
          const todayDateStr = new Date().toISOString().split('T')[0];
          todaySteps = await getTodaySteps(userId, todayDateStr);
        }
        
        const analysis = await analyzeWorkout(workoutType, correctReps, true, userWeight, incorrectReps, actualDuration, userHeight, repIntervals, todaySteps);

        // Merge analysis into data
        const enrichedData = { ...parsedData, ai_analysis: analysis };

        // Save to DB if userId is present
        if (userId) {
          try {
            await saveWorkoutResult(
              userId,
              analysis.analyzed_workout,
              totalRepsToSave,
              analysis.duration_seconds,
              analysis.calories
            );
            
            // Asynchronously generate next recommendation
            generateNextWorkoutRecommendation(workoutType, correctReps).then(async (rec) => {
               if (rec && rec.message && rec.keyword) {
                 await updateUserRecommendation(userId, rec.message, rec.keyword);
                 console.log(`[AI Rec Saved] ${rec.message} / keyword: ${rec.keyword}`);
               }
            }).catch(e => console.error("Error generating recommendation:", e));
            
            console.log(`[DB] Saved workout result to DB for user ${userId}`);
          } catch (dbErr) {
            console.error('[DB ERROR] Failed to save to DB:', dbErr);
          }
        }

        // Relay to Web Dashboard
        io.emit('workout_result', enrichedData);
      } catch (e) {
        console.error('Error during workout_result processing:', e);
        // Ensure at least parsed data gets sent even if DB/AI fails
        io.emit('workout_result', parsedData);
      }
    });

    // Listen to generic 'message' event for compatibility
    socket.on('message', (data) => {
      console.log(`\n[RECEIVE - message] Received general message:`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        io.emit('message', parsedData);
      } catch (e) {
        console.log(`Raw message:`, data);
        io.emit('message', data);
      }
    });

    // Listen to generic 'data' event for compatibility
    socket.on('data', (data) => {
      console.log(`\n[RECEIVE - data] Received data event:`);
      try {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        console.log(JSON.stringify(parsedData, null, 2));
        
        io.emit('data', parsedData);
      } catch (e) {
        console.log(`Raw data:`, data);
        io.emit('data', data);
      }
    });

    // Handle client disconnection
    socket.on('disconnect', (reason) => {
      console.log(`\n[DISCONNECTED] Client disconnected. Reason: ${reason}`);
      console.log(`ID: ${socket.id}\n`);
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error(`[SOCKET ERROR] Client ID ${socket.id}:`, error);
    });
  });
};
