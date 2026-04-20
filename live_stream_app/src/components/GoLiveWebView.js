import React, {useCallback, useEffect, useRef, useState} from 'react';
import {SafeAreaView, StyleSheet, Text, Button, View} from 'react-native';
import {WebView} from 'react-native-webview';
import {useSelector} from 'react-redux';
import {IFRAME_URL} from '@env';
import socketManager from '../Screens/MainStack/LiveStreaming/services/SocketManager';
import {useStream} from '../Screens/MainStack/LiveStreaming/context/StreamContext';

const GoLiveWebView = ({contentId, mainRoomName, isAudio, isFlip}) => {
  const webViewRef = useRef(null);
  const {setArtistBack, setArtistUserId, artistUserId} = useStream();
  const userData = useSelector(state => state.auth.userData);
  const {reloadLive, setReloadLive} = useStream();
  // const [reloadLive, setReloadLive] = useState(false);
  let isFlipCam = true;

  const handleReload = useCallback(async () => {
    if (webViewRef.current) {
      console.log('work');
      socketManager.ongoLiveRoom(mainRoomName, isAudio, isFlipCam);
      webViewRef.current.reload();
      setReloadLive(true);
      setArtistBack(null);
      setArtistUserId(null);
    }
  }, [
    isAudio,
    isFlipCam,
    mainRoomName,
    setArtistBack,
    setArtistUserId,
    setReloadLive,
  ]);

  // const ArtictDisconnectFromTheNativeLiveRoom = useCallback(
  //   async ({userId}) => {
  //     console.log('CONNECTED --------------------', reloadLive, userId);
  //     setArtistBack(null);
  //     if (!reloadLive && userId === userData?.data?._id) {
  //       handleReload();
  //     }
  //   },
  //   [handleReload, reloadLive, setArtistBack, userData?.data?._id],
  // );

  useEffect(() => {
    if (reloadLive) {
      const intervalId = setInterval(() => {
        setReloadLive(false);
      }, 5000);
      return () => clearInterval(intervalId);
    }
  }, [reloadLive, setReloadLive]);

  // useEffect(() => {
  //   console.log('RUNNING---------------------------------');

  //   socketManager.reconnectArtistLive(ArtictDisconnectFromTheNativeLiveRoom);
  //   return () => {
  //     socketManager.socket.off(
  //       'artist-reconnected-app',
  //       ArtictDisconnectFromTheNativeLiveRoom,
  //     );
  //   };
  // }, [ArtictDisconnectFromTheNativeLiveRoom]);

  useEffect(() => {
    if (artistUserId !== null) {
      if (!reloadLive && artistUserId === userData?.data._id) {
        handleReload();
      }
    }
  }, [artistUserId, handleReload, reloadLive, userData?.data._id]);

  useEffect(() => {
    console.log('artistUserId-----------------------------', artistUserId);
  }, [artistUserId]);

  const liveStreamUrl = `${IFRAME_URL}/${userData?.data?._id}/${contentId}/${mainRoomName}/${isAudio}/${isFlipCam}`;

  return (
    <SafeAreaView style={{flex: 1}}>
      <WebView
        ref={webViewRef}
        style={{flex: 1}}
        source={{uri: liveStreamUrl}}
        mediaCapturePermissionGrantType="grant"
        userAgent="Mozilla/5.0 (Macintosh; Intel Mac OS X 13_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36"
        startInLoadingState
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        thirdPartyCookiesEnabled
        allowsProtectedMedia
        allowUniversalAccessFromFileURLs
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        webviewDebuggingEnabled={true}
        injectedJavaScript={`
          const videos = document.querySelectorAll('video');
          videos.forEach(video => {
            video.setAttribute('playsinline', '');
            video.setAttribute('webkit-playsinline', '');
          });
          true; // This ensures the script has been executed
        `}
      />
    </SafeAreaView>
  );
};

export default GoLiveWebView;
