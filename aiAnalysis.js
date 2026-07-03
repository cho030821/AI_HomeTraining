/**
 * AI Analysis Logic using Google Gemini API
 */

const { GoogleGenAI } = require('@google/genai');

// Average MET (Metabolic Equivalent of Task) values
const MET_VALUES = {
  squat: 5.0,
  lunge: 4.5,
  pushup: 4.0,
  default: 4.0
};

// Average seconds per rep
const TIME_PER_REP = {
  squat: 4,
  lunge: 5,
  pushup: 3,
  default: 4
};

async function analyzeWorkout(workoutType, correctReps, isFinal = false, userWeightKg = 70, incorrectReps = 0, actualDurationSec = null, userHeightCm = null, repIntervals = [], todaySteps = 0) {
  const workout = (workoutType || 'default').toLowerCase();
  
  const met = MET_VALUES[workout] || MET_VALUES['default'];
  const secondsPerRep = TIME_PER_REP[workout] || TIME_PER_REP['default'];

  // Calculate estimated duration if actual isn't provided
  const durationSeconds = actualDurationSec !== null ? actualDurationSec : Math.round(correctReps * secondsPerRep * 1.1);

  // Calculate calories
  const weight = (userWeightKg && !isNaN(userWeightKg)) ? parseFloat(userWeightKg) : 70;
  const timeInHours = durationSeconds / 3600;
  const caloriesBurned = parseFloat((met * weight * timeInHours).toFixed(2));

  let aiMessage = `훈련이 종료되었습니다. ${correctReps}회의 ${workout} 타겟팅이 확인되었으며, 총 ${caloriesBurned}kcal가 소모되었습니다.`;

  // Use Gemini API only for the final result if the key is available
  if (isFinal && process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let bodySpecStr = "";
      if (userHeightCm) {
        bodySpecStr = `사용자의 신체 정보는 키 ${userHeightCm}cm, 몸무게 ${userWeightKg}kg 입니다. 이 체격에 맞는 맞춤형 조언도 한 줄 정도 포함해주세요.`;
      }
      
      let intervalStr = "";
      if (repIntervals && repIntervals.length > 0) {
        const times = repIntervals.map(r => r.time).join(", ");
        const feedbacks = repIntervals.map(r => r.feedback).join(", ");
        intervalStr = `\n각 회차별 소요 시간(초) 흐름은 [${times}] 였습니다. 이를 통해 운동 페이스가 느려지는지, 일정한지 파악해 주세요. 
또한 회차별 자세 피드백은 [${feedbacks}] 였습니다. 참고로 'Deeper!'는 '자세를 더 깊게 내려가라'는 뜻의 교정 지시입니다.`;
      }
      
      const prompt = `사용자가 오늘 ${workoutType} 운동을 수행했습니다. 정확한 자세로 ${correctReps}회를 수행했고, 잘못된 자세로 ${incorrectReps}회를 수행했습니다. 소모 시간은 ${durationSeconds}초, 소모 칼로리는 약 ${caloriesBurned}kcal입니다.
${bodySpecStr} ${intervalStr}

이 정보를 종합하여 전문적이고 객관적인 데이터를 기반으로 피드백을 제공하는 엘리트 스포츠 코치 컨셉으로 4~5줄 분량의 리포트를 작성하십시오. 말투는 반드시 딱딱한 다나까체(~입니다, ~하십시오)를 사용해야 하며 이모지(이모티콘)는 절대 사용하지 마십시오. 페이스 조절이나 'Deeper!' 같은 교정 사항이 있었다면 타협 없이 엄격하게 개선을 지적하고 지시하십시오.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      if (response && response.text) {
        aiMessage = response.text;
      }
    } catch (error) {
      console.error('Gemini API Error details:', error.message || error);
      // Fallback to default message on error, DO NOT THROW
    }
  } else if (isFinal && !process.env.GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY is not set. Using default heuristic message.');
  }

  return {
    analyzed_workout: workout,
    reps: correctReps,
    incorrect_reps: incorrectReps,
    duration_seconds: durationSeconds,
    calories: caloriesBurned,
    ai_message: aiMessage
  };
}

async function generateNextWorkoutRecommendation(workoutType, correctReps) {
  if (!process.env.GEMINI_API_KEY) return null;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const prompt = `사용자가 방금 ${workoutType} 운동을 ${correctReps}회 완료했습니다. 이 사용자가 다음에 앱을 켰을 때 대시보드에 띄워줄 '다음 훈련 추천 코멘트'와 '추천 훈련의 유튜브 검색 키워드'를 생성해 주세요.
말투는 반드시 전문적이고 딱딱한 다나까체(~입니다, ~하십시오)를 사용하고, 이모지(이모티콘)는 절대 금지합니다.
반드시 아래 JSON 형식으로만 대답하세요. 다른 말은 절대 추가하지 마세요.
{
  "message": "하체 근력 타겟팅 훈련이 완료되었습니다. 다음 세션은 상체 밸런스를 위한 푸쉬업 훈련을 권장합니다.",
  "keyword": "푸쉬업 정석 자세"
}`;
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    if (response && response.text) {
      const jsonStr = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(jsonStr);
    }
  } catch(e) {
    console.error("AI Recommendation Error:", e);
  }
  return null;
}

async function generateDailyRecommendation(averageSteps, todaySteps) {
  if (!process.env.GEMINI_API_KEY) return null;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const prompt = `사용자의 최근 한 달 평균 만보기 걸음 수는 ${averageSteps}보이며, 오늘 현재까지의 걸음 수는 ${todaySteps}보입니다.
이 데이터를 바탕으로 사용자의 걷기 활동량(오늘 걸음 수 부족 여부 등)을 엄격하게 평가해 주고, 오늘 하면 좋을 근력 운동 종목(스쿼트, 푸시업, 런지, 윗몸일으키기, 팔벌려뛰기 중 택 1)을 추천해 주십시오.
말투는 반드시 전문적이고 딱딱한 다나까체(~입니다, ~하십시오)를 사용하고, 이모지(이모티콘)는 절대 금지합니다.
반드시 아래 JSON 형식으로만 대답하세요. 다른 말은 절대 추가하지 마세요.
{
  "message": "최근 한 달 평균 걸음 수가 8200보로 우수한 편입니다. 오늘은 하체 휴식을 위해 상체 근력 운동인 푸시업을 실시하십시오.",
  "keyword": "푸시업 정석 자세"
}`;
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    if (response && response.text) {
      const jsonStr = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(jsonStr);
    }
  } catch(e) {
    console.error("AI Daily Rec Error:", e);
  }
  return null;
}

module.exports = {
  analyzeWorkout,
  generateNextWorkoutRecommendation,
  generateDailyRecommendation
};
