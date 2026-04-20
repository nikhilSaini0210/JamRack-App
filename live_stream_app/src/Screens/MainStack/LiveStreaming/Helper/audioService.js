import RNCallKeep from 'react-native-callkeep';
import webRTCManager from '../services/WebRTCManager';

export const setupAudioHandlers = async () => {
  RNCallKeep.setup({
    ios: {appName: 'JamRack'},
    android: {
      alertTitle: 'Premissions required',
      alertDescription: 'Please allow the app to access your microphone',
      cancelButton: 'Cancel',
      okButton: 'Ok',
    },
  });
  // AudioFocusModule .requestFocus({stopOthers: true});

  RNCallKeep.addEventListener('didDisplayIncomingCall', async () => {
    console.log('Incoming call detected');
    await webRTCManager.startLocalStream(true, true);
  });
  RNCallKeep.addEventListener('didEndCall', async () => {
    console.log('Call ended');
    await webRTCManager.startLocalStream(true, false);
  });
  // AudioFocus.onFocusLost(async () => {
  //   console.log('Audio focus lost');
  //   await webRTCManager.startLocalStream(true, true);
  // });
  // AudioFocus.onFocusGained(async () => {
  //   console.log('Audio focus gained');
  //   await webRTCManager.startLocalStream(true, true);
  // });
};

export const cleanupSetupAudioHandler = () => {
  RNCallKeep.removeEventListener('didDisplayIncomingCall');
  RNCallKeep.removeEventListener('didEndCall');
  // AudioFocus.releaseFocus();
};
