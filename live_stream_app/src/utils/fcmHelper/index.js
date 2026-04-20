import notifee, {AndroidImportance, EventType} from '@notifee/react-native';
import messaging from '@react-native-firebase/messaging';
import {PERMISSIONS, request} from 'react-native-permissions';
import {userTokenAuth} from '../../redux/actions/auth';
import store from '../../redux/store';
import {saveUserToken} from '../../redux/reducers/auth';
import NavigationService from '../../Navigations/NavigationService';
import socketManager from '../../Screens/MainStack/LiveStreaming/services/SocketManager';
import DeviceInfo from 'react-native-device-info';

export const getFcmToken = async () => {
  let token = null;
  await checkApplicationNotificationPermission();
  await registerAppWithFCM();
  try {
    token = await messaging().getToken();
    console.log('getFcmToken-->', token);
    userTokenAuth(token);
    store.dispatch(saveUserToken(token));
  } catch (error) {
    console.log('getFcmToken Device Token error ', error);
  }
  return token;
};

//method was called on  user register with firebase FCM for notification
export async function registerAppWithFCM() {
  // console.log(
  //   'registerAppWithFCM status',
  //   messaging().isDeviceRegisteredForRemoteMessages,
  // );
  if (!messaging().isDeviceRegisteredForRemoteMessages) {
    await messaging()
      .registerDeviceForRemoteMessages()
      .then(status => {
        console.log('registerDeviceForRemoteMessages status', status);
      })
      .catch(error => {
        console.log('registerDeviceForRemoteMessages error ', error);
      });
  }
}

//method was called on un register the user from firebase for stoping receiving notifications
export async function unRegisterAppWithFCM() {
  console.log(
    'unRegisterAppWithFCM status',
    messaging().isDeviceRegisteredForRemoteMessages,
  );

  if (messaging().isDeviceRegisteredForRemoteMessages) {
    await messaging()
      .unregisterDeviceForRemoteMessages()
      .then(status => {
        console.log('unregisterDeviceForRemoteMessages status', status);
      })
      .catch(error => {
        console.log('unregisterDeviceForRemoteMessages error ', error);
      });
  }
  await messaging().deleteToken();
  console.log(
    'unRegisterAppWithFCM status',
    messaging().isDeviceRegisteredForRemoteMessages,
  );
}

export const checkApplicationNotificationPermission = async () => {
  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (enabled) {
    // console.log('Authorization status:', authStatus);
  }
  request(PERMISSIONS.ANDROID.POST_NOTIFICATIONS)
    .then(result => {
      // console.log('POST_NOTIFICATIONS status:', result);
    })
    .catch(error => {
      console.log('POST_NOTIFICATIONS error ', error);
    });
};

//method was called to listener events from firebase for notification triger
export function registerListenerWithFCM() {
  const unsubscribe = messaging().onMessage(async remoteMessage => {
    console.log('onMessage Received : ', JSON.stringify(remoteMessage));
    if (
      remoteMessage?.notification?.title &&
      remoteMessage?.notification?.body
    ) {
      onDisplayNotification(
        remoteMessage.notification?.title,
        remoteMessage.notification?.body,
        remoteMessage?.data,
      );
    }
  });
  notifee.onForegroundEvent(async ({type, detail}) => {
    const {notification, pressAction} = detail;
    switch (type) {
      case EventType.DISMISSED:
        console.log('User dismissed notification', detail.notification);
        break;
      case EventType.PRESS:
        console.log('User pressed notification', detail.notification);

        let pastEventValue = notification?.data?.pastEvent;

        const DeviceId = await DeviceInfo.getUniqueId();
        setTimeout(() => {
          if (pastEventValue !== true) {
            // Handle current event

            socketManager.onJoinSubRoom(
              notification?.data?.roomName,
              parseInt(notification?.data?.seatNumber, 10),
              notification?.data?.mainRoom,
              notification?.data?.browserId === ''
                ? null
                : notification?.data?.browserId,
              notification?.data?.nativeId,
              notification?.data?.senderName,
              DeviceId,
            );
            NavigationService.navigate('SingleRoom', {
              tcType: parseInt(notification?.data?.tcType, 10),
              eventTime: notification?.data?.eventTime,
              scheduleDate: notification?.data?.scheduleDate,
              audio: false,
              flip: false,
              mainRoom: notification?.data?.mainRoom,
              host: notification?.data?.host === 'true',
              contentId: notification?.data?.contentId,
              artistUID: notification?.data?.roomName,
              hostUID: false,
            });
          } else {
            // const parsedArray = remoteMessage?.data?.pastStream;
            // const parsedPastStream = parsedArray ? JSON.parse(parsedArray) : [];
            // socketManager.onJoinPastSubRoom(
            //   remoteMessage?.data?.subRoomName,
            //   parseInt(remoteMessage?.data?.seatNumber, 10),
            //   remoteMessage?.data?.senderName,
            //   remoteMessage?.data?.creatorUserId === ''
            //     ? null
            //     : remoteMessage?.data?.creatorUserId,
            //   remoteMessage?.data?.creatorSocketId === ''
            //     ? null
            //     : remoteMessage?.data?.creatorSocketId,
            // );
            // NavigationService.navigate('pastStream', {
            //   data: parsedPastStream,
            //   tcType: parseInt(remoteMessage?.data?.tcType, 10),
            //   roomName: remoteMessage?.data?.subRoomName,
            // });
          }
        }, 2000);

        break;
    }
  });

  // messaging().onNotificationOpenedApp(async remoteMessage => {
  //   console.log(
  //     'onNotificationOpenedApp Received',
  //     JSON.stringify(remoteMessage),
  //   );
  //   // if (remoteMessage?.data?.clickAction) {
  //   //   onNotificationClickActionHandling(remoteMessage.data.clickAction);
  //   // }
  // });

  messaging().onNotificationOpenedApp(async remoteMessage => {
    console.log(
      'Notification caused app to open from background state:',
      remoteMessage,
    );
    let pastEventValue = JSON.parse(remoteMessage?.data?.pastEvent);

    const DeviceId = await DeviceInfo.getUniqueId();

    setTimeout(() => {
      if (pastEventValue != true) {
        // Handle current event

        socketManager.onJoinSubRoom(
          remoteMessage?.data?.roomName,
          parseInt(remoteMessage?.data?.seatNumber, 10),
          remoteMessage?.data?.mainRoom,
          remoteMessage?.data?.browserId === ''
            ? null
            : remoteMessage?.data?.browserId,
          remoteMessage?.data?.nativeId,
          remoteMessage?.data?.senderName,
          DeviceId,
        );
        NavigationService.navigate('SingleRoom', {
          tcType: parseInt(remoteMessage?.data?.tcType, 10),
          eventTime: remoteMessage?.data?.eventTime,
          scheduleDate: remoteMessage?.data?.scheduleDate,
          audio: false,
          flip: false,
          mainRoom: remoteMessage?.data?.mainRoom,
          host: remoteMessage?.data?.host === 'true',
          contentId: remoteMessage?.data?.contentId,
          artistUID: remoteMessage?.data?.roomName,
          hostUID: false,
        });
      } else {
        // const parsedArray = remoteMessage?.data?.pastStream;
        // const parsedPastStream = parsedArray ? JSON.parse(parsedArray) : [];
        // socketManager.onJoinPastSubRoom(
        //   remoteMessage?.data?.subRoomName,
        //   parseInt(remoteMessage?.data?.seatNumber, 10),
        //   remoteMessage?.data?.senderName,
        //   remoteMessage?.data?.creatorUserId === ''
        //     ? null
        //     : remoteMessage?.data?.creatorUserId,
        //   remoteMessage?.data?.creatorSocketId === ''
        //     ? null
        //     : remoteMessage?.data?.creatorSocketId,
        // );
        // NavigationService.navigate('pastStream', {
        //   data: parsedPastStream,
        //   tcType: parseInt(remoteMessage?.data?.tcType, 10),
        //   roomName: remoteMessage?.data?.subRoomName,
        // });
      }
    }, 2000);
  });
  // Check whether an initial notification is available
  messaging()
    .getInitialNotification()
    .then(async remoteMessage => {
      if (remoteMessage) {
        console.log(
          'Notification caused app to open from quit state:',
          remoteMessage,
        );

        let pastEventValue = JSON.parse(remoteMessage?.data?.pastEvent);

        const DeviceId = await DeviceInfo.getUniqueId();

        setTimeout(() => {
          if (pastEventValue != true) {
            // Handle current event

            socketManager.onJoinSubRoom(
              remoteMessage?.data?.roomName,
              parseInt(remoteMessage?.data?.seatNumber, 10),
              remoteMessage?.data?.mainRoom,
              remoteMessage?.data?.browserId === ''
                ? null
                : remoteMessage?.data?.browserId,
              remoteMessage?.data?.nativeId,
              remoteMessage?.data?.senderName,
              DeviceId,
            );
            NavigationService.navigate('SingleRoom', {
              tcType: parseInt(remoteMessage?.data?.tcType, 10),
              eventTime: remoteMessage?.data?.eventTime,
              scheduleDate: remoteMessage?.data?.scheduleDate,
              audio: false,
              flip: false,
              mainRoom: remoteMessage?.data?.mainRoom,
              host: remoteMessage?.data?.host === 'true',
              contentId: remoteMessage?.data?.contentId,
              artistUID: remoteMessage?.data?.roomName,
              hostUID: false,
            });
          } else {
            // const parsedArray = remoteMessage?.data?.pastStream;
            // const parsedPastStream = parsedArray ? JSON.parse(parsedArray) : [];
            // socketManager.onJoinPastSubRoom(
            //   remoteMessage?.data?.subRoomName,
            //   parseInt(remoteMessage?.data?.seatNumber, 10),
            //   remoteMessage?.data?.senderName,
            //   remoteMessage?.data?.creatorUserId === ''
            //     ? null
            //     : remoteMessage?.data?.creatorUserId,
            //   remoteMessage?.data?.creatorSocketId === ''
            //     ? null
            //     : remoteMessage?.data?.creatorSocketId,
            // );
            // NavigationService.navigate('pastStream', {
            //   data: parsedPastStream,
            //   tcType: parseInt(remoteMessage?.data?.tcType, 10),
            //   roomName: remoteMessage?.data?.subRoomName,
            // });
          }
        }, 2000);
      }
    });

  return unsubscribe;
}

//method was called to display notification
async function onDisplayNotification(title, body, data) {
  console.log('onDisplayNotification Adnan: ', JSON.stringify(data));

  // Request permissions (required for iOS)
  await notifee.requestPermission();
  // Create a channel (required for Android)

  const channelId = await notifee.createChannel({
    id: 'default',
    name: 'Default Channel',
    sound: 'default',
    importance: AndroidImportance.HIGH,
  });

  // Display a notification

  // if (data.pressAction !== 'true') {
  await notifee.displayNotification({
    title: title,
    body: body,
    data: data,
    android: {
      channelId,
      importance: AndroidImportance.HIGH,
      pressAction: {
        id: 'default',
        launchActivity: 'default',
      },
    },
    ios: {
      sound: 'default',
    },
  });
  // }
  // else {
  //   await notifee.displayNotification({
  //     title: title,
  //     body: body,
  //     data: data,
  //     android: {
  //       channelId,
  //       importance: AndroidImportance.HIGH,
  //       pressAction: {
  //         id: 'default',
  //         launchActivity: 'default',
  //       },
  //       actions: [
  //         {
  //           title: 'Reject',
  //           pressAction: {
  //             id: 'reject',
  //             // launchActivity: 'default', // Ensures app opens
  //           },
  //         },

  //         {
  //           title: 'Accept',
  //           pressAction: {
  //             id: 'accept',
  //             launchActivity: 'default', // Ensures app opens
  //           },
  //         },
  //       ],
  //     },
  //     ios: {
  //       categoryId: 'action',
  //     },
  //   });
  // }
}

export async function onTriggerHandlerAction() {
  await notifee.requestPermission();

  // Display a notification
  await notifee.displayNotification({
    title: 'Invitation',
    body: 'Invitation To Join The Event!',
    data: {},
    android: {
      channelId: 'default',
      pressAction: {
        id: 'default',
        launchActivity: 'default',
      },
      actions: [
        {
          title: 'Reject',
          pressAction: {
            id: 'reject',
            // launchActivity: 'default', // Ensures app opens
          },
        },

        {
          title: 'Accept',
          pressAction: {
            id: 'accept',
            launchActivity: 'default', // Ensures app opens
          },
        },
      ],
    },
    ios: {
      categoryId: 'action',
    },
  });
}
