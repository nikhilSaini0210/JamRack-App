import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {RTCView} from 'react-native-webrtc';
import colors from '../../../../../styles/colors';

const RemoteStreamView = ({
  isVideo,
  seatNumber,
  userId,
  remoteStreams,
  userName,
  seatNo,
  isLoadingRoom,
}) => {
  const userStream =
    remoteStreams.length > 0 &&
    remoteStreams.find(
      stream =>
        stream?.senderId === userId && stream?.seatNumber === seatNumber,
    );

  const setStreamVolume = stream => {
    // const audioTrack = stream.getAudioTracks()[0];
    // audioTrack._setVolume(10);
    return true;
  };

  return (
    <>
      {isVideo && userStream && seatNo === null ? (
        <RTCView
          mirror={true}
          streamURL={
            setStreamVolume(userStream?.stream) && userStream?.stream.toURL()
          }
          style={styles.videoContainer}
          objectFit="cover"
          key={userStream?.senderId}
          zOrder={0}
        />
      ) : (
        <>
          {seatNo !== null || !userStream?.stream || isLoadingRoom ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
              <ActivityIndicator color={colors.themeColor} size="small" />
            </View>
          ) : (
            <View style={styles.nameContainer}>
              <Text style={styles.name}>{userName.toUpperCase()}</Text>
            </View>
          )}
        </>
      )}
    </>
  );
};

export default RemoteStreamView;

const styles = StyleSheet.create({
  videoContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: 'orange',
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
  name1: {
    color: 'white',
    fontSize: 14,
    fontWeight: '900',
  },
});
