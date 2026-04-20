import React, {useEffect, useRef, useState} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {AuthStack} from './AuthStack';
import {MainStack} from './MainStack';
import SplashScreen from '../Screens/Onboarding/SplashScreen';
import {useSelector} from 'react-redux';
import NetInfo from '@react-native-community/netinfo';
import InternetModal from '../components/InternetModal';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import NavigationService from './NavigationService';
import {StreamProvider} from '../Screens/MainStack/LiveStreaming/context/StreamContext';
import InvitedAlert from '../Screens/MainStack/LiveStreaming/Components/Modals/InvitedAlert';
import InvitedAlertLive from '../Screens/MainStack/LiveStreaming/Components/Modals/InvitedAlertLive';
import socketManager from '../Screens/MainStack/LiveStreaming/services/SocketManager';
import {AppState} from 'react-native';
import {Socket} from 'socket.io-client';
import DeviceInfo from 'react-native-device-info';
import NoInternet from '../components/NoInternet';
import DetectSlowInternet from '../components/DetectSlowInternet';
export default function Routes() {
  const appState = useRef(AppState.currentState);
  const userData = useSelector(state => state.auth.userData);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [mySocketId, setMySocketId] = useState(null);
  useEffect(() => {
    setTimeout(() => {
      setIsLoading(false);
    }, 2000);
  }, []);

  // useEffect(() => {
  //   const unsubscribe = NetInfo.addEventListener(state => {
  //     console.log('state', state);

  //     const offline = !(state.isConnected && state.isInternetReachable);
  //     setIsConnected(offline);
  //     if (state.isConnected && state.isInternetReachable) {
  //       console.log('Network and internet are back online.');
  //       if (!socketManager.isConnected()) {
  //         console.log('Reconnecting socket...');
  //         socketManager.reconnectSocket();
  //       }
  //     } else {
  //       setIsConnected(true);
  //       console.log('Network or internet is not reachable.');
  //     }
  //   });

  //   return () => {
  //     unsubscribe();
  //   };
  // }, []);

  // useEffect(() => {
  //   // Event listener for app state changes
  //   const subscription = AppState.addEventListener('change', nextAppState => {
  //     if (
  //       appState.current.match(/inactive|background/) &&
  //       nextAppState === 'active'
  //     ) {
  //       // Handle transition to the active state
  //       if (!socketManager.isConnected()) {
  //         console.log('Reconnecting socket...');
  //         socketManager.reconnectSocket();
  //       }
  //     }

  //     // Handle transition to background (optional logic can go here)
  //     if (nextAppState === 'background') {
  //       console.log('background');
  //     }

  //     // Update the current app state
  //     appState.current = nextAppState;
  //   });

  //   return () => {
  //     // Clean up on unmount

  //     socketManager.disconnectSocket();
  //     subscription.remove(); // Remove AppState listener
  //   };
  // }, []); // No dependencies required here

  useEffect(() => {
    (async () => {
      const DeviceId = await DeviceInfo.getUniqueId();
      if (userData !== undefined && DeviceId !== undefined) {
        socketManager.initialConnection(userData?.data?._id, DeviceId);
      }
    })();
  }, [userData]);
  return (
    <SafeAreaProvider>
      {/* <StreamProvider> */}
      {/* <NavigationContainer
        ref={ref => NavigationService.setTopLevelNavigator(ref)}> */}
      {isLoading ? (
        <SplashScreen />
      ) : (
        // <>{userData?.tokens ? <MainStack /> : <AuthStack />}</>
        <>
          <MainStack />
          <InvitedAlert />
          <InvitedAlertLive />
          <DetectSlowInternet />
          {/* <NoInternet /> */}
        </>
      )}
      {/* {isConnected && <InternetModal />} */}
      {/* </NavigationContainer> */}
      {/* </StreamProvider> */}
    </SafeAreaProvider>
  );
}
