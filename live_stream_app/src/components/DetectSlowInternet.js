import React, {useEffect} from 'react';
import {Alert} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import socketManager from '../Screens/MainStack/LiveStreaming/services/SocketManager';

const DetectSlowInternet = () => {
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      // console.log('Connection type:', state.type);
      // console.log('Is connected?', state.isConnected);
      // console.log('Is internet reachable?', state.isInternetReachable);

      if (!state.isConnected && !state.isInternetReachable) {
        socketManager.disconnectSocket();
      }

      if (state.isConnected && state.isInternetReachable) {
        if (!socketManager.isConnected()) {
          socketManager.reconnectSocket();
        }
      }

      if (state.type === 'cellular' && state.details?.cellularGeneration) {
        console.log('cellularGeneration:', state.details.cellularGeneration);

        if (['2g', '3g'].includes(state.details.cellularGeneration)) {
          console.log(
            'Slow connection detected:',
            state.details.cellularGeneration,
          );
          handleSlowConnection(state.details.cellularGeneration);
        }
      }

      if (
        state.type === 'wifi' &&
        !state.isConnected &&
        !state.isInternetReachable
      ) {
        console.log('Weak WiFi connection detected');
        handleSlowConnection('WiFi');
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSlowConnection = connectionType => {
    // if (connectionType !== 'none') {
    //   Alert.alert(
    //     'Slow Connection Detected',
    //     'Slow Connection Detected. Check your Connection and Try Again',
    //     [{text: 'OK'}],
    //   );
    // } else {
    //   Alert.alert(
    //     'No Connection Detected',
    //     'No Connection Detected. Check your Connection and Try Again',
    //     [{text: 'OK'}],
    //   );
    // }
  };

  return null;
};

export default DetectSlowInternet;
