import React, {useEffect, useState} from 'react';
import {
  Alert,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import socketManager from '../Screens/MainStack/LiveStreaming/services/SocketManager';
import NetworkIcon from 'react-native-vector-icons/Feather';
import colors from '../styles/colors';
import {moderateScale, textScale} from '../styles/responsiveSize';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

const NoInternet = ({overLy = false}) => {
  const insets = useSafeAreaInsets();
  const [signalStatus, setSignalStatus] = useState({
    text: 'Checking connection...',
    color: colors.gray7,
    icon: 'wifi-off',
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable) {
        if (!socketManager.isConnected()) {
          socketManager.reconnectSocket();
        }
      }

      if (!state.isConnected && !state.isInternetReachable) {
        socketManager.disconnectSocket();
        handleSignalChange('No Connection', colors.redColor, 'wifi-off');
      } else if (
        state.type === 'cellular' &&
        ['2g', '3g'].includes(state.details?.cellularGeneration)
      ) {
        handleSignalChange('Slow Connection', colors.orange, 'wifi');
      } else if (state.type === 'wifi' && state.isConnected) {
        handleSignalChange('Connected (WiFi)', colors.green, 'wifi');
      } else if (state.type === 'cellular' && state.isConnected) {
        handleSignalChange('Connected (Cellular)', colors.blueLight, 'wifi');
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSignalChange = (text, color, icon) => {
    setSignalStatus({text, color, icon});
  };

  return (
    <View
      style={[
        overLy
          ? [
              styles.containermg,
              Platform.OS === 'ios' && {marginTop: insets.top},
            ]
          : styles.container,
      ]}>
      <View style={styles.semiContainer}>
        <Text style={[styles.txtStyle]}>{signalStatus.text}</Text>
        <NetworkIcon
          color={signalStatus.color}
          size={16}
          name={signalStatus.icon}
        />
      </View>
    </View>
  );
};

export default NoInternet;

const styles = StyleSheet.create({
  txtStyle: {
    color: colors.gray7,
    fontSize: textScale(10),
  },
  semiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  container: {
    paddingTop: moderateScale(8),
    left: moderateScale(12),
  },
  containermg: {
    position: 'absolute',
    left: moderateScale(12),
    top: moderateScale(12),
    zIndex: 10,
  },
});
