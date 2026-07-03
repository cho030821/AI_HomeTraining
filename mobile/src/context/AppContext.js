import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [userId, setUserId] = useState('');
  const [backendIp, setBackendIp] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Load saved settings on startup
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedUserId = await AsyncStorage.getItem('userId');
        const savedBackendIp = await AsyncStorage.getItem('backendIp');
        const savedTheme = await AsyncStorage.getItem('isDarkMode');
        
        if (savedUserId) setUserId(savedUserId);
        if (savedBackendIp) setBackendIp(savedBackendIp);
        if (savedTheme !== null) setIsDarkMode(JSON.parse(savedTheme));
      } catch (error) {
        console.error('Failed to load settings', error);
      }
    };
    loadSettings();
  }, []);

  const saveSettings = async (newUserId, newBackendIp) => {
    try {
      await AsyncStorage.setItem('userId', newUserId);
      await AsyncStorage.setItem('backendIp', newBackendIp);
      setUserId(newUserId);
      setBackendIp(newBackendIp);
    } catch (error) {
      console.error('Failed to save settings', error);
    }
  };

  const toggleTheme = async () => {
    try {
      const newTheme = !isDarkMode;
      await AsyncStorage.setItem('isDarkMode', JSON.stringify(newTheme));
      setIsDarkMode(newTheme);
    } catch (error) {
      console.error('Failed to save theme', error);
    }
  };

  return (
    <AppContext.Provider value={{ userId, backendIp, isDarkMode, saveSettings, toggleTheme }}>
      {children}
    </AppContext.Provider>
  );
};
