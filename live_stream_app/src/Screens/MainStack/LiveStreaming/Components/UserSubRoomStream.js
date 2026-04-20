import {
  Alert,
  BackHandler,
  NativeEventEmitter,
  StyleSheet,
  View,
  NativeModules,
} from 'react-native';
import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
// import CreateRoomModal from './Modals/CreateRoomModal';
import socketManager from '../services/SocketManager';
import CreateUserSeat from './Seats/CreateUserSeat';
import InviteModal from './Modals/InviteModal';
import webRTCManager from '../services/WebRTCManager';
import {useStream} from '../context/StreamContext';
import RemoveModal from './Modals/RemoveModal';
import {generateRandomRoom} from '../Helper/Images';
import webRTCManagerLive from '../services/WebRTCManagerLive';
import {useNavigation} from '@react-navigation/native';
import {showError, showSucess} from '../../../../utils/helperFunctions';
import Icon from 'react-native-vector-icons/Ionicons';
import colors from '../../../../styles/colors';
import {moderateScale} from '../../../../styles/responsiveSize';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import InCallManager from 'react-native-incall-manager';
import {
  cleanupSetupAudioHandler,
  setupAudioHandlers,
} from '../Helper/audioService';
import axiosInstance from '../../../../utils/axiosInstance';
import DeviceInfo from 'react-native-device-info';
import NoInternet from '../../../../components/NoInternet';
// import AudioFocusModule from 'react-native-audio-focus';
const {AudioFocusModule} = NativeModules;
const audioFocusEmitter = new NativeEventEmitter(AudioFocusModule);

let RETRY = 0;

const UserSubRoomStream = ({tcType}) => {
  const navigation = useNavigation();
  // const [modalVisible, setModalVisible] = React.useState(false);
  // const [subRoomName, setSubRoomName] = React.useState('');
  const [subRoomUsers, setSubRoomUSers] = useState([]);
  const [mainRoomUsers, setMainRoomUsers] = useState([]);
  const [invitedSeat, setInvitedSeat] = React.useState(null);
  const [inviteVisible, setInviteVisible] = React.useState(false);
  const {
    participantLocalStream,
    setParticipantLocalStream,
    routeData,
    liveSubRoomName,
    setLiveSubRoomName,
    liveMainRoomName,
  } = useStream();
  // const {participantLocalStream, setParticipantLocalStream, myId} = useStream();
  const [remoteStreams, setRemoteStreams] = useState([]);
  const [userLeft, setUserLeft] = React.useState('');
  const [userRemoved, setUserRemoved] = React.useState('');
  const [removeByUser, setRemoveByUser] = React.useState('');
  const [backPressCount, setBackPressCount] = useState(0);
  const backPressTimeout = useRef(null);
  const [initialUsers, setInitialUsers] = useState([]);
  const [seatNoback, setSeatNoBack] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loaderSuRoom, setLoaderSubRoom] = useState(false);

  const insets = useSafeAreaInsets();

  const onInviteModal = useCallback(
    async index => {
      const DeviceId = await DeviceInfo.getUniqueId();

      if (index !== undefined && index !== null) {
        if (subRoomUsers.length === 0) {
          const randStr = generateRandomRoom(12);
          socketManager.onCreateSubRoom(
            randStr,
            index,
            socketManager.socket.id,
            DeviceId,
          );
          setLiveSubRoomName(randStr);
        } else if (liveSubRoomName !== '') {
          socketManager.sendRequestToGetUsers();
          setInviteVisible(true);
          setInvitedSeat(index);
        }
      }
    },
    [
      subRoomUsers.length,
      liveSubRoomName,
      setLiveSubRoomName,
      setInviteVisible,
      setInvitedSeat,
    ],
  );

  const onCloseInviteModal = useCallback(() => {
    setInviteVisible(false);
  }, []);

  // const handleCreateRoom = useCallback(() => {
  //   setModalVisible(true);
  // }, []);

  // const onCloseCreateRoom = useCallback(() => {
  //   setModalVisible(false);
  // }, []);

  const invitedUserToSubRoom = useCallback(
    (invitedUser, receiverUserId, invitedUserId, activeUser) => {
      const mainUser = mainRoomUsers.find(
        user => user.userSocketId === socketManager.socket.id,
      );

      if (activeUser) {
        socketManager.onInviteUserToSubRoom(
          liveSubRoomName,
          invitedUser,
          invitedUserId,
          invitedSeat,
          routeData,
          mainUser.mainRoomCreatorId,
          mainUser.mainRoomNativeeCreatorId,
          receiverUserId,
        );
        onCloseInviteModal();
      } else {
        const payload = {
          roomName: liveSubRoomName,
          fromUser: socketManager.socket.id,
          seatNumber: invitedSeat,
          senderName: invitedUser,
          tcType: routeData.tcType,
          eventTime: routeData.eventTime,
          scheduleDate: routeData.scheduleDate,
          mainRoom: routeData.mainRoom,
          host: routeData.host,
          contentId: routeData.contentId,
          browserId: mainUser.mainRoomCreatorId,
          nativeId: mainUser.mainRoomNativeeCreatorId,
          receiverUserId: receiverUserId,
          pressAction: true,
          pastEvent: false,
        };

        // console.log('payload', payload);

        axiosInstance
          .post('notification/sendInviteNotification', payload)
          .then(res => {
            if (res && res.data) {
              onCloseInviteModal();
            }
          })
          .catch(err => {
            if (err && err.response && err.response.data) {
              let errResp = err.response.data;
              console.log('errResp', errResp);
            }
          });
      }
    },
    [
      mainRoomUsers,
      liveSubRoomName,
      invitedSeat,
      routeData,
      onCloseInviteModal,
    ],
  );

  const handleNewUserJoined = useCallback(
    async data => {
      if (participantLocalStream && routeData.mainRoom && liveSubRoomName) {
        let retryCountB = 0;
        const retryData = {
          msg: 'Connecting...',
          isLoader: true,
          socketId: data?.joinnerId,
        };
        socketManager.retryLoaderForSubRoom(retryData);
        await webRTCManager.createPeerConnectionSender(
          participantLocalStream,
          data?.joinnerId,
          data?.senderId,
          data?.senderSeatNumber,
          liveSubRoomName,
          routeData.mainRoom,
          retryCountB,
        );
      }
    },
    [routeData.mainRoom, liveSubRoomName, participantLocalStream],
  );

  const handleSubRoomList = useCallback(
    ({subRoomList, roomName}) => {
      setLiveSubRoomName(roomName);
      setSubRoomUSers(subRoomList);
    },
    [setLiveSubRoomName],
  );

  const handleMainRoomList = useCallback(mainUserList => {
    setMainRoomUsers(mainUserList);
  }, []);

  // const handleSendSubRoomInvitation = useCallback(
  //   ({roomName, from, seatNumber, senderName}) => {
  //     Alert.alert(
  //       'Sub-room Invitation',
  //       `You have been invited to join sub-room: ${roomName} by ${senderName}: ${from}`,
  //       [
  //         {
  //           text: 'Reject',
  //           style: 'cancel',
  //         },
  //         {
  //           text: 'Accept',
  //           onPress: () => {
  //             socketManager.onJoinSubRoom(roomName, seatNumber);
  //             setSubRoomName(roomName);
  //           },
  //         },
  //       ],
  //       {cancelable: true},
  //     );
  //   },
  //   [],
  // );

  const handleSubRoomJoinError = useCallback(errorMessage => {
    Alert.alert('Error', errorMessage);
  }, []);

  const handleReceiveOffer = useCallback(
    async data => {
      if (
        routeData.mainRoom &&
        liveSubRoomName &&
        routeData.mainRoom === data.liveRoom &&
        liveSubRoomName === data.subRoom
      ) {
        await webRTCManager.createPeerConnectionJoinner(
          data.creatorId,
          data.offer,
          data.senderSeatNumber,
          data.senderId,
          setRemoteStreams,
          data.liveRoom,
          data.subRoom,
          setErrorMsg,
        );
      }
    },
    [routeData.mainRoom, liveSubRoomName],
  );

  const handleReceiveAnswer = useCallback(
    async data => {
      if (
        routeData.mainRoom &&
        liveSubRoomName &&
        routeData.mainRoom === data.liveRoom &&
        liveSubRoomName === data.subRoom
      ) {
        await webRTCManager.handleSingalingData({
          type: 'answer',
          answer: data.answer,
          userId: data.userId,
        });
      }
    },
    [routeData.mainRoom, liveSubRoomName],
  );

  const handleReceiveIceCandidate = useCallback(
    async data => {
      if (
        routeData.mainRoom &&
        liveSubRoomName &&
        routeData.mainRoom === data.liveRoom &&
        liveSubRoomName === data.subRoom
      ) {
        await webRTCManager.handleSingalingData({
          type: 'icecandidate',
          candidate: data.candidate,
          userId: data.senderId,
        });
      }
    },
    [routeData.mainRoom, liveSubRoomName],
  );

  const handleStreamStarted = useCallback(
    async data => {
      if (data.isStreamStarted) {
        RETRY = 0;
        const stream = await webRTCManager.startLocalStream(
          data.isVideo,
          false,
        );
        setParticipantLocalStream(stream);
      }
    },
    [setParticipantLocalStream],
  );

  const handleVideoMedia = useCallback(
    async data => {
      if (participantLocalStream) {
        await webRTCManager.toggleVideo(data.isVideo, participantLocalStream);
      }
    },
    [participantLocalStream],
  );

  const handleAudioMedia = useCallback(
    async data => {
      if (participantLocalStream) {
        await webRTCManager.toggleAudio(data.isAudio, participantLocalStream);
      }
    },
    [participantLocalStream],
  );

  // TODO
  /* 
 send offer by the person sitting in the room (host) .
 send back the offer to the same person sitting . 
 */

  const handlePeerConnection = useCallback(
    async (stream, joinnerId, senderId, senderSeatNumber) => {
      if (stream && routeData.mainRoom && liveSubRoomName) {
        let retryCountA = 0;
        const retryData = {
          msg: 'Connecting...',
          isLoader: true,
          socketId: joinnerId,
        };
        socketManager.retryLoaderForSubRoom(retryData);
        await webRTCManager.createPeerConnectionSender(
          stream,
          joinnerId,
          senderId,
          senderSeatNumber,
          liveSubRoomName,
          routeData.mainRoom,
          retryCountA,
        );
      }
    },
    [routeData.mainRoom, liveSubRoomName],
  );

  const handleSwitchCamera = useCallback(async () => {
    if (participantLocalStream) {
      await webRTCManager.switchCamera(participantLocalStream);
    }
  }, [participantLocalStream]);

  const handleUserLeftSubRoom = useCallback(
    async ({userId}) => {
      const user = mainRoomUsers.find(u => u.userSocketId === userId);
      if (user) {
        setUserLeft(user.userName);

        if (remoteStreams) {
          const stream = remoteStreams.find(u => u.senderId === userId);
          if (stream) {
            await webRTCManager.stopRemoteStreamTrack(stream.stream);
          }
        }

        // Remove the stream associated with the user who left
        setRemoteStreams(prevRemoteStreams =>
          prevRemoteStreams.filter(stream => stream.senderId !== userId),
        );
      }
    },
    [mainRoomUsers, remoteStreams],
  );

  useEffect(() => {
    const backAction = async () => {
      if (backPressCount === 0) {
        setBackPressCount(1);
        showSucess('Are you sure you want to back, if yes press again');
        backPressTimeout.current = setTimeout(() => {
          setBackPressCount(0);
        }, 2000);

        return true;
      } else if (backPressCount === 1) {
        clearTimeout(backPressTimeout.current); // Clear timeout if the button is pressed again within 2 seconds
        setBackPressCount(0); // Reset count

        // Proceed with your back action
        console.log('mainRoomUsers', mainRoomUsers);

        const mainUserData = mainRoomUsers.find(
          user => user.userSocketId === socketManager.socket.id,
        );
        console.log('mainUserData', mainUserData);

        InCallManager.setForceSpeakerphoneOn(false);
        // InCallManager.stop();

        if (remoteStreams && mainUserData) {
          await webRTCManagerLive.userDisconnectOnPressBack(
            mainUserData.mainRoomCreatorId,
          );
        }

        const backUser =
          subRoomUsers &&
          subRoomUsers.length > 0 &&
          subRoomUsers.find(
            user => user.userSocketId === socketManager.socket.id,
          );

        if (backUser) {
          if (backUser.isCreator) {
            socketManager.onLeaveHostSubRoom(
              backUser.roomName,
              backUser.userSocketId,
              backUser.deviceId,
            );
          } else {
            socketManager.onLeaveSubRoom(
              backUser.roomName,
              backUser.userSocketId,
              backUser.deviceId,
            );
          }
        }

        socketManager.onBackPressDisconnectUser(
          liveMainRoomName,
          mainUserData.userSocketId,
        );
        socketManager.onChangedEvent(true);
        navigation.goBack();
        return true; // Prevent default back action
      }
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [
    backPressCount,
    liveMainRoomName,
    mainRoomUsers,
    navigation,
    remoteStreams,
    subRoomUsers,
  ]);

  const removePeerCon = useCallback(
    async sId => {
      const mainUserData = mainRoomUsers.find(
        user => user.userSocketId === sId,
      );

      if (remoteStreams && mainUserData) {
        await webRTCManagerLive.userDisconnectOnPressBack(
          mainUserData.mainRoomCreatorId,
        );
      }
    },
    [mainRoomUsers, remoteStreams],
  );

  const handleLeaveHostSubroom = useCallback(
    async ({userId}) => {
      console.log('leaave host sub room and all users', userId);
      console.log(
        '---------------remoteStreams----------------',
        remoteStreams,
      );

      if (remoteStreams) {
        // await removePeerCon(userId);
        // await webRTCManager.cleanUp(participantLocalStream, userId);
        setLiveSubRoomName('');
        setParticipantLocalStream(null);
        webRTCManager.cleanupAllPeerConnections(setRemoteStreams);
      }
    },
    [remoteStreams, setLiveSubRoomName, setParticipantLocalStream],
  );

  useEffect(() => {
    if (userLeft !== '' || (userRemoved !== '' && removeByUser !== '')) {
      const timer = setTimeout(() => {
        setUserLeft('');
        setUserRemoved('');
        setRemoveByUser('');
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [userLeft, userRemoved, removeByUser]);

  const handleUserLeaved = useCallback(
    async ({userId}) => {
      const user = mainRoomUsers.find(u => u.userSocketId === userId);
      if (user && participantLocalStream) {
        if (remoteStreams) {
          remoteStreams.forEach(stream => {
            webRTCManager.stopRemoteStreamTrack(stream.stream);
          });
        }
        webRTCManager.cleanUp(participantLocalStream, userId);
        setLiveSubRoomName('');
        setParticipantLocalStream(null);
        setRemoteStreams([]);
      }
    },
    [
      mainRoomUsers,
      participantLocalStream,
      remoteStreams,
      setLiveSubRoomName,
      setParticipantLocalStream,
    ],
  );

  const handleUserRemovedFromSubRoom = useCallback(
    async ({userId, removedBy}) => {
      const userRemove = mainRoomUsers.find(u => u.userSocketId === userId);
      const removedByUser = mainRoomUsers.find(
        u => u.userSocketId === removedBy,
      );
      if (userRemove && removedByUser) {
        if (remoteStreams) {
          const stream = remoteStreams.find(u => u.senderId === userId);
          if (stream) {
            await webRTCManager.stopRemoteStreamTrack(stream.stream);
          }
        }
        setUserRemoved(userRemove.userName);
        setRemoveByUser(removedByUser.userName);
        setRemoteStreams(prevRemoteStreams =>
          prevRemoteStreams.filter(stream => stream.senderId !== userId),
        );
      }
    },
    [mainRoomUsers, remoteStreams],
  );

  const handleUserRemoved = useCallback(
    async ({removedBy, userId}) => {
      const removedByUser = mainRoomUsers.find(
        u => u.userSocketId === removedBy,
      );

      if (remoteStreams) {
        await removePeerCon(userId);
      }

      if (removedByUser && participantLocalStream) {
        if (remoteStreams) {
          remoteStreams.forEach(stream => {
            webRTCManager.stopRemoteStreamTrack(stream.stream);
          });
        }
        await webRTCManager.cleanUp(participantLocalStream, userId);
        setLiveSubRoomName('');
        setParticipantLocalStream(null);
        setRemoteStreams([]);
        Alert.alert(`You have removed by ${removedByUser.userName}`);
      }
    },
    [
      mainRoomUsers,
      participantLocalStream,
      remoteStreams,
      removePeerCon,
      setLiveSubRoomName,
      setParticipantLocalStream,
    ],
  );

  useEffect(() => {
    if (participantLocalStream && RETRY === 0) {
      const userSender = subRoomUsers.find(
        user => user.userSocketId === socketManager.socket.id,
      );

      if (userSender?.isStreamStarted) {
        subRoomUsers.forEach(user => {
          if (
            user.userSocketId !== socketManager.socket.id &&
            user.roomName === userSender.roomName
          ) {
            handlePeerConnection(
              participantLocalStream,
              user.userSocketId,
              userSender.userSocketId,
              userSender.seatNumber,
            );
          }
        });
        RETRY++;
      }
    }
  }, [handlePeerConnection, participantLocalStream, subRoomUsers]);

  const handleInitialUserList = useCallback(list => {
    // console.log('list', list);
    setInitialUsers(list);
  }, []);

  const handleSubRoomHostLeaved = useCallback(
    async data => {
      console.log('handleSubRoomHostLeaved', data.msg);
      navigation.navigate('performance');
    },
    [navigation],
  );

  const onPressCloseButton = useCallback(async () => {
    const mainUserData = mainRoomUsers.find(
      user => user.userSocketId === socketManager.socket.id,
    );
    // console.log('mainUserData', mainUserData);

    if (!mainUserData) {
      socketManager.requestForMainRoomUserList(liveMainRoomName);

      socketManager.responseForMainRoomUserList(async ({list}) => {
        if (list) {
          const mdata = list.find(
            u => u.userSocketId === socketManager.socket.id,
          );
          setMainRoomUsers(list);
          if (remoteStreams) {
            await webRTCManagerLive.userDisconnectOnPressBack(
              mdata.mainRoomCreatorId,
            );
          }
          socketManager.onBackPressDisconnectUser(
            liveMainRoomName,
            mdata.userSocketId,
          );
          socketManager.onChangedEvent(true);
          navigation.goBack();
        }
      });
    } else {
      if (remoteStreams && mainUserData) {
        await webRTCManagerLive.userDisconnectOnPressBack(
          mainUserData.mainRoomCreatorId,
        );
      }

      socketManager.onBackPressDisconnectUser(
        liveMainRoomName,
        mainUserData.userSocketId,
      );
      socketManager.onChangedEvent(true);
      navigation.goBack();
    }
  }, [liveMainRoomName, mainRoomUsers, navigation, remoteStreams]);

  const removedAllUsersFromSubRoom = useCallback(
    async userId => {
      if (participantLocalStream) {
        InCallManager.setForceSpeakerphoneOn(false);
        if (remoteStreams) {
          remoteStreams.forEach(stream => {
            webRTCManager.stopRemoteStreamTrack(stream.stream);
          });
        }
        await webRTCManager.cleanUp(participantLocalStream, userId);
        setLiveSubRoomName('');
        setParticipantLocalStream(null);
        setRemoteStreams([]);
      }
    },
    [
      participantLocalStream,
      remoteStreams,
      setLiveSubRoomName,
      setParticipantLocalStream,
    ],
  );

  const UserDisconnectedFromTheSubRoom = useCallback(
    async ({userName, seatNumber}) => {
      console.log('seatNumber---------------------', seatNumber);
      setSeatNoBack(seatNumber);
    },
    [],
  );

  const handleRetryLoaderForSubRoom = useCallback(async data => {
    console.log('handleRetryLoaderForSubRoom: ', data);
    if (data?.isLoader) {
      setLoaderSubRoom(data?.isLoader);
    }
    if (!data?.isLoader) {
      if (data?.maxLimit) {
        setLoaderSubRoom(data?.isLoader);
      }
    }
  }, []);

  useEffect(() => {
    socketManager.onUpdatedUserList(handleMainRoomList);
    socketManager.onNewUserJoined(handleNewUserJoined); // if user joined through invite a new-user-joined emits and offer send to the user
    socketManager.onUpdatedSubRoomUserList(handleSubRoomList);
    socketManager.onSubRoomJoinError(handleSubRoomJoinError);

    socketManager.onUserLeftSubRoom(handleUserLeftSubRoom);
    socketManager.onUserLeaved(handleUserLeaved);
    socketManager.onUserRemovedFromSubRoom(handleUserRemovedFromSubRoom);
    socketManager.onUserRemoved(handleUserRemoved);

    socketManager.onStreamStarted(handleStreamStarted);
    socketManager.onToggleVideoMedia(handleVideoMedia);
    socketManager.onToggleAudioMedia(handleAudioMedia);
    socketManager.onCameraSwitched(handleSwitchCamera);

    socketManager.onReceiveOffer(handleReceiveOffer); // send back the answer in this
    socketManager.onReceiveAnswer(handleReceiveAnswer); // hadling ice-candidate answer
    socketManager.onReceiveIceCandidate(handleReceiveIceCandidate); //handling receiving ice candidate

    socketManager.onInitialConnection(handleInitialUserList);

    socketManager.onLeavedHostSubRoomCB(handleSubRoomHostLeaved);

    socketManager.onHostLeaveSubRoom(handleLeaveHostSubroom);

    socketManager.onArtistLeaveMainRoom(removedAllUsersFromSubRoom);

    socketManager.userDisconnectFromTheSubRoom(UserDisconnectedFromTheSubRoom);

    socketManager.listnerForRetryLoaderForSubroom(handleRetryLoaderForSubRoom);

    return () => {
      socketManager.socket.off('update-user-list', handleMainRoomList);
      socketManager.socket.off('new-user-joined', handleNewUserJoined);
      socketManager.socket.off('update-sub-room', handleSubRoomList);

      socketManager.socket.off('sub-room-not-found', handleSubRoomJoinError);
      socketManager.socket.off('receive-offer', handleReceiveOffer);
      socketManager.socket.off('receive-answer', handleReceiveAnswer);
      socketManager.socket.off(
        'receive-ice-candidate',
        handleReceiveIceCandidate,
      );
      socketManager.socket.off('toggle-video-media', handleVideoMedia);
      socketManager.socket.off('stream-started', handleStreamStarted);
      socketManager.socket.off('toggle-audio-media', handleAudioMedia);
      socketManager.socket.off('camera-switched', handleSwitchCamera);

      socketManager.socket.off('user-left-from-subroom', handleUserLeftSubRoom);
      socketManager.socket.off('user-leaved', handleUserLeaved);
      socketManager.socket.off(
        'user-removed-from-sub-room',
        handleUserRemovedFromSubRoom,
      );
      socketManager.socket.off('user-removed', handleUserRemoved);
      socketManager.socket.off('init-list', handleInitialUserList);
      socketManager.socket.off(
        'remove-all-users-from-subRoom',
        handleSubRoomHostLeaved,
      );
      socketManager.socket.off('hostLeaveSubRoom', handleLeaveHostSubroom);
      socketManager.socket.off(
        'artistLeaveMainRoom',
        removedAllUsersFromSubRoom,
      );

      socketManager.socket.off(
        'user_disconnect_from_sub_room',
        UserDisconnectedFromTheSubRoom,
      );
      socketManager.socket.off(
        'retry-loader-for-subroom',
        handleRetryLoaderForSubRoom,
      );
    };
  }, [
    handleMainRoomList,
    handleNewUserJoined,
    handleSubRoomList,
    handleSubRoomJoinError,
    handleReceiveOffer,
    handleReceiveAnswer,
    handleReceiveIceCandidate,
    handleVideoMedia,
    handleStreamStarted,
    handleAudioMedia,
    handleSwitchCamera,
    handleUserLeftSubRoom,
    handleUserLeaved,
    handleUserRemovedFromSubRoom,
    handleUserRemoved,
    handleInitialUserList,
    handleSubRoomHostLeaved,
    handleLeaveHostSubroom,
    removedAllUsersFromSubRoom,
    UserDisconnectedFromTheSubRoom,
    handleRetryLoaderForSubRoom,
  ]);

  useEffect(() => {
    setupAudioHandlers();
    const handleAudioFocusChange = async event => {
      console.log('Audio focus change event:', event);
      if (event === 'AUDIO_FOCUS_LOSS') {
        // onPause();
        await webRTCManager.startLocalStream(true, true);
      } else if (event === 'AUDIO_FOCUS_GAIN') {
        // onResume();
        await webRTCManager.startLocalStream(true, false);
      }
    };

    const subscription = audioFocusEmitter.addListener('AUDIO_FOCUS_GAIN', () =>
      handleAudioFocusChange('AUDIO_FOCUS_GAIN'),
    );
    const lossSubscription = audioFocusEmitter.addListener(
      'AUDIO_FOCUS_LOSS',
      () => handleAudioFocusChange('AUDIO_FOCUS_LOSS'),
    );
    // const transientLossSubscription = audioFocusEmitter.addListener(
    //   'AUDIO_FOCUS_LOSS_TRANSIENT',
    //   () => handleAudioFocusChange('AUDIO_FOCUS_LOSS_TRANSIENT'),
    // );

    // Request audio focus when the component mounts
    AudioFocusModule.requestAudioFocus();
    // const unsubscribe = AudioFocusModule.addAudioFocusListener(async event => {
    //   if (event === 'AUDIOFOCUS_GAIN') {
    //     console.log('Audio focus gained');
    //     await webRTCManager.startLocalStream(true, false);
    //     // Resume playback or increase volume
    //   } else if (event === 'AUDIOFOCUS_LOSS') {
    //     console.log('Audio focus lost');
    //     await webRTCManager.startLocalStream(true, true);
    //     // Pause playback or lower volume
    //   }
    // });
    return () => {
      cleanupSetupAudioHandler();
      subscription.remove();
      lossSubscription.remove();
      // transientLossSubscription.remove();
      // Abandon audio focus when the component unmounts
      AudioFocusModule.abandonAudioFocus();
    };
  }, []);

  return (
    <>
      {!liveSubRoomName && (
        <View
          style={{
            position: 'absolute',
            top: insets.top + moderateScale(14),
            right: moderateScale(14),
            zIndex: 10,
          }}>
          <Icon
            name="close-circle"
            color={colors.themeColor}
            size={34}
            onPress={onPressCloseButton}
          />
        </View>
      )}
      <View style={styles.container}>
        {/* <View style={styles.header}>
        <Text style={styles.liveText}>
          {subRoomName
            ? `${subRoomName} ${subRoomUsers.length}`
            : 'GuestStream'}
        </Text>
      </View> */}
        <View style={styles.content}>
          {/* {subRoomName && ( */}
          <CreateUserSeat
            noOfSeats={tcType}
            seatNo={seatNoback}
            onPress={onInviteModal}
            subRoom={liveSubRoomName}
            userInSubRoom={subRoomUsers}
            localStream={participantLocalStream}
            remoteStreams={remoteStreams}
            mainRoomUsers={mainRoomUsers}
            isLoadingSubRoom={loaderSuRoom}
          />

          {/* // ) : (
          //   <TouchableOpacity
          //     onPress={handleCreateRoom}
          //     style={styles.createRoomButton}>
          //     <Text style={styles.createRoomText}>Create Room</Text>
          //   </TouchableOpacity>
          // )} */}
          {/* // )} */}
        </View>

        {/* <CreateRoomModal isVisible={modalVisible} onClose={onCloseCreateRoom} /> */}
        <InviteModal
          isVisible={inviteVisible}
          userList={mainRoomUsers}
          userInSubRooms={subRoomUsers}
          onBack={onCloseInviteModal}
          onInvited={invitedUserToSubRoom}
          initialUsers={initialUsers}
        />
        <RemoveModal
          isVisible={
            userLeft !== '' || (removeByUser !== '' && userRemoved !== '')
          }
          userLeft={userLeft}
          userRemoved={userRemoved}
          removeByUser={removeByUser}
        />
        {/* <NoInternet overLy={true} /> */}
      </View>
    </>
  );
};

export default UserSubRoomStream;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '50%',
    backgroundColor: 'black',
  },
  header: {
    width: '100%',
    alignItems: 'center', // Center the text horizontally
  },
  content: {
    flex: 1, // Take up the remaining space
    justifyContent: 'center', // Center content vertically
    alignItems: 'center', // Center content horizontally
  },
  liveText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  createRoomButton: {
    backgroundColor: '#1E90FF', // Example button color
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 5,
  },
  createRoomText: {
    color: '#fff',
    fontSize: 16,
  },
});
