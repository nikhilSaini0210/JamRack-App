/**
 * @format
 */
import 'react-native-gesture-handler';
import {AppRegistry} from 'react-native';
import App from './App';
import messaging from '@react-native-firebase/messaging';
import {name as appName} from './app.json';
import notifee, {EventType} from '@notifee/react-native';

messaging().setBackgroundMessageHandler(async remoteMessage => {
  console.log(
    'Message handled in the background!',
    JSON.stringify(remoteMessage),
  );

  // if (remoteMessage.data) {
  //   if (remoteMessage.data.pressAction === 'true') {
  //     const {actions} = remoteMessage.data;
  //     const {title, body} = remoteMessage.notification || {};

  //     let parsedActions = [];
  //     if (actions) {
  //       try {
  //         const actionsArray = JSON.parse(actions);
  //         parsedActions = actionsArray.map(action => ({
  //           ...action,
  //           pressAction: {
  //             id: action.id,
  //             launchActivity: 'default',
  //           },
  //         }));
  //       } catch (error) {
  //         console.error('Error parsing actions:', error);
  //       }
  //     }
  //     console.log('parsedActions', parsedActions);

  //     await notifee.displayNotification({
  //       title: title || 'No Title',
  //       body: body || 'No Body',
  //       data: remoteMessage.data,
  //       android: {
  //         channelId: 'default',
  //         actions: parsedActions,
  //       },
  //       ios: {
  //         categoryId: 'action',
  //       },
  //     });
  //   }
  // }
});

notifee.onBackgroundEvent(async ({type, detail}) => {
  const {notification, pressAction} = detail;
  console.log('onBackgroundEvent', notification);
  if (type === EventType.ACTION_PRESS && pressAction.id === 'accept') {
    console.log('User pressed an action with the id: ', pressAction);

    await notifee.cancelNotification(notification.id);
  }

  if (type === EventType.ACTION_PRESS && pressAction.id === 'reject') {
    console.log('User pressed an action with the id: ', pressAction);
    await notifee.cancelNotification(notification.id);
  }
});

// function HeadlessCheck({isHeadless}) {
//   if (isHeadless) {
//     // App has been launched in the background by iOS, ignore
//     return null;
//   }

//   // Render the app component on foreground launch
//   // eslint-disable-next-line react/react-in-jsx-scope
//   return <App />;
// }

// AppRegistry.registerComponent(appName, () => HeadlessCheck);
AppRegistry.registerComponent(appName, () => App);

AppRegistry.registerHeadlessTask(
  'RNCallKeepBackgroundMessage',
  () =>
    async ({name, callUUID, handle}) => {
      console.log('RNCallKeepBackgroundMessage', {name, callUUID, handle});

      // Perform your background call handling logic here
      if (name === 'RNCallKeepPerformAnswerCallAction') {
        // Logic for answering the call
        console.log(`Answering call with UUID: ${callUUID}`);
      } else if (name === 'RNCallKeepPerformEndCallAction') {
        // Logic for ending the call
        console.log(`Ending call with UUID: ${callUUID}`);
      }

      // Ensure to resolve the promise
      return Promise.resolve();
    },
);
