import React, {useEffect} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import notifee, {AndroidImportance, EventType} from '@notifee/react-native';
import {getFcmToken} from '.';

const App = () => {
  useEffect(() => {
    getFcmToken(); //calling fcm token
  }, []);

  useEffect(() => {
    return notifee.onForegroundEvent(async ({type, detail}) => {
      if (
        type === EventType.ACTION_PRESS &&
        detail.pressAction.id === 'accept'
      ) {
        console.log('User pressed an action with the id: ', detail.pressAction);
        await notifee.cancelNotification(detail.notification.id);
      }

      if (
        type === EventType.ACTION_PRESS &&
        detail.pressAction.id === 'reject'
      ) {
        console.log('User pressed an action with the id: ', detail.pressAction);
        await notifee.cancelNotification(detail.notification.id);
      }
    });
  }, []);

  async function onTriggerHandlerAction() {
    await notifee.requestPermission();

    // Display a notification
    await notifee.displayNotification({
      title: 'Invitation',
      body: 'Invitation To Join The Event!',
      data: {},
      android: {
        channelId: 'default',
        actions: [
          {
            title: 'Reject',
            pressAction: {
              id: 'reject',
              launchActivity: 'default',
            },
          },
          {
            title: 'Accept',
            pressAction: {
              id: 'accept',
              launchActivity: 'default',
            },
          },
        ],
      },
      ios: {
        sound: 'default',
        channelId: 'default',
        actions: [
          {
            title: 'Reject',
            pressAction: {
              id: 'reject',
            },
          },
          {
            title: 'Accept',
            pressAction: {
              id: 'accept',
            },
          },
        ],
      },
    });
  }

  return (
    <View style={styles.body}>
      <TouchableOpacity style={styles.button} onPress={onTriggerHandlerAction}>
        <Text style={styles.btn_text}>Greet!</Text>
      </TouchableOpacity>
    </View>
  );
};

export default App;

const styles = StyleSheet.create({
  body: {
    backgroundColor: 'black',
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    width: 200,
    backgroundColor: 'hotpink',
    padding: 20,
    alignItems: 'center',
    borderRadius: 20,
  },
  btn_text: {
    fontSize: 20,
    color: 'white',
  },
});
