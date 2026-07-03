import React, { useContext } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { AppContext } from '../context/AppContext';

const ReportScreen = ({ route, navigation }) => {
  const { isDarkMode } = useContext(AppContext);
  const theme = isDarkMode ? styles.dark : styles.light;
  
  // Extract data from route params
  // Extract data from route params
  const resultData = route.params?.result || {};
  const aiData = resultData.ai_analysis || {};
  
  const reps = aiData.reps || resultData.correct_reps || resultData.reps || resultData.count || 0;
  const incorrectReps = aiData.incorrect_reps || resultData.incorrect_reps || 0;
  
  // Calculate accuracy based on correct vs total
  const totalReps = reps + incorrectReps;
  const accuracy = totalReps > 0 ? Math.round((reps / totalReps) * 100) : (aiData.average_accuracy || 100);
  const calories = aiData.calories || 0;
  
  const rawWorkoutName = aiData.analyzed_workout || resultData.exercise || resultData.workout || '알 수 없음';
  const workoutMap = {
    'squat': '스쿼트',
    'pushup': '푸쉬업',
    'lunge': '런지',
    'situp': '윗몸일으키기',
    'jumpingjack': '팔벌려 뛰기'
  };
  const workoutName = workoutMap[rawWorkoutName.toLowerCase()] || rawWorkoutName;
  
  // Get dynamic AI message or use fallback
  const feedbackMessage = aiData.ai_message || aiData.feedback || '운동 분석을 완료했습니다. 꾸준한 운동은 건강의 비결입니다!';

  return (
    <SafeAreaView style={[styles.container, theme.background]}>
      <View style={styles.header}>
        <Text style={[styles.headerLogo, theme.text]}>홀트 어시스턴트</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleArea}>
          <Text style={[styles.mainTitle, theme.text]}>운동 결과 리포트</Text>
          <Text style={[styles.subTitle, theme.textSecondary]}>AI 분석을 통한 최종 트레이닝 데이터 정산</Text>
        </View>

        <View style={[styles.card, theme.cardBackground]}>
          <Text style={[styles.cardTitle, theme.textSecondary]}>종목</Text>
          <Text style={[styles.cardValue, theme.text]}>{workoutName}</Text>
          
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }]} />
          
          <Text style={[styles.cardTitle, theme.textSecondary]}>정확한 자세 완료</Text>
          <Text style={[styles.hugeValue, { color: isDarkMode ? '#CCFF00' : '#000000' }]}>{reps}<Text style={styles.unitText}> 회</Text></Text>
          
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }]} />

          <Text style={[styles.cardTitle, theme.textSecondary]}>교정 필요 횟수</Text>
          <Text style={[styles.hugeValue, { color: '#FF3B30' }]}>{incorrectReps}<Text style={styles.unitText}> 회</Text></Text>
          
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }]} />
          
          <View style={styles.row}>
            <View style={styles.halfBox}>
              <Text style={[styles.cardTitle, theme.textSecondary]}>정확도</Text>
              <Text style={[styles.subValue, theme.text]}>{accuracy}%</Text>
            </View>
            <View style={styles.halfBox}>
              <Text style={[styles.cardTitle, theme.textSecondary]}>소모 열량</Text>
              <Text style={[styles.subValue, { color: '#00BFFF' }]}>{calories} kcal</Text>
            </View>
          </View>
        </View>

        <View style={[styles.feedbackCard, theme.feedbackBackground]}>
          <Text style={styles.feedbackTitle}>트레이닝 피드백</Text>
          <Text style={[styles.feedbackText, theme.feedbackText]}>
            {feedbackMessage}
          </Text>
        </View>

        <TouchableOpacity 
          style={[styles.homeButton, { backgroundColor: isDarkMode ? '#CCFF00' : '#000000' }]} 
          onPress={() => navigation.navigate('Dashboard')}
        >
          <Text style={[styles.homeButtonText, { color: isDarkMode ? '#000000' : '#FFFFFF' }]}>대시보드로 복귀</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: Platform.OS === 'android' ? 25 : 0 },
  header: { paddingHorizontal: 20, paddingVertical: 15 },
  headerLogo: { fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  titleArea: { alignItems: 'flex-start', marginTop: 20, marginBottom: 30 },
  mainTitle: { fontSize: 36, fontWeight: '900', marginBottom: 10, letterSpacing: -1 },
  subTitle: { fontSize: 15, fontWeight: '500' },
  card: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginBottom: 5 },
  cardValue: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  hugeValue: { fontSize: 50, fontWeight: '900', letterSpacing: -1.5, marginTop: -5 },
  unitText: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  halfBox: { flex: 1 },
  subValue: { fontSize: 24, fontWeight: '900' },
  divider: { height: 1, marginVertical: 20 },
  feedbackCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 30,
  },
  feedbackTitle: { fontSize: 14, fontWeight: '800', marginBottom: 15, textTransform: 'uppercase', color: '#00BFFF' },
  feedbackText: { fontSize: 15, lineHeight: 24, fontWeight: '500' },
  homeButton: {
    borderRadius: 30,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  homeButtonText: { fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },

  dark: {
    background: { backgroundColor: '#000000' },
    text: { color: '#FFFFFF' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#1C1C1E' },
    feedbackBackground: { backgroundColor: '#111111' },
    feedbackText: { color: '#D1D1D6' },
  },
  light: {
    background: { backgroundColor: '#F2F2F7' },
    text: { color: '#000000' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#FFFFFF' },
    feedbackBackground: { backgroundColor: '#E5E5EA' },
    feedbackText: { color: '#1C1C1E' },
  }
});

export default ReportScreen;
