import {Alert, NativeModules, Platform, Text, View} from 'react-native';
import React, {useEffect, useCallback} from 'react';
import socketManager from '../../services/SocketManager';
import PastLiveStream from '../../Components/PasrLiveStream';
import PastSubRoomStream from '../../Components/PastSubRoomStream';
import {useStream} from '../../context/StreamContext';

const {ScreenSecureModule, ScreenShieldRN} = NativeModules;
import {InteractionManager} from 'react-native';

const PastRoom = ({route}) => {
  const {data, tcType, roomName} = route.params;
  console.log('roomName', roomName);

  const {isPastCreator, setPastStream, setSubRoomName} = useStream();

  useEffect(() => {
    setPastStream(data);
    if (roomName) {
      setSubRoomName(roomName);
    }
  }, [data, roomName, setPastStream, setSubRoomName]);

  const enableSecurepScreenRecording = async () => {
    try {
      InteractionManager.runAfterInteractions(async () => {
        await ScreenSecureModule.enableSecure();
        console.log('Screen recording secured.');
      });
    } catch (error) {
      console.error('Error enabling secure screen recording:', error);
    }
  };

  const disableSecureScreenRecording = async () => {
    try {
      await ScreenSecureModule.disableSecure();
      console.log('Screen recording unsecured.');
    } catch (error) {
      console.error('Error disabling secure screen recording:', error);
    }
  };

  useEffect(() => {
    if (Platform.OS === 'android') {
      enableSecurepScreenRecording();
    }

    return () => {
      if (Platform.OS === 'android') {
        disableSecureScreenRecording();
      }
    };
  }, []);

  return (
    <View>
      <PastLiveStream videoURLS={data} isPastCreator={isPastCreator} />
      <PastSubRoomStream tcType={tcType} />
    </View>
  );
};

export default PastRoom;
