import React, {useCallback, useEffect} from 'react';
import {Alert} from 'react-native';
import socketManager from '../../services/SocketManager';
import {useStream} from '../../context/StreamContext';
import {useNavigation} from '@react-navigation/native';
import {useSelector} from 'react-redux';
import DeviceInfo from 'react-native-device-info';

const InvitedAlertLive = () => {
  const {setLiveSubRoomName, setPlatformCode} = useStream();
  const navigation = useNavigation();
  const userData = useSelector(state => state.auth.userData);
  const userName = userData?.data?.username;

  const handleSendSubRoomInvitation = useCallback(
    async ({
      roomName,
      from,
      seatNumber,
      senderName,
      tcType,
      eventTime,
      scheduleDate,
      mainRoom,
      host,
      contentId,
      browserId,
      nativeId,
      receiverUserId,
    }) => {
      console.log(
        roomName,
        from,
        seatNumber,
        senderName,
        tcType,
        eventTime,
        scheduleDate,
        mainRoom,
        host,
        contentId,
        receiverUserId,
      );

      const DeviceId = await DeviceInfo.getUniqueId();

      Alert.alert(
        'Sub-room Invitation',
        `You have been invited to join sub-room: ${roomName} by ${senderName}: ${from}`,
        [
          {
            text: 'Reject',
            style: 'cancel',
          },
          {
            text: 'Accept',
            onPress: () => {
              socketManager.onJoinSubRoom(
                roomName,
                seatNumber,
                mainRoom,
                browserId,
                nativeId,
                userName,
                DeviceId,
              );
              setLiveSubRoomName(roomName);
              setPlatformCode(false);
              navigation.navigate('SingleRoom', {
                tcType,
                eventTime,
                scheduleDate,
                audio: false,
                flip: false,
                mainRoom,
                host,
                contentId,
                artistUID: roomName,
                hostUID: false,
              });
            },
          },
        ],
        {cancelable: true},
      );
    },
    [userName, setLiveSubRoomName, setPlatformCode, navigation],
  );

  useEffect(() => {
    socketManager.onSendSubRoomInvitation(handleSendSubRoomInvitation);

    return () => {
      socketManager.socket.off(
        'sub-room-invitation',
        handleSendSubRoomInvitation,
      );
    };
  }, [handleSendSubRoomInvitation]);

  return null;
};

export default InvitedAlertLive;
