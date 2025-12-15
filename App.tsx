import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Book, BookOpen, Bot, Headphones, User } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { colors } from './src/theme';

// Context Providers
import { ContentProvider } from './src/context/ContentContext';
import { MetricsProvider } from './src/context/MetricsContext';
import { LessonSettingsProvider } from './src/context/LessonSettingsContext';

// Screens
import VocabularyScreen from './src/screens/VocabularyScreen';
import GrammarScreen from './src/screens/GrammarScreen';
import AITutorScreen from './src/screens/AITutorScreen';
import StoriesScreen from './src/screens/StoriesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PracticeScreen from './src/screens/PracticeScreen';
import LessonScreen from './src/screens/LessonScreen';
import StoryPlayerScreen from './src/screens/StoryPlayerScreen';
import TutorLessonScreen from './src/screens/TutorLessonScreen';
import { WritingPracticeScreen } from './src/screens/WritingPracticeScreen';
import { SpeechPracticeScreen } from './src/screens/SpeechPracticeScreen';

// API Configuration
// Always use production backend for mobile app (localhost doesn't work on devices)
const API_BASE_URL = 'https://hanzimaster-backend-v2.isak-parild.workers.dev/v1';

// User ID storage key
const USER_ID_KEY = 'hanzimaster_user_id';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

/**
 * Get or create a device-local user ID.
 * In production, this would be replaced with real auth.
 */
async function getOrCreateUserId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(USER_ID_KEY);
    if (existing) return existing;
    
    // Create new anonymous user ID
    const newId = `anon_${Crypto.randomUUID()}`;
    await AsyncStorage.setItem(USER_ID_KEY, newId);
    console.log('[App] Created new user ID:', newId);
    return newId;
  } catch (err) {
    console.error('[App] Failed to get/create user ID:', err);
    return `anon_fallback_${Date.now()}`;
  }
}

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          height: 80,
          paddingBottom: 20,
          paddingTop: 10,
          borderTopWidth: 0,
          elevation: 10,
          shadowColor: '#000',
          shadowOpacity: 0.1,
          shadowRadius: 20,
          backgroundColor: 'white',
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '500',
        },
      }}
    >
      <Tab.Screen 
        name="Vocabulary" 
        component={VocabularyScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Book size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Learn" 
        component={GrammarScreen}
        options={{
          tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Tutor" 
        component={AITutorScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Bot size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Stories" 
        component={StoriesScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Headphones size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Profile" 
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const [userId, setUserId] = useState<string | undefined>(undefined);
  
  // Initialize user ID on mount
  useEffect(() => {
    getOrCreateUserId().then(setUserId);
  }, []);

  return (
    <SafeAreaProvider>
      <LessonSettingsProvider>
      <MetricsProvider 
        userId={userId}
        apiBaseUrl={API_BASE_URL}
        authToken={userId}
        enabled={true}
        debug={__DEV__}
      >
      <ContentProvider apiBaseUrl={API_BASE_URL}>
        <View style={{ flex: 1 }}>
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name="Main" component={TabNavigator} />
              <Stack.Screen 
                name="Practice" 
                component={PracticeScreen} 
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom'
                }}
              />
              <Stack.Screen 
                name="Lesson" 
                component={LessonScreen} 
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_right'
                }}
              />
                <Stack.Screen 
                  name="StoryPlayer" 
                  component={StoryPlayerScreen} 
                  options={{
                    presentation: 'fullScreenModal',
                    animation: 'slide_from_right'
                  }}
                />
                <Stack.Screen 
                  name="TutorLesson" 
                  component={TutorLessonScreen} 
                  options={{
                    presentation: 'fullScreenModal',
                    animation: 'slide_from_bottom'
                  }}
                />
              <Stack.Screen 
                name="WritingPractice" 
                component={WritingPracticeScreen} 
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom'
                }}
              />
              <Stack.Screen 
                name="SpeechPractice" 
                component={SpeechPracticeScreen} 
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom'
                }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </ContentProvider>
      </MetricsProvider>
      </LessonSettingsProvider>
    </SafeAreaProvider>
  );
}
