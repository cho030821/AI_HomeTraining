import React, { useContext, useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Switch, ScrollView, Platform, Modal, TextInput, Alert, Linking, ImageBackground } from 'react-native';
import { Pedometer } from 'expo-sensors';
import client from '../api/client';
import { AppContext } from '../context/AppContext';

const MOCK_VIDEOS = [
  {
    id: 1,
    title: '하체 폭발: 익스트림 스쿼트',
    duration: '15 MIN',
    level: 'ADVANCED',
    image: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=800&auto=format&fit=crop',
    url: 'https://www.youtube.com/watch?v=gcNh17Ckjgg'
  },
  {
    id: 2,
    title: '상체 밸런스: 푸시업 마스터',
    duration: '10 MIN',
    level: 'BEGINNER',
    image: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=800&auto=format&fit=crop',
    url: 'https://www.youtube.com/watch?v=_l3ySVKYrv8'
  },
  {
    id: 3,
    title: '코어 파괴: 윗몸일으키기',
    duration: '20 MIN',
    level: 'INTERMEDIATE',
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=800&auto=format&fit=crop',
    url: 'https://www.youtube.com/watch?v=1fbU_MkV7NE'
  }
];

const DashboardScreen = ({ navigation }) => {
  const { isDarkMode, toggleTheme, userId } = useContext(AppContext);
  const theme = isDarkMode ? styles.dark : styles.light;

  const [height, setHeight] = useState('175');
  const [weight, setWeight] = useState('70');
  const [modalVisible, setModalVisible] = useState(false);
  const [inputHeight, setInputHeight] = useState('175');
  const [inputWeight, setInputWeight] = useState('70');
  
  const [recommendation, setRecommendation] = useState(null);
  const [videoLink, setVideoLink] = useState(null);

  const [isPedometerAvailable, setIsPedometerAvailable] = useState('checking');
  const [dailySteps, setDailySteps] = useState(0);

  // Pedometer 로직
  useEffect(() => {
    let subscription;
    const subscribe = async () => {
      try {
        console.log('[Pedometer] 시작!');
        
        // 1. 센서 존재 여부(에뮬레이터 등)에 관계없이 권한부터 무조건 요청
        let permissionGranted = true;
        if (Pedometer.requestPermissionsAsync) {
          console.log('[Pedometer] 권한 요청 창 띄우기 시도...');
          const permission = await Pedometer.requestPermissionsAsync();
          console.log('[Pedometer] 권한 결과:', permission);
          if (permission?.status && permission.status !== 'granted') {
            console.log('[Pedometer] 사용자가 거부했거나 기기에서 권한창을 막음');
            permissionGranted = false;
          }
        } else {
          console.log('[Pedometer] requestPermissionsAsync 함수가 이 기기에 없음');
        }

        // 2. 센서 지원 여부 확인
        const isAvailable = await Pedometer.isAvailableAsync();
        console.log('[Pedometer] 기기 센서 지원 여부:', isAvailable);

        if (permissionGranted && isAvailable) {
          setIsPedometerAvailable('true');
          const end = new Date();
          const start = new Date();
          start.setHours(0, 0, 0, 0);

          try {
            const pastStepCountResult = await Pedometer.getStepCountAsync(start, end);
            if (pastStepCountResult) {
              setDailySteps(pastStepCountResult.steps);
            }
          } catch (err) {
            console.log('과거 걸음수 가져오기 실패:', err);
          }

          subscription = Pedometer.watchStepCount(result => {
            setDailySteps(prev => prev + 1); // 단순히 1씩 올리도록 임시 변경 (센서 누적치 방어)
          });
        } else {
          console.log('[Pedometer] 권한/센서 실패.');
          setIsPedometerAvailable('false');
        }
      } catch (error) {
        console.log('Pedometer Full Error:', error);
        setIsPedometerAvailable('false');
      }
    };
    subscribe();
    return () => {
      if (subscription && subscription.remove) subscription.remove();
    };
  }, []);

  // 15초마다 서버로 걸음수 동기화
  useEffect(() => {
    if (!userId) return;
    const interval = setInterval(() => {
      if (dailySteps > 0) {
        const dateStr = new Date().toISOString().split('T')[0];
        client.post('/steps', { userId, date: dateStr, steps: dailySteps }).catch(e => console.log('step sync err', e));
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [userId, dailySteps]);
  
  const initStatsGroup = () => ({
    total: { reps: 0, calories: 0 },
    squat: { reps: 0, calories: 0 },
    pushup: { reps: 0, calories: 0 },
    lunge: { reps: 0, calories: 0 },
    situp: { reps: 0, calories: 0 },
    jumpingjack: { reps: 0, calories: 0 }
  });

  const [stats, setStats] = useState({
    today: initStatsGroup(),
    week: initStatsGroup(),
    month: initStatsGroup()
  });

  const fetchUser = async () => {
    try {
      const response = await client.get(`/users/${userId}`);
      if (response.data.success && response.data.data) {
        const user = response.data.data;
        if (user.height) setHeight(user.height.toString());
        if (user.weight) setWeight(user.weight.toString());
        if (user.ai_recommendation) setRecommendation(user.ai_recommendation);
        if (user.video_link) setVideoLink(user.video_link);
        
        // 서버에 저장된 오늘 걸음수가 앱의 걸음수보다 크면 앱 화면을 갱신 (앱 재시작 시 초기화 방지)
        if (user.todaySteps && user.todaySteps > dailySteps) {
          setDailySteps(user.todaySteps);
        }
      }
    } catch (e) {
      console.log('Error fetching user:', e);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await client.get(`/results/${userId}`);
      if (response.data.success && response.data.data) {
        const results = response.data.data;
        
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay()); // Sunday as start of week
        
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        let tStats = initStatsGroup();
        let wStats = initStatsGroup();
        let mStats = initStatsGroup();

        results.forEach(r => {
          const localDate = new Date(r.created_at.replace(' ', 'T') + 'Z');
          let w = r.workout.toLowerCase();
          if (w === '스쿼트') w = 'squat';
          if (w === '푸쉬업' || w === '푸시업') w = 'pushup';
          if (w === '런지') w = 'lunge';
          if (w === '윗몸일으키기' || w === 'situp') w = 'situp';
          if (w === '팔벌려 뛰기' || w === '팔벌려뛰기' || w === 'jumpingjack') w = 'jumpingjack';
          const isValidW = ['squat', 'pushup', 'lunge', 'situp', 'jumpingjack'].includes(w);

          if (localDate >= today) {
            tStats.total.reps += r.reps; tStats.total.calories += r.calories;
            if (isValidW) { tStats[w].reps += r.reps; tStats[w].calories += r.calories; }
          }
          if (localDate >= weekStart) {
            wStats.total.reps += r.reps; wStats.total.calories += r.calories;
            if (isValidW) { wStats[w].reps += r.reps; wStats[w].calories += r.calories; }
          }
          if (localDate >= monthStart) {
            mStats.total.reps += r.reps; mStats.total.calories += r.calories;
            if (isValidW) { mStats[w].reps += r.reps; mStats[w].calories += r.calories; }
          }
        });

        ['total', 'squat', 'pushup', 'lunge', 'situp', 'jumpingjack'].forEach(k => {
          tStats[k].calories = Math.round(tStats[k].calories);
          wStats[k].calories = Math.round(wStats[k].calories);
          mStats[k].calories = Math.round(mStats[k].calories);
        });

        setStats({ today: tStats, week: wStats, month: mStats });
      }
    } catch(e) {
      console.log('Error fetching stats:', e);
    }
  };

  const refreshData = async () => {
    if (userId) {
      await fetchUser();
      await fetchStats();
    }
  };

  useEffect(() => {
    refreshData();
  }, [userId]);

  const saveProfile = async () => {
    try {
      await client.post('/users', {
        userId,
        height: parseFloat(inputHeight),
        weight: parseFloat(inputWeight)
      });
      setHeight(inputHeight);
      setWeight(inputWeight);
      setModalVisible(false);
      Alert.alert('저장 완료', '신체 스펙이 업데이트되었습니다!');
    } catch (e) {
      Alert.alert('오류', '저장에 실패했습니다.');
    }
  };

  const bmi = (parseFloat(weight) / Math.pow(parseFloat(height)/100, 2)).toFixed(1);

  return (
    <SafeAreaView style={[styles.container, theme.background]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerLogo, theme.text]}>홀트 어시스턴트</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={[styles.headerIconButton, theme.iconButtonBackground]} 
            onPress={() => {
              refreshData().then(() => Alert.alert('새로고침 완료', '최신 데이터를 불러왔습니다.'));
            }}
          >
            <Text style={{ fontSize: 16 }}>🔄</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.headerIconButton, theme.iconButtonBackground]} 
            onPress={toggleTheme}
          >
            <Text style={{ fontSize: 16 }}>{isDarkMode ? '🌙' : '☀️'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Main Title Area */}
        <View style={styles.titleArea}>
          <Text style={[styles.mainTitle, theme.text]}>트레이닝 허브</Text>
          <Text style={styles.subTitle}>당신의 한계를 극복하세요</Text>
        </View>

        {/* Start Button (Nike Style Pill Button) */}
        <TouchableOpacity 
          style={[styles.startButton, { backgroundColor: isDarkMode ? '#CCFF00' : '#000000' }]} 
          onPress={() => navigation.navigate('Preparation')}
        >
          <Text style={[styles.startButtonText, { color: isDarkMode ? '#000000' : '#FFFFFF' }]}>
            운동 시작하기
          </Text>
        </TouchableOpacity>

        {/* AI Recommendation Card (Neon Highlight) */}
        {recommendation && (
          <View style={[styles.card, theme.cardBackground, { borderColor: isDarkMode ? '#CCFF00' : '#000000', borderWidth: 1.5 }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, theme.text, { color: isDarkMode ? '#CCFF00' : '#000000' }]}>오늘의 AI 추천</Text>
            </View>
            <Text style={[styles.cardContent, theme.text, styles.recommendationText]}>
              "{recommendation}"
            </Text>
            {/* Mock Training VODs */}
            <View style={styles.vodContainer}>
              <Text style={[styles.vodSectionTitle, theme.text]}>TRAINING VOD</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.vodScroll}>
                {MOCK_VIDEOS.map(video => (
                  <TouchableOpacity 
                    key={video.id} 
                    style={styles.vodCard} 
                    onPress={() => Linking.openURL(video.url)}
                  >
                    <ImageBackground source={{ uri: video.image }} style={styles.vodImage} imageStyle={styles.vodImageRadius}>
                      <View style={styles.vodOverlay}>
                        <View style={styles.vodBadgeRow}>
                          <Text style={styles.vodBadgeText}>{video.duration}</Text>
                          <Text style={styles.vodBadgeText}>{video.level}</Text>
                        </View>
                        <Text style={styles.vodTitle}>{video.title}</Text>
                      </View>
                    </ImageBackground>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        )}

        {/* Daily Steps Card */}
        <View style={[styles.card, theme.cardBackground, { borderColor: isDarkMode ? '#CCFF00' : '#00BFFF', borderWidth: 1.5 }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, theme.text, { color: isDarkMode ? '#CCFF00' : '#00BFFF' }]}>오늘의 걸음 수 (만보기)</Text>
          </View>
          <View style={{ alignItems: 'center', marginVertical: 10 }}>
            <Text style={[theme.text, { fontSize: 48, fontWeight: '900', letterSpacing: -1 }]}>
              {dailySteps.toLocaleString()} <Text style={{ fontSize: 16, color: '#8E8E93' }}>/ 10,000 보</Text>
            </Text>
            <View style={{ width: '100%', height: 8, backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA', borderRadius: 4, marginTop: 15, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min((dailySteps/10000)*100, 100)}%`, height: '100%', backgroundColor: isDarkMode ? '#CCFF00' : '#00BFFF' }} />
            </View>
            {isPedometerAvailable === 'false' && (
              <Text style={{ color: '#FF3B30', fontSize: 12, marginTop: 10 }}>기기에서 센서를 지원하지 않거나 권한이 없습니다.</Text>
            )}
          </View>
        </View>

        {/* Body Spec Card */}
        <View style={[styles.card, theme.cardBackground]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, theme.text]}>신체 스펙</Text>
            <TouchableOpacity style={[styles.editBadge, theme.inputBackground]} onPress={() => {
              setInputHeight(height);
              setInputWeight(weight);
              setModalVisible(true);
            }}>
              <Text style={[styles.editBadgeText, theme.textSecondary]}>수정</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.specRow}>
            <View style={[styles.specChip, theme.inputBackground]}>
              <Text style={[styles.specChipLabel, theme.textSecondary]}>키</Text>
              <Text style={[styles.specChipValue, theme.text]}>{height}cm</Text>
            </View>
            <View style={[styles.specChip, theme.inputBackground]}>
              <Text style={[styles.specChipLabel, theme.textSecondary]}>몸무게</Text>
              <Text style={[styles.specChipValue, theme.text]}>{weight}kg</Text>
            </View>
            <View style={[styles.specChip, theme.inputBackground]}>
              <Text style={[styles.specChipLabel, theme.textSecondary]}>BMI</Text>
              <Text style={[styles.specChipValue, theme.text]}>{isNaN(bmi) ? '-' : bmi}</Text>
            </View>
          </View>
        </View>

        {/* Statistics Tracking Card */}
        <View style={[styles.card, theme.cardBackground]}>
          <Text style={[styles.cardTitle, theme.text, { marginBottom: 20 }]}>운동 기록</Text>
          
          {/* Today */}
          <View style={styles.periodSection}>
            <View style={styles.periodHeader}>
              <Text style={[styles.periodTitle, theme.textSecondary]}>오늘</Text>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, theme.text]}>{stats.today.total.reps}<Text style={styles.statUnit}> 회</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>총 횟수</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#FF4500' }]}>{stats.today.total.calories}<Text style={styles.statUnit}> kcal</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>칼로리</Text>
              </View>
            </View>
            <View style={styles.breakdownRow}>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>스쿼트 {stats.today.squat.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>푸시업 {stats.today.pushup.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>런지 {stats.today.lunge.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>윗몸 {stats.today.situp.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>팔벌려 {stats.today.jumpingjack.reps}</Text></View>
            </View>
          </View>
          
          <View style={[styles.cardDivider, { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }]} />

          {/* This Week */}
          <View style={styles.periodSection}>
            <View style={styles.periodHeader}>
              <Text style={[styles.periodTitle, theme.textSecondary]}>이번 주</Text>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, theme.text]}>{stats.week.total.reps}<Text style={styles.statUnit}> 회</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>총 횟수</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#FF9800' }]}>{stats.week.total.calories}<Text style={styles.statUnit}> kcal</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>칼로리</Text>
              </View>
            </View>
            <View style={styles.breakdownRow}>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>스쿼트 {stats.week.squat.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>푸시업 {stats.week.pushup.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>런지 {stats.week.lunge.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>윗몸 {stats.week.situp.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>팔벌려 {stats.week.jumpingjack.reps}</Text></View>
            </View>
          </View>

          <View style={[styles.cardDivider, { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }]} />

          {/* This Month */}
          <View style={styles.periodSection}>
            <View style={styles.periodHeader}>
              <Text style={[styles.periodTitle, theme.textSecondary]}>이번 달</Text>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, theme.text]}>{stats.month.total.reps}<Text style={styles.statUnit}> 회</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>총 횟수</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#00BFFF' }]}>{stats.month.total.calories}<Text style={styles.statUnit}> kcal</Text></Text>
                <Text style={[styles.statLabel, theme.textSecondary]}>칼로리</Text>
              </View>
            </View>
            <View style={styles.breakdownRow}>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>스쿼트 {stats.month.squat.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>푸시업 {stats.month.pushup.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>런지 {stats.month.lunge.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>윗몸 {stats.month.situp.reps}</Text></View>
              <View style={[styles.miniChip, theme.inputBackground]}><Text style={[styles.miniChipText, theme.textSecondary]}>팔벌려 {stats.month.jumpingjack.reps}</Text></View>
            </View>
          </View>
        </View>

        {/* Goal Routine Card */}
        <View style={[styles.card, theme.cardBackground]}>
          <Text style={[styles.cardTitle, theme.text]}>목표 루틴</Text>
          
          <View style={styles.routineRow}>
            <Text style={[styles.routineLabel, theme.textSecondary]}>추천 종목</Text>
            <Text style={[styles.routineValue, theme.text]}>스쿼트</Text>
          </View>
          <View style={styles.routineRow}>
            <Text style={[styles.routineLabel, theme.textSecondary]}>목표 세트</Text>
            <View style={[styles.routineInputBox, theme.inputBackground]}>
              <Text style={[theme.text, { fontWeight: 'bold' }]}>3 세트</Text>
            </View>
          </View>
          <View style={styles.routineRow}>
            <Text style={[styles.routineLabel, theme.textSecondary]}>세트당 횟수</Text>
            <View style={[styles.routineInputBox, theme.inputBackground]}>
              <Text style={[theme.text, { fontWeight: 'bold' }]}>20 회</Text>
            </View>
          </View>

          <View style={[styles.recommendAlert, theme.inputBackground]}>
            <Text style={[styles.recommendText, theme.text]}>추천 루틴: [스쿼트] 3세트 × 20개 진행 권장</Text>
          </View>
        </View>

      </ScrollView>

      {/* Profile Edit Modal */}
      <Modal visible={modalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, theme.cardBackground]}>
            <Text style={[styles.modalTitle, theme.text]}>신체 스펙 수정</Text>
            
            <Text style={[styles.label, theme.textSecondary]}>키 (cm)</Text>
            <TextInput 
              style={[styles.inputBox, theme.inputBackground, theme.text]} 
              keyboardType="numeric" 
              value={inputHeight} 
              onChangeText={setInputHeight} 
            />
            
            <Text style={[styles.label, theme.textSecondary]}>몸무게 (kg)</Text>
            <TextInput 
              style={[styles.inputBox, theme.inputBackground, theme.text]} 
              keyboardType="numeric" 
              value={inputWeight} 
              onChangeText={setInputWeight} 
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalCancel, theme.inputBackground]} onPress={() => setModalVisible(false)}>
                <Text style={theme.textSecondary}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalSave, { backgroundColor: isDarkMode ? '#CCFF00' : '#000000' }]} 
                onPress={saveProfile}
              >
                <Text style={[styles.modalSaveText, { color: isDarkMode ? '#000000' : '#FFFFFF' }]}>저장</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: Platform.OS === 'android' ? 25 : 0 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15 },
  headerLogo: { fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  headerIconButton: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  titleArea: { alignItems: 'flex-start', marginTop: 15, marginBottom: 20, paddingHorizontal: 4 },
  mainTitle: { fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
  subTitle: { fontSize: 14, color: '#8E8E93', marginTop: 4, fontWeight: '500' },
  startButton: {
    borderRadius: 30,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  startButtonText: { fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },
  card: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  cardTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },
  cardContent: { fontSize: 15, lineHeight: 22 },
  recommendationText: { fontStyle: 'italic', marginBottom: 15 },
  vodContainer: { marginTop: 10 },
  vodSectionTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5, marginBottom: 15 },
  vodScroll: { paddingRight: 20 },
  vodCard: { width: 240, height: 140, marginRight: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 5 },
  vodImage: { width: '100%', height: '100%', justifyContent: 'flex-end' },
  vodImageRadius: { borderRadius: 16 },
  vodOverlay: { backgroundColor: 'rgba(0,0,0,0.4)', borderBottomLeftRadius: 16, borderBottomRightRadius: 16, padding: 15, paddingTop: 25 },
  vodBadgeRow: { flexDirection: 'row', marginBottom: 6 },
  vodBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 6, overflow: 'hidden' },
  vodTitle: { color: '#FFF', fontSize: 15, fontWeight: '900', letterSpacing: -0.5 },
  editBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  editBadgeText: { fontSize: 12, fontWeight: '700' },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  specChip: { flex: 1, marginHorizontal: 4, borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
  specChipLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  specChipValue: { fontSize: 16, fontWeight: '800' },
  periodSection: { marginVertical: 5 },
  periodHeader: { marginBottom: 12 },
  periodTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  statBox: { alignItems: 'center', flex: 1 },
  statLabel: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  statValue: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  statUnit: { fontSize: 14, fontWeight: '700' },
  breakdownRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 10, flexWrap: 'wrap', gap: 6 },
  miniChip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, marginHorizontal: 2, marginBottom: 6 },
  miniChipText: { fontSize: 11, fontWeight: '700' },
  cardDivider: { height: 1, marginVertical: 20 },
  routineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  routineLabel: { fontSize: 14, fontWeight: '600' },
  routineValue: { fontSize: 15, fontWeight: '800' },
  routineInputBox: { paddingHorizontal: 15, paddingVertical: 8, borderRadius: 12, minWidth: 70, alignItems: 'center' },
  recommendAlert: { borderRadius: 16, padding: 15, marginTop: 15 },
  recommendText: { fontSize: 12, fontWeight: '700', lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', borderRadius: 24, padding: 24, elevation: 5 },
  modalTitle: { fontSize: 18, fontWeight: '900', marginBottom: 20, textAlign: 'center', letterSpacing: 0.5 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' },
  inputBox: { height: 50, borderRadius: 12, paddingHorizontal: 15, marginBottom: 15, fontWeight: '600' },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15 },
  modalCancel: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: 20, marginRight: 10 },
  modalSave: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: 20 },
  modalSaveText: { fontWeight: '900' },

  dark: {
    background: { backgroundColor: '#000000' },
    text: { color: '#FFFFFF' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#1C1C1E' },
    inputBackground: { backgroundColor: '#2C2C2E' },
    iconButtonBackground: { backgroundColor: '#1C1C1E' },
  },
  light: {
    background: { backgroundColor: '#F2F2F7' },
    text: { color: '#000000' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#FFFFFF' },
    inputBackground: { backgroundColor: '#E5E5EA' },
    iconButtonBackground: { backgroundColor: '#FFFFFF' },
  }
});

export default DashboardScreen;
