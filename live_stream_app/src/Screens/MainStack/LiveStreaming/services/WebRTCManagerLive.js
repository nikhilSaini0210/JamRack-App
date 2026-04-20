import {
  mediaDevices,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
} from 'react-native-webrtc';
import socketManager from './SocketManager';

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

const mediaConstraints = {
  video: {
    facingMode: {exact: 'environment'},
  },
  audio: true,
};

class WebRTCManagerLive {
  constructor(socketManager) {
    this.socketManager = socketManager;
    this.peerConnections = {};
    this.localStream = null;
    this.pendingCandidates = {};
  }

  async startLocalStream() {
    try {
      this.localStream = await mediaDevices.getUserMedia(mediaConstraints);
      return this.localStream;
    } catch (error) {
      console.error('Error getting local stream:', error);
    }
  }

  // async createPeerConnectionJoinner(
  //   creatorId,
  //   offer,
  //   setRemoteStream,
  //   mainRoom,
  // ) {
  //   const pc = new RTCPeerConnection(configuration);

  //   pc.onicecandidate = event => {
  //     if (event.candidate) {
  //       socketManager.sendIceCandidate(
  //         creatorId,
  //         event.candidate,
  //         mainRoom,
  //         'partType',
  //       );
  //     }
  //   };

  //   pc.oniceconnectionstatechange = () => {
  //     console.log('ICE Connection State Reciver:', pc.iceConnectionState);
  //   };

  //   pc.ontrack = event => {
  //     if (event.streams && event.streams[0]) {
  //       console.log('Received remote stream:', event.streams[0]);
  //       setRemoteStream(event.streams[0]); // Ensure this updates your UI state
  //     } else {
  //       console.log('No stream found in ontrack event');
  //     }
  //   };

  //   try {
  //     await pc.setRemoteDescription(new RTCSessionDescription(offer));
  //     const answer = await pc.createAnswer();
  //     await pc.setLocalDescription(answer);

  //     socketManager.sendAnswer(creatorId, answer, mainRoom);
  //     this.peerConnections[creatorId] = pc;
  //   } catch (error) {
  //     console.error('Error setting remote description:', error);
  //   }
  // }

  async createPeerConnectionJoinner(
    creatorId,
    offer,
    setRemoteStream,
    mainRoom,
    setErrorMsg,
    connected,
  ) {
    const pc = new RTCPeerConnection(configuration);
    console.log('onicecandidate-------------------');

    // pc.retryCount = pc.retryCount || 0;

    pc.onicecandidate = event => {
      if (event.candidate) {
        socketManager.sendIceCandidate(
          creatorId,
          event.candidate,
          mainRoom,
          'partType',
        );
      }
    };

    console.log('After-------onicecandidate-------------------');

    pc.onicecandidateerror = async event => {
      console.log('onicecandidateerro-------------------', event);
    };

    pc.onicegatheringstatechange = async event => {
      let connection = event.target;

      console.log(
        'onicegatheringstatechange:  ============>',
        connection,
        '--------->',
        event,
      );

      switch (connection.iceGatheringState) {
        case 'gathering':
          /* collection of candidates has begun */
          console.log(
            'gathering: case: ================>',
            connection,
            'gathering',
          );
          break;
        case 'complete':
          /* collection of candidates is finished */
          console.log('complete case: =============>', connection, 'complete');
          break;
        default:
          console.log('default case: =========================>', connection);
      }
    };

    pc.onnegotiationneeded = event => {
      console.log('onnegotiationneeded------------------->>>>>>', event);
    };

    pc.oniceconnectionstatechange = async () => {
      console.log('ICE Connection State Receiver...:', pc.iceConnectionState);
      connected = true;
      console.log('connected...:', connected);
      if (
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        setErrorMsg(null);
      } else if (pc.iceConnectionState === 'failed') {
        console.log('ICE connection failed. Retrying...');
      }
    };

    pc.ontrack = event => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      } else {
        console.log('No stream found in ontrack event');
      }
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      console.log(
        'Answer-------setRemoteDescription-------------------',
        connected,
      );

      socketManager.sendAnswer(creatorId, answer, mainRoom);
      this.peerConnections[creatorId] = pc;
      // Set a timeout for ICE connection checking
      // iceConnectionTimeout = setTimeout(() => {
      //   if (pc.iceConnectionState === 'checking') {
      //     console.log(
      //       "ICE Connection State is still 'checking' after 5 seconds.",
      //     );

      //     // Emit an event or perform an action here
      //     socketManager.emit('iceConnectionTimeout', {creatorId, mainRoom});
      //   }
      // }, 5000); // 5 seconds timeout
    } catch (error) {
      console.error('Error setting remote description:', error);
    }
  }

  async toggleAudio(isAudio, stream) {
    if (stream) {
      const audioTracks = stream?.getAudioTracks();
      audioTracks.forEach(track => (track.enabled = isAudio));
    }
  }

  async handleSingalingData(data) {
    const {type, userId, answer, candidate: candidateData} = data;

    switch (type) {
      case 'answer':
        if (this.peerConnections[userId]) {
          const pc = this.peerConnections[userId];
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(answer));
            console.log('Remote description set successfully');
            // Process pending ICE candidates
            if (this.pendingCandidates[userId]) {
              for (const candidate of this.pendingCandidates[userId]) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
              }
              this.pendingCandidates[userId] = [];
            }
          } catch (error) {
            console.error('Error setting remote description:', error);
          }
        }
        break;

      case 'icecandidate':
        if (this.peerConnections[userId]) {
          const pc = this.peerConnections[userId];
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(candidateData));
          } else {
            console.log('Queueing ICE candidate');
            if (!this.pendingCandidates[userId]) {
              this.pendingCandidates[userId] = [];
            }
            this.pendingCandidates[userId].push(candidateData);
          }
        }
        break;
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

  async userDisconnectOnPressBack(browserId) {
    console.log('browserId', browserId);

    if (browserId && this.peerConnections[browserId]) {
      this.peerConnections[browserId].close();
      delete this.peerConnections[browserId];
    } else {
      console.log('NOT FOUND !!');
    }
  }

  cleanUp(stream) {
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
    this.closeAllConnections();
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
}

const webRTCManagerLive = new WebRTCManagerLive(socketManager);

export default webRTCManagerLive;
