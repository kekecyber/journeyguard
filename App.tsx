import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import type { RootStackParamList } from './src/navigation/types';
import { ensureGoogleConfigured } from './src/services/googleAuth';
import { registerUploadQueueBackgroundFetch } from './src/tasks/registerBackgroundTasks';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App(): React.ReactElement {
  useEffect(() => {
    ensureGoogleConfigured();
    void registerUploadQueueBackgroundFetch();
  }, []);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <NavigationContainer>
        <StatusBar style="light" />
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: '#0f1419' },
            headerTintColor: '#e8f0e6',
            contentStyle: { backgroundColor: '#0f1419' },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
