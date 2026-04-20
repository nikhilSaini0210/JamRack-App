import {
  ActivityIndicator,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import WrapperContainer from '../../components/WrapperContainer';
import {
  height,
  moderateScale,
  textScale,
  width,
} from '../../styles/responsiveSize';
import colors from '../../styles/colors';
import fontFamily from '../../styles/fontFamily';
import DeviceInfo from 'react-native-device-info';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
const SplashScreen = () => {
  const image = '../../assets/images/jamRacklogo.png';
  const currentVersion = DeviceInfo.getVersion();
  const insets = useSafeAreaInsets();
  return (
    <WrapperContainer>
      <View style={styles.container}>
        <StatusBar hidden />
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
          <Image
            source={require(image)}
            resizeMode="cover"
            style={{width: width * 0.9, height: 120}}
          />
        </View>
        <Text style={[styles.txtStyle, {bottom: insets.bottom + 12}]}>
          {currentVersion}
        </Text>
      </View>
    </WrapperContainer>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  jamColor: {
    color: colors.whiteColor,
    fontFamily: fontFamily.bold,
    fontSize: textScale(42),
    marginLeft: moderateScale(8),
  },
  txtStyle: {
    color: colors.whiteColor,
    fontFamily: fontFamily.semiBold,
    fontSize: textScale(12),
    position: 'absolute',
  },
});
