import {
  ActivityIndicator,
  Alert,
  NativeModules,
  Platform,
  View,
} from 'react-native';
import React, {useEffect, useCallback, useState} from 'react';
import LiveStream from '../../Components/LiveStream';
import UserSubRoomStream from '../../Components/UserSubRoomStream';
import socketManager from '../../services/SocketManager';
import {useStream} from '../../context/StreamContext';
import webRTCManagerLive from '../../services/WebRTCManagerLive';
import {
  activateKeepAwake,
  deactivateKeepAwake,
} from '@sayem314/react-native-keep-awake';
import {InteractionManager} from 'react-native';
import NoInternet from '../../../../../components/NoInternet';
import {showError} from '../../../../../utils/helperFunctions';
import {useNavigation} from '@react-navigation/native';
import {useSelector} from 'react-redux';
import {StyleSheet} from 'react-native';
import {Text} from 'react-native';
import colors from '../../../../../styles/colors';

const {ScreenSecureModule, ScreenShieldRN} = NativeModules;

const SingleRoom = ({route}) => {
  const navigation = useNavigation();
  const userData = useSelector(state => state.auth.userData);
  const {setPlatformCode, setLiveSubRoomName} = useStream();
  const {
    tcType,
    eventTime,
    scheduleDate,
    host,
    audio,
    flip,
    mainRoom,
    contentId,
    artistUID,
    hostUID,
  } = route.params;

  const [remoteStream, setRemoteStream] = React.useState(null);
  const [mainUserLists, setMainUserLists] = React.useState([]);
  const [mainRoomName, setMainRoomName] = React.useState(null);
  //const [artistUserId, setArtistUserId] = React.useState(null);
  const {localStream, platformCode, setRouteData} = useStream();
  const [errorMsg, setErrorMsg] = useState(null);
  const [loader, setLoader] = useState(false);
  const [removeAtristJoiningSoon, setRemoveAtristJoiningSoon] = useState(false);

  useEffect(() => {
    if (artistUID) {
      setLiveSubRoomName(artistUID);
      setPlatformCode(hostUID);
    }
  }, [artistUID, hostUID, route.params, setLiveSubRoomName, setPlatformCode]);

  // const handleJoinedRoom = useCallback(
  //   async userId => {
  //     await webRTCManagerLive.createPeerConnectionCreator(localStream, userId);
  //   },
  //   [localStream],
  // );

  const updateUserList = useCallback(
    mainUserList => {
      setMainUserLists(mainUserList);
    },
    [setMainUserLists],
  );

  const handleReceviedOffer = useCallback(
    async (creatorId, offer, liveRoom) => {
      let connected = false;
      if (mainRoom && liveRoom && mainRoom === liveRoom) {
        await webRTCManagerLive.createPeerConnectionJoinner(
          creatorId,
          offer,
          setRemoteStream,
          liveRoom,
          setErrorMsg,
          connected,
        );
      }
    },
    [mainRoom],
  );

  // useEffect(() => {
  //   if (mainUserLists.length > 0) {
  //     handlegoLiveOffer();
  //   }
  // }, [handlegoLiveOffer, mainUserLists]);

  // const handlegoLiveOffer = useCallback(
  //   async data => {
  //     if (data.userList.length > 0) {
  //       data.userList.forEach(async user => {
  //         if (
  //           user.mainRoom === data.mainRoom &&
  //           data.createrId !== user.userSocketId
  //         ) {
  //           await webRTCManagerLive.createPeerConnectionCreator(
  //             localStream,
  //             user.userSocketId,
  //           );
  //         }
  //       });
  //     }
  //   },
  //   [localStream],
  // );

  // const handleReceviedAnswer = useCallback(async (userId, answer) => {
  //   await webRTCManagerLive.handleSingalingData({
  //     userId,
  //     answer,
  //     type: 'answer',
  //   });
  // }, []);

  const handleReceviedCandidate = useCallback(
    async (userId, candidate, liveRoom) => {
      try {
        if (mainRoom && liveRoom && mainRoom === liveRoom) {
          await webRTCManagerLive.handleSingalingData({
            userId,
            candidate,
            type: 'icecandidate',
          });
        } else {
          console.log('Candidate ignored: Room mismatch');
        }
      } catch (error) {
        console.error('Error in handleReceviedCandidate:', error);
      }
    },
    [mainRoom],
  );

  const handleMainRoomCreated = useCallback(async data => {
    console.log('handleMainRoomCreated');
    console.log('data', data);

    setMainRoomName(data.roomName);
  }, []);

  const onSwitchCamera = useCallback(async () => {
    // if (localStream) {
    //   await webRTCManagerLive.switchCamera(localStream);
    // }
  }, []);

  useEffect(() => {
    if (tcType && eventTime && scheduleDate && mainRoom && contentId) {
      setRouteData({
        tcType,
        eventTime,
        scheduleDate,
        mainRoom,
        host,
        contentId,
      });
    }
  }, [
    contentId,
    eventTime,
    host,
    mainRoom,
    scheduleDate,
    setRouteData,
    tcType,
  ]);

  const ArtictDisconnectFromTheLiveRoom = useCallback(async ({message}) => {
    // setArtistBack(message);
    // socketManager.disconnectSocket();
    // showError(message);
    setErrorMsg(message);
  }, []);

  const ArtistReconnectFromTheLiveRoom = useCallback(async ({message}) => {
    // Connected
    console.log(message);
    setErrorMsg(null);
  }, []);

  const FailedToConnectLive = useCallback(async () => {
    Alert.alert(
      'Connection Failed',
      'Failed to connect live. Please restart your app.',
      [
        {
          text: 'Restart',
          onPress: () => {
            console.log('Restart pressed');
          },
        },
      ],
      {cancelable: false},
    );
  }, []);

  const ArtictDisconnectFromTheNativeLiveRoom = useCallback(
    async ({message, userId}) => {
      console.log('CONNECTED --------------------', userId);
      socketManager.reconnectSocket();
    },
    [],
  );

  const UserDisconnectedFromTheSubRoom = useCallback(
    async ({userName, seatNumber}) => {
      console.log('seatNumber--------------------- SSS', seatNumber);
    },
    [],
  );

  const handleRetryLoader = useCallback(async data => {
    console.log('handleRetryLoader---------------------', data);
    if (data?.isLoader) {
      setErrorMsg(null);
      setLoader(data?.isLoader);
      setRemoveAtristJoiningSoon(true);
    }
    if (!data?.isLoader) {
      if (data?.maxLimit) {
        setErrorMsg(data?.msg);
      }
      setLoader(data?.isLoader);
      setRemoveAtristJoiningSoon(false);
    }
  }, []);

  useEffect(() => {
    // socketManager.newUserJoinedInMainRoom(handleJoinedRoom);
    socketManager.receviedOffer(handleReceviedOffer);
    // socketManager.receviedAnswer(handleReceviedAnswer);
    socketManager.receviedIceCandidate(handleReceviedCandidate);
    socketManager.mainRoomCreated(handleMainRoomCreated);
    //socketManager.onUpdategoLive(handlegoLiveOffer);
    socketManager.onUpdatedUserList(updateUserList);
    socketManager.artistDisconnectFromTheLiveRoom(
      ArtictDisconnectFromTheLiveRoom,
    );
    socketManager.artistReconnectFromTheLiveRoom(
      ArtistReconnectFromTheLiveRoom,
    );

    socketManager.failedToConnectLive(FailedToConnectLive);

    socketManager.retryLoader(handleRetryLoader);

    socketManager.reconnectArtistLive(ArtictDisconnectFromTheNativeLiveRoom);
    socketManager.userDisconnectFromTheSubRoom(UserDisconnectedFromTheSubRoom);
    return () => {
      // socketManager.socket.off('newUserJoined', handleJoinedRoom);
      socketManager.socket.off('offer', handleReceviedOffer);
      //socketManager.socket.off('answer', handleReceviedAnswer);
      socketManager.socket.off('ice-candidate', handleReceviedCandidate);
      socketManager.socket.off('main-room-created', handleMainRoomCreated);
      // socketManager.socket.off('updategoLive', handlegoLiveOffer);
      socketManager.socket.off('update-user-list', updateUserList);
      // webRTCManagerLive.cleanUp();

      socketManager.socket.off(
        'artist_diconnect_from_live',
        ArtictDisconnectFromTheLiveRoom,
      );

      socketManager.socket.off('retry-loader', handleRetryLoader);

      socketManager.socket.off(
        'artist_reconnect_for_live',
        ArtistReconnectFromTheLiveRoom,
      );

      socketManager.socket.off('failed-to-connect-live', FailedToConnectLive);

      socketManager.socket.off(
        'artist-reconnected-app',
        ArtictDisconnectFromTheNativeLiveRoom,
      );

      socketManager.socket.off(
        'user_disconnect_from_sub_room',
        UserDisconnectedFromTheSubRoom,
      );
    };
  }, [
    handleReceviedOffer,
    handleReceviedCandidate,
    handleMainRoomCreated,
    updateUserList,
    ArtictDisconnectFromTheLiveRoom,
    ArtictDisconnectFromTheNativeLiveRoom,
    UserDisconnectedFromTheSubRoom,
    ArtistReconnectFromTheLiveRoom,
    FailedToConnectLive,
    handleRetryLoader,
  ]);

  useEffect(() => {
    activateKeepAwake();
    return () => {
      deactivateKeepAwake();
    };
  }, []);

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
    <View style={styles.container}>
      {errorMsg && !host && (
        <View style={styles.overlay}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}
      {/*TODO Loader set if true  or if loader false remove loader*/}
      {loader && !host && (
        <View style={styles.loaderOverLay}>
          <ActivityIndicator color={colors.themeColor} size="large" />
        </View>
      )}
      <LiveStream
        platformCode={hostUID}
        // localStream={localStream}
        remoteStream={remoteStream}
        mainRoomName={mainRoom}
        eventTime={eventTime}
        scheduleDate={scheduleDate}
        contentId={contentId}
        audio={audio}
        flip={flip}
        onSwitchCamera={onSwitchCamera}
        removeAtristJoiningSoon={removeAtristJoiningSoon}
      />
      {hostUID === false && <UserSubRoomStream tcType={!host && tcType} />}
    </View>
  );
};

export default SingleRoom;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    width: '55%',
    top: 0,
    left: '27%',
    right: 0,
    backgroundColor: '#F43738', // Semi-transparent background
    padding: 10,
    zIndex: 1, // Ensure it's above other elements
  },
  errorText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 16,
  },
  loaderOverLay: {
    position: 'absolute',
    top: '25%',
    left: '50%',
    transform: [{translateX: -25}, {translateY: -25}],
    zIndex: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: 20,
    borderRadius: 10,
  },
});
