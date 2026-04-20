import {
  Linking,
  NativeModules,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useState} from 'react';
import {textScale} from './src/styles/responsiveSize';
import fontFamily from './src/styles/fontFamily';
import colors from './src/styles/colors';
import WrapperContainer from './src/components/WrapperContainer';
import {Provider} from 'react-redux';
import store from './src/redux/store';
import FlashMessage from 'react-native-flash-message';
import Routes from './src/Navigations/Routes';
import {getFcmToken, registerListenerWithFCM} from './src/utils/fcmHelper';
import {getData} from './src/utils/helperFunctions';
import {saveUserData, saveUserToken} from './src/redux/reducers/auth';
import notifee, {EventType} from '@notifee/react-native';
import {fetchUser} from './src/redux/reducers/UserSlice';
import {StripeProvider, useStripe} from '@stripe/stripe-react-native';
import {
  StreamProvider,
  useStream,
} from './src/Screens/MainStack/LiveStreaming/context/StreamContext';
import crashlytics from '@react-native-firebase/crashlytics';
import {STRIPE_PUBLISHABLE_KEY} from '@env';
import {withIAPContext} from 'react-native-iap';
import socketManager from './src/Screens/MainStack/LiveStreaming/services/SocketManager';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import NavigationService from './src/Navigations/NavigationService';
const {ScreenShieldRN} = NativeModules;

import {LogBox} from 'react-native';
import NoInternet from './src/components/NoInternet';

// Ignore specific warning
LogBox.ignoreLogs(['new NativeEventEmitter']);

const IndexProvider = () => {
  const navigation = useNavigation();
  const {setPlatformCode, setLiveSubRoomName} = useStream();
  useEffect(() => {
    getFcmToken(); //calling fcm token
    initUser();
    initUserToken();
  }, []);

  useEffect(() => {
    const unsubscribe = registerListenerWithFCM(); //listener for fcm token
    return unsubscribe;
  }, []);

  const initUser = async () => {
    try {
      let data = await getData('userData');
      // console.log('data', data);
      if (!!data) {
        store.dispatch(saveUserData(JSON.parse(data)));
        store.dispatch(fetchUser(JSON.parse(data)));
      }
    } catch (error) {
      // console.log('no data found');
    }
  };

  const initUserToken = async () => {
    try {
      let data = await getData('userToken');
      // console.log('data', data);
      if (!!data) {
        store.dispatch(saveUserToken(JSON.parse(data)));
      }
    } catch (error) {
      // console.log('no data found');
    }
  };

  const {handleURLCallback} = useStripe();

  const handleDeepLink = useCallback(
    async url => {
      if (url) {
        const stripeHandled = await handleURLCallback(url);
        if (stripeHandled) {
          // This was a Stripe URL - you can return or add extra handling here as you see fit
        } else {
          // This was NOT a Stripe URL – handle as you normally would
        }
      }
    },
    [handleURLCallback],
  );

  useEffect(() => {
    const getUrlAsync = async () => {
      const initialUrl = await Linking.getInitialURL();
      handleDeepLink(initialUrl);
    };

    getUrlAsync();

    const deepLinkListener = Linking.addEventListener('url', event => {
      handleDeepLink(event.url);
    });

    return () => deepLinkListener.remove();
  }, [handleDeepLink]);

  useEffect(() => {
    crashlytics().log('App mounted.');
  }, []);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      ScreenShieldRN.protectScreenRecording();
    }
  }, []);

  // useEffect(() => {
  //   const initializeNotifications = async () => {
  //     // Register notification categories
  //     await notifee.setNotificationCategories([
  //       {
  //         id: 'action',
  //         actions: [
  //           {
  //             id: 'accept',
  //             title: 'Accept',
  //             pressAction: {
  //               id: 'accept',
  //             },
  //           },
  //           {
  //             id: 'reject',
  //             title: 'Reject',
  //             pressAction: {
  //               id: 'reject',
  //             },
  //           },
  //         ],
  //       },
  //     ]);
  //     console.log('Notification categories registered');
  //   };

  //   initializeNotifications();
  // }, []);

  useEffect(() => {
    return notifee.onForegroundEvent(async ({type, detail}) => {
      const {notification, pressAction} = detail;
      console.log('pressAction', pressAction);

      console.log('onForegroundEvent', notification);
    });
  }, [navigation, setLiveSubRoomName, setPlatformCode]);

  return (
    <StripeProvider
      publishableKey={STRIPE_PUBLISHABLE_KEY}
      urlScheme="jamRack://stripe-redirect">
      <Routes />

      <FlashMessage
        position={'bottom'}
        titleStyle={{
          fontFamily: fontFamily.semiBold,
          fontSize: textScale(16),
          textAlign: 'center',
        }}
      />
    </StripeProvider>
  );
};
const App = () => {
  useEffect(() => {
    console.log('mount it!');

    return function cleanup() {
      socketManager.disconnect();
    };
  }, []);
  return (
    <Provider store={store}>
      <StreamProvider>
        <NavigationContainer
          ref={ref => NavigationService.setTopLevelNavigator(ref)}>
          <IndexProvider />
        </NavigationContainer>
      </StreamProvider>
    </Provider>
  );
};

export default withIAPContext(App);

const styles = StyleSheet.create({});
