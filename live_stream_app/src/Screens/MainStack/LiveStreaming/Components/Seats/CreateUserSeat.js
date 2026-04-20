import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React from 'react';
import {addImage} from '../../Helper/Images';
import socketManager from '../../services/SocketManager';
import OccupiedSeats from './OccupiedSeats';
import {useStream} from '../../context/StreamContext';
import colors from '../../../../../styles/colors';

const CreateUserSeat = ({
  noOfSeats,
  seatNo,
  onPress,
  userInSubRoom,
  localStream,
  remoteStreams,
  subRoom,
  mainRoomUsers,
  isLoadingSubRoom,
}) => {
  // const {seatNoback} = useStream();

  const emptyArray = Array.from({length: noOfSeats});
  const screenWidth = Dimensions.get('window').width;
  const screenHeight = Dimensions.get('window').height / 2.2;
  const numColumns = 2;
  const numRows = Math.ceil(emptyArray.length / numColumns);
  const itemHeight = screenHeight / numRows;

  // console.log('userInSubRoom', userInSubRoom);
  // console.log('mainRoomUsers', mainRoomUsers);

  const renderItem = ({index}) => {
    const userAtSeat =
      userInSubRoom.length > 0 &&
      userInSubRoom.find(user => user.seatNumber === index);
    const currentUser =
      userInSubRoom.length > 0 &&
      userInSubRoom.find(user => user.userSocketId === socketManager.socket.id);

    // const findSeatNumber = username => {
    //   const user =
    //     userInSubRoom.length > 0 &&
    //     userInSubRoom.find(item => item.userName === username);
    //   return user ? user.seatNumber : null;
    // };

    // const seatNumber = findSeatNumber(usernameback); //change to usernameback

    return (
      <View
        style={[
          styles.itemContainer,
          {width: screenWidth / numColumns, height: itemHeight},
        ]}>
        {subRoom.length > 0 && userAtSeat ? (
          <OccupiedSeats
            userAtSeat={userAtSeat}
            seatNo={seatNo}
            currentUser={currentUser}
            currentUserId={socketManager.socket.id}
            remoteStreams={remoteStreams}
            localStream={localStream}
            mainRoomUsers={mainRoomUsers}
            loadingSubRoom={isLoadingSubRoom}
          />
        ) : (
          <TouchableOpacity onPress={() => onPress(index)}>
            <Image source={addImage} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <FlatList
      data={emptyArray}
      renderItem={renderItem}
      keyExtractor={(item, index) => index.toString()}
      numColumns={numColumns}
      scrollEnabled={false}
    />
  );
};

export default CreateUserSeat;

const styles = StyleSheet.create({
  itemContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: 'gold',
  },
  name1: {
    color: 'white',
    fontSize: 14,
    fontWeight: '900',
  },
});
