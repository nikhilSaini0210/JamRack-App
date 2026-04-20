import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React, {useCallback, useState} from 'react';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LocalStreamView from './LocalStreamView';
import RemoteStreamView from './RemoteStreamView';
import socketManager from '../../services/SocketManager';
import webRTCManagerLive from '../../services/WebRTCManagerLive';
import InCallManager from 'react-native-incall-manager';
import RNRestart from 'react-native-restart';
import DeviceInfo from 'react-native-device-info';
import {useStream} from '../../context/StreamContext';

const OccupiedSeats = ({
  userAtSeat,
  seatNo,
  currentUser,
  currentUserId,
  remoteStreams,
  localStream,
  mainRoomUsers,
  loadingSubRoom,
}) => {
  const {liveMainRoomName} = useStream();

  const isCurrentUser = userAtSeat.userSocketId === currentUserId;
  const isVideo = currentUser?.isVideo;
  const isAudio = currentUser?.isAudio;
  const isStreamStarted = currentUser?.isStreamStarted;
  const currentUserIsHost = currentUser?.isCreator;
  const showRemoveButton = currentUserIsHost && !isCurrentUser;
  const showLeaveButton =
    isCurrentUser || (currentUserIsHost && !isCurrentUser);

  const userStreamStart = userAtSeat?.isStreamStarted;

  const onStreamStart = useCallback(async () => {
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (isCurrentUser && currentUser?.roomName && currentUser?.userSocketId) {
      socketManager.onStartStream(
        currentUser.roomName,
        currentUser.userSocketId,
        true,
        true,
        true,
        currentUser.seatNumber,
      );
    }
  }, [
    isCurrentUser,
    currentUser?.roomName,
    currentUser?.userSocketId,
    currentUser?.seatNumber,
  ]);

  const handleToggleAudio = useCallback(() => {
    if (isCurrentUser) {
      socketManager.onToggleAudio(
        currentUser.roomName,
        currentUser.userSocketId,
        !isAudio,
        currentUser.seatNumber,
      );
    }
  }, [currentUser, isAudio, isCurrentUser]);

  // const handleToggleVideo = useCallback(() => {
  //   if (isCurrentUser) {
  //     socketManager.onToggleVideo(
  //       currentUser.roomName,
  //       currentUser.userSocketId,
  //       !isVideo,
  //       currentUser.seatNumber,
  //     );
  //   }
  // }, [currentUser, isVideo, isCurrentUser]);

  // const onSwitchCamera = useCallback(() => {
  //   if (isCurrentUser && isVideo) {
  //     socketManager.onSwitchCamera(
  //       currentUser.roomName,
  //       currentUser.userSocketId,
  //       currentUser.seatNumber,
  //     );
  //   }
  // }, [isCurrentUser, isVideo, currentUser]);

  const removePeerCon = useCallback(
    async sId => {
      const mainUserData = mainRoomUsers.find(
        user => user.userSocketId === sId,
      );

      if (remoteStreams && mainUserData) {
        await webRTCManagerLive.userDisconnectOnPressBack(
          mainUserData?.mainRoomCreatorId,
        );
      }
    },
    [mainRoomUsers, remoteStreams],
  );

  const handlePress = useCallback(async () => {
    InCallManager.setForceSpeakerphoneOn(false);
    if (isCurrentUser) {
      if (currentUser.isCreator) {
        console.log('isCurrentUser', currentUser);

        await removePeerCon(currentUser.userSocketId);
        // remove all the user from the subroom and live room

        socketManager.onLeaveHostSubRoom(
          currentUser.roomName,
          currentUser.userSocketId,
          currentUser.deviceId,
        );
      } else {
        await removePeerCon(currentUser.userSocketId);
        socketManager.onLeaveSubRoom(
          currentUser.roomName,
          currentUser.userSocketId,
          currentUser.deviceId,
        );
      }
    } else if (showRemoveButton) {
      console.log('user at seat', userAtSeat);
      await removePeerCon(userAtSeat.userSocketId);
      socketManager.onRemoveFromSubRoom(
        userAtSeat.roomName,
        userAtSeat.userSocketId,
        currentUser.deviceId,
      );
    }
  }, [isCurrentUser, showRemoveButton, currentUser, removePeerCon, userAtSeat]);
  // }, []);

  return (
    <>
      <View style={styles.container}>
        {isCurrentUser ? (
          <LocalStreamView
            isVideo={isVideo}
            userName={userAtSeat?.userName[0]}
            localStream={localStream}
          />
        ) : (
          <>
            {userStreamStart ? (
              <RemoteStreamView
                isVideo={userAtSeat?.isVideo}
                seatNumber={userAtSeat?.seatNumber}
                userId={userAtSeat?.userSocketId}
                userName={userAtSeat?.userName[0]}
                remoteStreams={remoteStreams}
                seatNo={seatNo}
                isLoadingRoom={loadingSubRoom}
              />
            ) : (
              <View style={styles.nameContainer}>
                <Text style={styles.name}>
                  {userAtSeat?.userName[0].toUpperCase()}
                </Text>
              </View>
            )}
          </>
        )}
      </View>
      {showLeaveButton && (
        <TouchableOpacity style={styles.close} onPress={handlePress}>
          <Ionicons name={'close-circle'} size={35} color="red" />
        </TouchableOpacity>
      )}
      {isStreamStarted ? (
        <View style={styles.controls}>
          <View style={styles.leftControls}>
            {isCurrentUser && (
              <TouchableOpacity onPress={handleToggleAudio}>
                <Ionicons
                  name={isAudio ? 'mic' : 'mic-off'}
                  size={35}
                  color="white"
                />
              </TouchableOpacity>
            )}
            {/* {isCurrentUser && (
              <TouchableOpacity
                style={styles.videoBtn}
                onPress={handleToggleVideo}>
                <Ionicons
                  name={isVideo ? 'videocam' : 'videocam-off'}
                  size={20}
                  color="white"
                />
              </TouchableOpacity>
            )} */}
          </View>
          {/* <View style={styles.rightControls}>
            {isCurrentUser && isVideo && (
              <TouchableOpacity
                style={styles.videoBtn}
                onPress={onSwitchCamera}>
                <Ionicons name={'camera-reverse'} size={22} color="white" />
              </TouchableOpacity>
            )}
          </View> */}
        </View>
      ) : (
        <View style={styles.playControl}>
          {isCurrentUser && (
            <TouchableOpacity onPress={onStreamStart}>
              <Ionicons name="videocam-off" size={30} color="white" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );
};

export default OccupiedSeats;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mediaButtonCon: {
    flexDirection: 'row',
  },
  videoBtn: {
    marginHorizontal: 5,
  },
  controls: {
    position: 'absolute',
    left: 5,
    bottom: 0,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  playControl: {
    position: 'absolute',
    left: 5,
    bottom: 0,
  },
  close: {
    position: 'absolute',
    right: 2,
    top: 2,
  },
  nameContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'gold',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    color: 'white',
    fontSize: 30,
    fontWeight: '900',
  },
});
