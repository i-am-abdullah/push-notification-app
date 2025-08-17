import React, { useState, useEffect, useRef } from 'react';
import { Text, View, StyleSheet, Platform, Alert, ScrollView, TouchableOpacity } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import messaging from '@react-native-firebase/messaging';

// Set notification handler for foreground notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const [expoPushToken, setExpoPushToken] = useState('');
  const [fcmToken, setFcmToken] = useState('');
  const [notification, setNotification] = useState(false);
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    // Request permissions and get tokens
    registerForPushNotificationsAsync();
    getFCMToken();

    // Foreground notification listener
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      console.log('Foreground notification received:', notification);
      setNotification(notification);
    });

    // Notification response listener (when user taps notification)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification response:', response);
    });

    // Firebase messaging listeners
    const unsubscribeOnMessage = messaging().onMessage(async remoteMessage => {
      console.log('FCM Foreground message:', remoteMessage);
      // Show local notification for FCM message in foreground
      await Notifications.scheduleNotificationAsync({
        content: {
          title: remoteMessage.notification?.title || 'FCM Notification',
          body: remoteMessage.notification?.body || 'You have a new message',
          data: remoteMessage.data,
        },
        trigger: null,
      });
    });

    // Background message handler
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      console.log('FCM Background message:', remoteMessage);
    });

    // Handle notification when app is opened from background/quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('App opened from notification:', remoteMessage);
        }
      });

    return () => {
      Notifications.removeNotificationSubscription(notificationListener.current);
      Notifications.removeNotificationSubscription(responseListener.current);
      unsubscribeOnMessage();
    };
  }, []);

  // Get FCM token
  const getFCMToken = async () => {
    try {
      await messaging().requestPermission();
      const token = await messaging().getToken();
      console.log('FCM Token:', token);
      setFcmToken(token);
    } catch (error) {
      console.log('Error getting FCM token:', error);
    }
  };

  // Register for push notifications
  async function registerForPushNotificationsAsync() {
    let token;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        alert('Failed to get push token for push notification!');
        return;
      }
      token = (await Notifications.getExpoPushTokenAsync()).data;
      console.log('Expo Push Token:', token);
    } else {
      alert('Must use physical device for Push Notifications');
    }

    setExpoPushToken(token);
    return token;
  }

  const copyToClipboard = (text, label) => {
    // In a real app, you'd use Clipboard from expo-clipboard
    Alert.alert(`${label} Token`, text, [
      { text: 'OK' }
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Text style={styles.title}>FCM Push Notifications</Text>
        
        <View style={styles.tokenContainer}>
          <Text style={styles.tokenLabel}>FCM Token (for server):</Text>
          <TouchableOpacity 
            style={styles.tokenBox}
            onPress={() => copyToClipboard(fcmToken, 'FCM')}
          >
            <Text style={styles.tokenText}>
              {fcmToken ? `${fcmToken.substring(0, 50)}...` : 'Loading...'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.tapHint}>Tap to see full token</Text>
        </View>

        <View style={styles.tokenContainer}>
          <Text style={styles.tokenLabel}>Expo Push Token:</Text>
          <TouchableOpacity 
            style={styles.tokenBox}
            onPress={() => copyToClipboard(expoPushToken, 'Expo')}
          >
            <Text style={styles.tokenText}>
              {expoPushToken ? `${expoPushToken.substring(0, 50)}...` : 'Loading...'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statusContainer}>
          <Text style={styles.statusTitle}>Notification Status:</Text>
          <Text style={styles.statusText}>
            {notification ? 'Last notification received!' : 'Waiting for notifications...'}
          </Text>
          {notification && (
            <View style={styles.notificationDetails}>
              <Text style={styles.notificationTitle}>
                Title: {notification.request?.content?.title}
              </Text>
              <Text style={styles.notificationBody}>
                Body: {notification.request?.content?.body}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
  },
  tokenContainer: {
    width: '100%',
    marginBottom: 20,
    padding: 15,
    backgroundColor: 'white',
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tokenLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  tokenBox: {
    backgroundColor: '#f0f0f0',
    padding: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  tokenText: {
    fontSize: 12,
    color: '#666',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  tapHint: {
    fontSize: 12,
    color: '#999',
    marginTop: 5,
    textAlign: 'center',
  },
  statusContainer: {
    width: '100%',
    padding: 15,
    backgroundColor: 'white',
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  statusText: {
    fontSize: 14,
    color: '#666',
  },
  notificationDetails: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#e8f5e8',
    borderRadius: 5,
  },
  notificationTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2d5a2d',
  },
  notificationBody: {
    fontSize: 14,
    color: '#2d5a2d',
    marginTop: 5,
  },
});