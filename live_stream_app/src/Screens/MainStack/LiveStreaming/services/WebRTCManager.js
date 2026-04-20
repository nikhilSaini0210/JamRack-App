import {
  mediaDevices,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
} from 'react-native-webrtc';
import socketManager from './SocketManager';
import InCallManager from 'react-native-incall-manager';
import {Platform} from 'react-native';

const configuration = {
  iceServers: [
    {
      urls: 'stun:stun.relay.metered.ca:80',
    },
    {
      urls: 'turn:in.relay.metered.ca:80',
      username: 'e84ad577c9836ae72e23dc2b',
      credential: 'B1K3fxw/DsSUgLj+',
    },
    {
      urls: 'turn:in.relay.metered.ca:80?transport=tcp',
      username: 'e84ad577c9836ae72e23dc2b',
      credential: 'B1K3fxw/DsSUgLj+',
    },
    {
      urls: 'turn:in.relay.metered.ca:443',
      username: 'e84ad577c9836ae72e23dc2b',
      credential: 'B1K3fxw/DsSUgLj+',
    },
    {
      urls: 'turns:in.relay.metered.ca:443?transport=tcp',
      username: 'e84ad577c9836ae72e23dc2b',
      credential: 'B1K3fxw/DsSUgLj+',
    },
    {
      url: 'stun:global.stun.twilio.com:3478',
      urls: 'stun:global.stun.twilio.com:3478',
    },
    {
      url: 'turn:global.turn.twilio.com:3478?transport=udp',
      username:
        '299da65d3a2e138312b289e798bfb7faa3b4d12b4cada0b5fc0c26e0838212f5',
      urls: 'turn:global.turn.twilio.com:3478?transport=udp',
      credential: 'g9Tc21pMWQDeixuVDDzhC6a+JXtjZZUnrqcrCc1D/Xc=',
    },
    {
      url: 'turn:global.turn.twilio.com:3478?transport=tcp',
      username:
        '299da65d3a2e138312b289e798bfb7faa3b4d12b4cada0b5fc0c26e0838212f5',
      urls: 'turn:global.turn.twilio.com:3478?transport=tcp',
      credential: 'g9Tc21pMWQDeixuVDDzhC6a+JXtjZZUnrqcrCc1D/Xc=',
    },
    {
      url: 'turn:global.turn.twilio.com:443?transport=tcp',
      username:
        '299da65d3a2e138312b289e798bfb7faa3b4d12b4cada0b5fc0c26e0838212f5',
      urls: 'turn:global.turn.twilio.com:443?transport=tcp',
      credential: 'g9Tc21pMWQDeixuVDDzhC6a+JXtjZZUnrqcrCc1D/Xc=',
    },
  ],
};

// export const fetchIceServers = async () => {
//   try {
//     const response = await fetch(
//       'https://jamrack.metered.live/api/v1/turn/credentials?apiKey=35d4649747f91c2c9f408c986a2dc82d45e0',
//       {
//         method: 'GET',
//       },
//     );
//     const result = await response.json();
//     return result;
//   } catch (error) {
//     console.error('Error fetching ICE Servers:', error);
//   }
// };

let sessionConstraints = {
  mandatory: {
    OfferToReceiveAudio: true,
    OfferToReceiveVideo: true,
    VoiceActivityDetection: true,
  },
};

const MAX_RETRIES = 3;

class WebRTCManager {
  constructor(socketManager) {
    this.socketManager = socketManager;
    this.peerConnections = {};
    this.localStream = null;
    this.onAddStream = null;
  }

  async configurationAudioSettings() {
    if (Platform.OS === 'ios') {
      await mediaDevices.setAudioSessionConfiguration({
        category: 'PlayAndRecord',
        mode: 'VideoChat',
        active: true,
      });
    } else if (Platform.OS === 'android') {
      await mediaDevices.setAudioMode('communication');
    }
  }

  async startLocalStream(video, mute) {
    try {
      // this.configurationAudioSettings();

      const audioConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      };

      if (mute) {
        if (this.localStream) {
          this.localStream.getAudioTracks().forEach(track => track.stop());
        }
      } else {
        this.localStream = await mediaDevices.getUserMedia({
          video,
          audio: audioConstraints,
        });

        InCallManager.start({media: 'video', auto: true});

        InCallManager.setForceSpeakerphoneOn(true);
      }

      return this.localStream;
    } catch (error) {
      console.error('Error getting local stream:', error);
    }
  }

  async toggleVideo(isVideo, stream) {
    if (stream) {
      const videoTracks = stream?.getVideoTracks();
      videoTracks.forEach(track => (track.enabled = isVideo));
    }
  }

  async toggleAudio(isAudio, stream) {
    if (stream) {
      const audioTracks = stream?.getAudioTracks();
      audioTracks.forEach(track => (track.enabled = isAudio));
    }
  }

  async switchCamera(stream) {
    if (stream) {
      const videoTracks = stream?.getVideoTracks();
      videoTracks.forEach(track => {
        track._switchCamera();
      });
    }
  }

  async createPeerConnectionSender(
    myStream,
    joinnerId,
    senderId,
    senderSeatNumber,
    subRoom,
    liveRoom,
    retryCount,
  ) {
    if (!this.peerConnections) {
      this.peerConnections = {};
    }
    if (retryCount === MAX_RETRIES) {
      const retryData = {
        msg: 'Failed to connect to the live stream. Please change your network connection!',
        isLoader: false,
        socketId: joinnerId,
        maxLimit: true,
      };
      console.log('Max retries reached: ', retryData);
      socketManager.retryLoaderForSubRoom(retryData);
      return;
    }

    // const pc = new RTCPeerConnection(configuration);
    this.peerConnections[joinnerId] = new RTCPeerConnection(configuration);

    // if (this.peerConnections[joinnerId]) {
    //   console.log('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
    // } else {
    //   this.peerConnections[joinnerId] = new RTCPeerConnection(configuration);
    // }

    // TODO
    /* 
    1. find using joinerId inside pc connection if data is present ,then assign to pc
    2. if data is not present create new RTCPeerConnection & store inside pc connection & then assign to pc
    */
    // this.peerConnections[joinnerId]=new RTCPeerConnection(configuration);

    if (myStream && myStream.getTracks().length > 0) {
      myStream.getTracks().forEach(track => {
        this.peerConnections[joinnerId].addTrack(track, myStream);
      });
    } else {
      console.log('No valid tracks in the local stream.');
    }

    this.peerConnections[joinnerId].onicecandidate = event => {
      if (event.candidate) {
        socketManager.onSendIceCandidate(
          event.candidate,
          joinnerId,
          subRoom,
          liveRoom,
        );
      }
    };

    this.peerConnections[joinnerId].onicecandidateerror = async event => {
      const data = {
        callingFunction: 'onicecandidateerror for subRoom',
        msg: '********************',
        errorCode: event.errorCode,
        errorText: event.errorText,
        url: event.url,
        timeStamp: new Date().toLocaleString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      };
      // socketManager.logEmmitter(data);
      console.log('onicecandidateerro for sub Room-------------------', data);
    };

    this.peerConnections[joinnerId].onicegatheringstatechange = async event => {
      let connection = event.target;

      const data = {
        callingFunction: 'onicegatheringstatechange for sub room',
        msg: '###################',
        // event: connection,
        connectState: connection.iceGatheringState ?? 'No State Avialble',
        timeStamp: new Date().toLocaleString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      };
      // socketManager.logEmmitter(data);
      console.log(
        'onicegatheringstatechange for sub Room-------------------',
        data,
      );

      switch (connection.iceGatheringState) {
        case 'gathering':
          console.log('gathering for subRoom');
          break;
        case 'complete':
          console.log('complete for subroom');
          // if (this.peerConnections[joinnerId].offerSended === false) {
          //   this.peerConnections[joinnerId].offerSended = true;
          //   setTimeout(() => {

          //   }, 1000);
          // }
          break;
        default:
          console.log('default case for subroom');
      }
    };

    this.peerConnections[joinnerId].onnegotiationneeded = event => {
      const data = {
        callingFunction: 'onnegotiationneeded for subRoom',
        msg: '$$$$$$$$$$$$$$$$$$$',
        // event: event.target,
        timeStamp: new Date().toLocaleString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      };
      // socketManager.logEmmitter(data);
      //  console.log('onnegotiationneeded for sub Room-------------------', data);
    };

    this.peerConnections[joinnerId].oniceconnectionstatechange =
      async event => {
        const data = {
          callingFunction: 'oniceconnectionstatechange for subRoom',
          msg: '&&&&&&&&&&&&&&&&&&',
          // event: event.target,
          connectionState:
            this.peerConnections[joinnerId].iceConnectionState ??
            'No data Avialble',
          retryCount: retryCount,
          timeStamp: new Date().toLocaleString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }),
        };
        // socketManager.logEmmitter(data);
        console.log(
          'oniceconnectionstatechange for sub Room-------------------',
          data,
        );

        if (
          this.peerConnections[joinnerId].iceConnectionState === 'connected'
        ) {
          const retryData = {
            msg: 'Successfully Connected...',
            isLoader: false,
            socketId: joinnerId,
          };

          socketManager.retryLoaderForSubRoom(retryData);
        }
        if (
          this.peerConnections[joinnerId].iceConnectionState === 'failed' ||
          this.peerConnections[joinnerId].iceConnectionState === 'disconnected'
        ) {
          console.log(
            `ICE connection failed. Retrying attempt ${retryCount + 1}...`,
          );

          this.peerConnections[joinnerId].close();
          delete this.peerConnections[joinnerId];

          if (retryCount < MAX_RETRIES) {
            retryCount++;
            await this.retryPeerConnection(
              myStream,
              joinnerId,
              senderId,
              senderSeatNumber,
              subRoom,
              liveRoom,
              retryCount,
            );
          } else {
            console.error('Maximum retry attempts reached. Connection failed.');
            const retryData = {
              msg: 'Unable to establish a connection after multiple attempts. Please try again later.',
              isLoader: true,
              socketId: joinnerId,
            };
            socketManager.retryLoaderForSubRoom(retryData);
          }
        }
      };

    const offer = await this.peerConnections[joinnerId].createOffer();
    await this.peerConnections[joinnerId].setLocalDescription(offer);
    socketManager.onSendOffer(
      offer,
      joinnerId,
      senderId,
      senderSeatNumber,
      subRoom,
      liveRoom,
    );
    // this.peerConnections[joinnerId] = pc;
  }

  async retryPeerConnection(
    myStream,
    joinnerId,
    senderId,
    senderSeatNumber,
    subRoom,
    liveRoom,
    retryCount,
  ) {
    try {
      console.log(`Retrying peer connection (attempt ${retryCount})...`);
      await this.createPeerConnectionSender(
        myStream,
        joinnerId,
        senderId,
        senderSeatNumber,
        subRoom,
        liveRoom,
        retryCount,
      );
      console.log('Peer connection retried successfully.');
    } catch (error) {
      console.error(
        `Retrying peer connection failed on attempt ${retryCount}:`,
        error,
      );
    }
  }

  async createPeerConnectionJoinner(
    creatorId,
    offer,
    senderSeatNumber,
    senderId,
    setRemoteStreams,
    liveRoom,
    subRoom,
    setErrorMsg,
  ) {
    // const pc = new RTCPeerConnection(configuration);
    this.peerConnections[creatorId] = new RTCPeerConnection(configuration);
    // const pcArray[1] = pc;

    this.peerConnections[creatorId].onicecandidate = event => {
      if (event.candidate) {
        socketManager.onSendIceCandidate(
          event.candidate,
          creatorId,
          subRoom,
          liveRoom,
        );
      }
    };

    this.peerConnections[creatorId].onicecandidateerror = async event => {
      console.log('onicecandidateerro for sub room-------------------', event);
    };

    this.peerConnections[creatorId].onicegatheringstatechange = async event => {
      let connection = event.target;

      const data = {
        callingFunction: 'onicegatheringstatechange',
        msg: '###################',
        // event: connection,
        connectState: connection.iceGatheringState ?? 'No State Avialble',
        timeStamp: new Date().toLocaleString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      };
      // socketManager.logEmmitter(data);

      // console.log(
      //   'onicegatheringstatechange for sub room:  ============>',
      //   connection,
      //   '--------->',
      //   event,
      // );

      switch (connection.iceGatheringState) {
        case 'gathering':
          /* collection of candidates has begun */
          console.log(
            'gathering: case for sub room: ================>',
            // connection,
            'gathering',
          );
          break;
        case 'complete':
          /* collection of candidates is finished */
          console.log(
            'complete case for sub room: =============>',
            // connection,
            'complete',
          );
          break;
        default:
          console.log(
            'default case for sub room: =========================>',
            // connection,
          );
      }
    };

    this.peerConnections[creatorId].onnegotiationneeded = event => {
      const data = {
        callingFunction: 'onnegotiationneeded',
        msg: '$$$$$$$$$$$$$$$$$$$',
        // event: event.target,
        timeStamp: new Date().toLocaleString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      };
      //socketManager.logEmmitter(data);
    };

    this.peerConnections[creatorId].oniceconnectionstatechange = async () => {
      // socketManager.logEmmitter(data);

      if (
        this.peerConnections[creatorId].iceConnectionState === 'connected' ||
        this.peerConnections[creatorId].iceConnectionState === 'completed'
      ) {
        setErrorMsg(null);
      } else if (
        this.peerConnections[creatorId].iceConnectionState === 'failed'
      ) {
        console.log('ICE connection failed. Retrying...');
      }
    };

    this.peerConnections[creatorId].ontrack = event => {
      // TODO - implement logger and analyse
      if (event.streams && event.streams[0]) {
        const newStreamInfo = {
          stream: event.streams[0],
          seatNumber: senderSeatNumber,
          senderId: senderId,
        };

        setRemoteStreams(prevStreams => {
          const streamExists = prevStreams.some(
            streamInfo => streamInfo.senderId === newStreamInfo.senderId,
          );
          if (!streamExists) {
            return [...prevStreams, newStreamInfo];
          }
          return prevStreams;
        });
      }
    };

    try {
      await this.peerConnections[creatorId].setRemoteDescription(
        new RTCSessionDescription(offer),
      );
      const answer = await this.peerConnections[creatorId].createAnswer();
      await this.peerConnections[creatorId].setLocalDescription(answer);

      socketManager.onSendAnswer(answer, creatorId, liveRoom, subRoom);
      // this.peerConnections[creatorId] = pc;
    } catch (error) {
      console.error('Error setting remote description:', error);
    }
  }

  async cleanupAllPeerConnections(setRemoteStreams) {
    if (this.peerConnections) {
      Object.keys(this.peerConnections).forEach(joinnerId => {
        console.log(`Closing peer connection for joinerId: ${joinnerId}`);

        // Close the peer connection
        this.peerConnections[joinnerId].close();

        // Remove the connection from the map
        delete this.peerConnections[joinnerId];
      });

      // Clear all remote streams
      setRemoteStreams([]);

      console.log('All peer connections have been closed.');
    }
  }

  async createPeerConnectionSenderForPast(
    myStream,
    joinnerId,
    senderId,
    senderSeatNumber,
    subRoom,
    liveRoom,
  ) {
    // const result = await fetchIceServers();

    // const configuration = {
    //   iceServers: [
    //     {
    //       urls: result,
    //     },
    //   ],
    // };

    const pc = new RTCPeerConnection(configuration);

    if (myStream && myStream.getTracks().length > 0) {
      myStream.getTracks().forEach(track => {
        pc.addTrack(track, myStream);
      });
    } else {
      console.log('No valid tracks in the local stream.');
    }

    pc.onicecandidate = event => {
      if (event.candidate) {
        socketManager.onPastSendIceCandidate(
          event.candidate,
          joinnerId,
          subRoom,
          liveRoom,
        );
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('ICE Connection State sender:', pc.iceConnectionState);
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socketManager.onPastSendOffer(
      offer,
      joinnerId,
      senderId,
      senderSeatNumber,
      subRoom,
      liveRoom,
    );
    this.peerConnections[joinnerId] = pc;
  }

  async createPeerConnectionJoinnerForPast(
    creatorId,
    offer,
    senderSeatNumber,
    senderId,
    setRemoteStreams,
    liveRoom,
    subRoom,
  ) {
    // const result = await fetchIceServers();

    // const configuration = {
    //   iceServers: [
    //     {
    //       urls: result,
    //     },
    //   ],
    // };

    const pc = new RTCPeerConnection(configuration);

    pc.onicecandidate = event => {
      if (event.candidate) {
        socketManager.onPastSendIceCandidate(
          event.candidate,
          creatorId,
          subRoom,
          liveRoom,
        );
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('ICE Connection State Reciver:', pc.iceConnectionState);
    };

    pc.ontrack = event => {
      if (event.streams && event.streams[0]) {
        const newStreamInfo = {
          stream: event.streams[0],
          seatNumber: senderSeatNumber,
          senderId: senderId,
        };

        setRemoteStreams(prevStreams => {
          const streamExists = prevStreams.some(
            streamInfo => streamInfo.senderId === newStreamInfo.senderId,
          );
          if (!streamExists) {
            return [...prevStreams, newStreamInfo];
          }
          return prevStreams;
        });
      }
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socketManager.onPastSendAnswer(answer, creatorId, liveRoom, subRoom);
      this.peerConnections[creatorId] = pc;
    } catch (error) {
      console.error('Error setting remote description:', error);
    }
  }

  async handleSingalingData(data) {
    const {type, userId, answer, candidate} = data;

    switch (type) {
      case 'answer':
        if (this.peerConnections[userId]) {
          const pc = this.peerConnections[userId];
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(answer));
          }
        }
        break;

      case 'icecandidate':
        const iceCandidate = new RTCIceCandidate(candidate);
        if (this.peerConnections[userId]) {
          const pc = this.peerConnections[userId];
          pc.addIceCandidate(iceCandidate);
        }
        break;

      default:
        break;
    }
  }

  async stopRemoteStreamTrack(stream) {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
  }

  async cleanUp(stream, userId) {
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop();
      });
      stream = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        track.stop();
      });
      this.localStream = null;
    }
    // this.closeAllConnections();
    // InCallManager.stop();
    await this.userDisconnectOnPressBack(userId);
  }

  async userDisconnectOnPressBack(userId) {
    console.log('browserId', userId);

    if (userId && this.peerConnections[userId]) {
      this.peerConnections[userId].close();
      delete this.peerConnections[userId];
    } else {
      console.log('NOT FOUND !!');
    }
  }

  closeAllConnections() {
    Object.keys(this.peerConnections).forEach(id => {
      if (this.peerConnections[id]) {
        this.peerConnections[id].getSenders().forEach(sender => {
          if (sender.track) {
            sender.track.stop();
          }
        });
        this.peerConnections[id].ontrack = null;
        this.peerConnections[id].onicecandidate = null;
        this.peerConnections[id].oniceconnectionstatechange = null;
        this.peerConnections[id].onremovetrack = null;
        this.peerConnections[id].onsignalingstatechange = null;
        this.peerConnections[id].close();
        delete this.peerConnections[id];
      }
    });
    this.peerConnections = {};
  }

  // removePeerConnection(socketId) {
  //   const pc = this.peerConnections[socketId];
  //   if (pc) {
  //     pc.pc.close();
  //     delete this.peerConnections[socketId];
  //   }
  // }

  // cleanup() {
  //   Object.values(this.peerConnections).forEach(({pc}) => pc.close());
  //   this.localStream.getTracks().forEach(track => track.stop());
  //   this.peerConnections = {};
  // }
}

const webRTCManager = new WebRTCManager(socketManager);

export default webRTCManager;
