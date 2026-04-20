import {
  Alert,
  BackHandler,
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useState} from 'react';
import WrapperContainer from '../../../components/WrapperContainer';
import {moderateScale, textScale, width} from '../../../styles/responsiveSize';
import colors from '../../../styles/colors';
import Icon from 'react-native-vector-icons/Ionicons';
import Icons from 'react-native-vector-icons/MaterialIcons';
import ShareIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import fontFamily from '../../../styles/fontFamily';
import RoyalTicket from '../../../assets/svgs/royalTicket.svg';
import BasicTicket from '../../../assets/svgs/basicTicket.svg';
import VipTicket from '../../../assets/svgs/vipTicket.svg';
import Add from '../../../assets/svgs/add.svg';
import Subtract from '../../../assets/svgs/subtract.svg';
import {ButtonComp} from '../../../components/ButtonComp';
import FastImageComp from '../../../components/FastImageComp';
import ModalComp from '../../../components/ModalComp';
import {personUrl} from '../../../utils/config';
import axiosInstance from '../../../utils/axiosInstance';
import {showError, showSucess} from '../../../utils/helperFunctions';
import {useSelector} from 'react-redux';
import {useIsFocused, useNavigation} from '@react-navigation/native';
import LoginFirst from '../../../components/LoginFirst';
import {useStripe} from '@stripe/stripe-react-native';
import {EPermissionTypes} from '../CameraScanner/constants';
import {usePermissions} from '../../../utils/Permission';
import {RESULTS} from 'react-native-permissions';
import {goToSettings} from '../CameraScanner/helpers';
import {CameraScanner} from '../CameraScanner/CameraScanner';
import {Camera} from 'react-native-vision-camera';
import {IOS_SHARED_SECRET} from '@env';
import {
  useIAP,
  requestPurchase,
  isIosStorekit2,
  validateReceiptIos,
  // requestPurchaseWithQuantityIOS,
} from 'react-native-iap';

const imgUrl = '../../../assets/images/jamrack.png';
export default function Subscriptions() {
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  // const {askPermissions} = usePermissions(EPermissionTypes.CAMERA);
  const [cameraShown, setCameraShown] = useState(false);

  const userData = useSelector(state => state.auth.userData);
  const [getTickets, setAllTickets] = useState(undefined);
  const [savedData, setSavedData] = useState(undefined);
  const {products, currentPurchase, finishTransaction, getProducts} = useIAP();
  const [loading, setLoading] = useState(false);
  const [loadingPay, setLoadingPay] = useState(false);

  const UnorderedList = ({texts}) => {
    return (
      <Column>
        {texts.map((t, index) => (
          <Row key={index}>
            <Column
              style={{
                alignSelf: 'flex-start',
                justifyContent: 'flex-start',
                marginRight: moderateScale(8),
                transform: [{scale: 2}],
              }}>
              <Text
                style={{
                  alignSelf: 'flex-start',
                  justifyContent: 'flex-start',
                  color: 'black',

                  // marginLeft: moderateScale(6),
                }}>
                {'\u2022'}
              </Text>
            </Column>
            <Column>
              <Text
                style={{
                  fontFamily: fontFamily.regular,
                  fontSize: textScale(12),
                  color: colors.blackColor,
                  width: moderateScale(110),
                }}>
                {t?.title}
              </Text>
            </Column>
          </Row>
        ))}
      </Column>
    );
  };

  const Column = ({children, style}) => {
    return (
      <View style={[{display: 'flex', flexDirection: 'column'}, style]}>
        {children}
      </View>
    );
  };

  const Row = ({children, style}) => {
    return (
      <View style={[{display: 'flex', flexDirection: 'row'}, style]}>
        {children}
      </View>
    );
  };
  const TextsRoyal = [
    {
      title: 'Live Performance',
      _id: 1,
    },
    {
      title: 'Invite 6 friend (limit)',
      _id: 2,
    },
    {
      title: 'Gift (shirts,caps etc)',
      _id: 3,
    },
  ];

  const TextsVip = [
    {
      title: 'Live Performance',
      _id: 1,
    },
    {
      title: 'Invite 4 friend (limit)',
      _id: 2,
    },
  ];

  const TextsBasic = [
    {
      title: 'Live Performance',
      _id: 1,
    },
    {
      title: 'Invite 2 friend (limit)',
      _id: 2,
    },
  ];

  const productSkus = Platform.select({
    ios: [
      'royal_1',
      'royal_2',
      'royal_3',
      'royal_4',
      'royal_5',
      'vip_1',
      'vip_2',
      'vip_3',
      'vip_4',
      'vip_5',
      'basic_1',
      'basic_2',
      'Basic_3',
      'Basic_4',
      'basic_5',
    ],
    android: [],
    default: [],
  });

  const takePermissions = async () => {
    if (userData === undefined) {
      navigation.navigate('loginfirst');
      return;
    }
    const permission = await Camera.requestCameraPermission();
    console.log('permission', permission);

    if (permission === 'denied') {
      Alert.alert(
        'Permission Denied',
        'Please give permission from settings to continue using camera.',
        [
          {
            text: 'Cancel',
            onPress: () => console.log('Cancel Pressed'),
            style: 'cancel',
          },
          {text: 'Go To Settings', onPress: () => goToSettings()},
        ],
      );
    }
    if (permission === 'granted') {
      setCameraShown(true);
    }
  };

  const handleReadCode = value => {
    console.log(value);
    shareTicketApi(value);
    setCameraShown(false);
  };

  const shareTicketApi = useCallback(
    data => {
      const payload = {
        ticketId: data,
        userId: userData?.data?._id,
      };

      console.log('payload', payload);

      axiosInstance
        .post('ticket/addSharingTicket', payload)
        .then(res => {
          if (res && res.data) {
            if (res.data.status) {
              console.log('res', res.data);
              totalTicketApi();
            }
          }
        })
        .catch(err => {
          if (err && err.response && err.response.data) {
            console.log('err', err.response.data);
            let errResp = err.response.data;
            showError(errResp.message);
          }
        });
      // .finally(() => {
      //   setLoading(false);
      // });
    },
    [totalTicketApi, userData?.data?._id],
  );

  const onHandleTicketShare = useCallback(
    val => {
      if (userData === undefined) {
        showError('Please Login To Share TIckets');
        return;
      }
      navigation.navigate('purticket', {val});
    },
    [navigation, userData],
  );

  useEffect(() => {
    if (userData !== undefined) {
      totalTicketApi();
    } else {
      setAllTickets(undefined);
    }
  }, [userData, isFocused, totalTicketApi]);

  const totalTicketApi = useCallback(async () => {
    try {
      const res = await axiosInstance.get(
        `ticket/getAllTicketsByUser?userId=${userData?.data?._id}`,
      );
      if (res && res.data) {
        if (res?.data?.status) {
          setAllTickets(res.data.data);
        }
      }
    } catch (error) {
      //  console.log('Error fetching user details1:', error);
    }
  }, [userData?.data?._id]);

  const handleGetProducts = async () => {
    try {
      setLoading(true);
      await getProducts({skus: productSkus});
    } catch (error) {
      setLoading(false);
      showError(error);
      console.log({message: 'handleGetProducts', error});
    }
  };

  // const handleBuyProduct = async sku => {
  //   try {
  //     setLoading(true);
  //     await requestPurchase({sku});
  //   } catch (error) {
  //     handleError(error, 'handleBuyProduct');
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const onPressBuyTicket = async () => {
    if (userData !== undefined) {
      const filterTicketsWithQuantity = quantities => {
        return (
          Object.values(quantities).find(ticket => ticket.quantity > 0) || {}
        );
      };

      const result = filterTicketsWithQuantity(quantities);

      const filteredTickets = products.filter(
        ticket =>
          ticket.title === result.ticketKey &&
          ticket.localizedPrice === result.localizedPrice,
      );

      // console.log('filteredTickets', filteredTickets);
      setSavedData(filteredTickets[0]);
      const sku = filteredTickets[0].productId;
      try {
        setLoadingPay(true);
        await requestPurchase({sku});
      } catch (error) {
        handleError(error, 'handleBuyProduct');
      } finally {
        // setLoadingPay(false);
      }
    } else {
      navigation.navigate('loginfirst');
    }
  };

  const handleError = error => {
    setLoadingPay(false);
    console.log('Exception while making Request', error);
  };

  // useEffect(() => {
  //   const checkCurrentPurchase = async () => {
  //     try {
  //       if (
  //         (isIosStorekit2() && currentPurchase?.transactionId) ||
  //         currentPurchase?.transactionReceipt
  //       ) {
  //         await finishTransaction({
  //           purchase: currentPurchase,
  //           isConsumable: true,
  //         });
  //         onApiCall(currentPurchase);
  //       }
  //     } catch (error) {
  //       handleError(error, 'checkCurrentPurchase');
  //     }
  //   };

  //   checkCurrentPurchase();
  // }, [currentPurchase, finishTransaction]);

  useEffect(() => {
    const checkCurrentPurchase = async () => {
      try {
        if (
          (isIosStorekit2() && currentPurchase?.transactionId) ||
          currentPurchase?.transactionReceipt
        ) {
          const receipt = currentPurchase.transactionReceipt;
          if (receipt && Platform.OS === 'ios') {
            let isTestEnvironment = false;
            let appleReceiptResponse;
            try {
              // Initial validation
              appleReceiptResponse = await validateReceiptIos(
                {'receipt-data': receipt, password: IOS_SHARED_SECRET},
                isTestEnvironment,
              );
            } catch (error) {
              if (error?.status === 21002) {
                // Retry with sandbox if sandbox receipt used in production
                isTestEnvironment = true;
                appleReceiptResponse = await validateReceiptIos(
                  {'receipt-data': receipt, password: IOS_SHARED_SECRET},
                  isTestEnvironment,
                );
              } else {
                throw error;
              }
            }

            if (appleReceiptResponse) {
              const {status} = appleReceiptResponse;
              if (status) {
                // Finish the transaction if valid
                await finishTransaction({
                  purchase: currentPurchase,
                  isConsumable: true,
                });
                onApiCall(currentPurchase);
              } else {
                console.warn('Invalid receipt or status:', status);
              }
            }
          }
        }
      } catch (error) {
        handleError(error, 'checkCurrentPurchase');
      }
    };

    checkCurrentPurchase();
  }, [currentPurchase, finishTransaction]);

  // useEffect(() => {
  //   const checkCurrentPurchase = async purchase => {
  //     if (purchase) {
  //       try {
  //         const receipt = purchase.transactionReceipt;
  //         if (receipt) {
  //           if (Platform.OS === 'ios') {
  //             const isTestEnvironment = !__DEV__;
  //             //send receipt body to apple server to validete
  //             const appleReceiptResponse = await validateReceiptIos(
  //               {
  //                 'receipt-data': receipt,
  //                 password: IOS_SHARED_SECRET,
  //               },
  //               isTestEnvironment,
  //             );

  //             //if receipt is valid
  //             if (appleReceiptResponse) {
  //               const {status} = appleReceiptResponse;
  //               if (status) {
  //                 console.log('status', status);

  //                 // navigation.navigate('Home');
  //               }
  //             }
  //             return;
  //           }
  //         }
  //       } catch (error) {
  //         console.log('error', error);
  //       }
  //     }
  //   };
  //   checkCurrentPurchase(currentPurchase);
  // }, [currentPurchase, finishTransaction]);

  useEffect(() => {
    handleGetProducts();
  }, []);

  const onApiCall = async params => {
    console.log(params, 'Call Api Here');
    const myQuantity = params.productId.split('_')[1];
    const myTCType = params.productId.split('_')[0];

    let payload = {
      userId: userData.data._id,
      transactionId: params.transactionId,
      quantity: parseInt(myQuantity, 10),
      price: parseInt(savedData.price, 10),
      ticketType: myTCType,
    };
    // console.log('payload', payload);

    try {
      const res = await axiosInstance.post(
        '/stripe/buyTicketByApplePay',
        payload,
      );

      if (res && res.data) {
        // let resp = res.data;
        showSucess('Ticket Purchase Successful');
        resetMyQuantities();
        setSavedData(undefined);
        setLoadingPay(false);
        totalTicketApi();
      } else {
        throw new Error('No data received from server');
      }
    } catch (err) {
      if (err && err.response && err.response.data) {
        console.log('Error:', err.response.data);
      } else {
        console.log('Error:', err.message);
      }
    }
  };

  const addQuantityKey = products.map(product => ({
    ...product,
    quantity: parseInt(product.productId.match(/\d+$/), 10),
  }));

  const basicTickets = addQuantityKey.filter(product =>
    product.productId.toLowerCase().startsWith('basic'),
  );
  const vipTickets = addQuantityKey.filter(product =>
    product.productId.toLowerCase().startsWith('vip'),
  );
  const royalTickets = addQuantityKey.filter(product =>
    product.productId.toLowerCase().startsWith('royal'),
  );

  const sortByLocalizedPrice = (a, b) => {
    const getPrice = product =>
      parseFloat(product.localizedPrice.replace(/[^0-9.]/g, ''));
    return getPrice(a) - getPrice(b);
  };

  basicTickets.sort(sortByLocalizedPrice);
  vipTickets.sort(sortByLocalizedPrice);
  royalTickets.sort(sortByLocalizedPrice);

  const ticketTypes = [
    {
      name: 'Royal Ticket',
      enumTc: 'Royal',
      price: royalTickets,
      initPrice: 100,
      color: '#BB8A01',
      ticketKey: 'royalTicket',
      component: RoyalTicket,
      texts: TextsRoyal,
    },
    {
      name: 'Vip Ticket',
      enumTc: 'Vip',
      price: vipTickets,
      initPrice: 4,
      color: '#6E6E6E',
      ticketKey: 'vipTicket',
      component: VipTicket,
      texts: TextsVip,
    },
    {
      name: 'Basic Ticket',
      enumTc: 'Basic',
      price: basicTickets,
      initPrice: 2,
      color: '#B2643D',
      ticketKey: 'basicTicket',
      component: BasicTicket,
      texts: TextsBasic,
    },
  ];

  const initializeQuantities = ticketTypes => {
    return ticketTypes.reduce((acc, ticket) => {
      acc[ticket.ticketKey] = {quantity: 0, priceIndex: 0};
      return acc;
    }, {});
  };

  const [quantities, setQuantities] = useState(() =>
    initializeQuantities(ticketTypes),
  );

  const resetMyQuantities = () => {
    setQuantities(initializeQuantities(ticketTypes));
  };

  const increment = (ticketKey, name) => {
    if (products.length === 0) {
      return;
    }

    setQuantities(prevQuantities => {
      const currentTicket = ticketTypes.find(t => t.ticketKey === ticketKey);
      const currentQuantity = prevQuantities[ticketKey]?.quantity || 0;
      const currentIndex = prevQuantities[ticketKey]?.priceIndex || 0;

      const resetQuantities = Object.keys(prevQuantities).reduce((acc, key) => {
        acc[key] = {quantity: 0, priceIndex: 0};
        return acc;
      }, {});

      if (currentQuantity === 0) {
        return {
          ...resetQuantities,
          [ticketKey]: {
            quantity: 1,
            priceIndex: 0,
            localizedPrice: currentTicket.price[0].localizedPrice,
            ticketKey: name,
          },
        };
      }

      if (currentIndex < currentTicket.price.length - 1) {
        const nextIndex = currentIndex + 1;
        return {
          ...resetQuantities,
          [ticketKey]: {
            quantity: currentTicket.price[nextIndex].quantity,
            priceIndex: nextIndex,
            localizedPrice: currentTicket.price[nextIndex].localizedPrice,
            ticketKey: name,
          },
        };
      }

      return prevQuantities;
    });
  };

  // const increment = (ticketKey, name) => {
  //   if (products.length === 0) {
  //     return;
  //   }

  //   setQuantities(prevQuantities => {
  //     const currentTicket = ticketTypes.find(t => t.ticketKey === ticketKey);
  //     const currentQuantity = prevQuantities[ticketKey].quantity;
  //     const currentIndex = prevQuantities[ticketKey].priceIndex;

  //     const resetQuantities = Object.keys(prevQuantities).reduce((acc, key) => {
  //       acc[key] = {quantity: 0, priceIndex: 0};
  //       return acc;
  //     }, {});

  //     if (currentQuantity === 0) {
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: 1,
  //           priceIndex: 0,
  //           localizedPrice: currentTicket.price[0].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }

  //     if (
  //       currentQuantity === 1 &&
  //       currentIndex < currentTicket.price.length - 1
  //     ) {
  //       const nextIndex = currentIndex + 1;
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: currentTicket.price[nextIndex].quantity,
  //           priceIndex: nextIndex,
  //           localizedPrice: currentTicket.price[nextIndex].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }

  //     if (
  //       currentQuantity === 2 &&
  //       currentIndex < currentTicket.price.length - 1
  //     ) {
  //       const nextIndex = currentIndex + 1;
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: currentTicket.price[nextIndex].quantity,
  //           priceIndex: nextIndex,
  //           localizedPrice: currentTicket.price[nextIndex].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }
  //     if (
  //       currentQuantity === 3 &&
  //       currentIndex < currentTicket.price.length - 1
  //     ) {
  //       const nextIndex = currentIndex + 1;
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: currentTicket.price[nextIndex].quantity,
  //           priceIndex: nextIndex,
  //           localizedPrice: currentTicket.price[nextIndex].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }

  //     if (
  //       currentQuantity === 4 &&
  //       currentIndex < currentTicket.price.length - 1
  //     ) {
  //       const nextIndex = currentIndex + 1;
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: currentTicket.price[nextIndex].quantity,
  //           priceIndex: nextIndex,
  //           localizedPrice: currentTicket.price[nextIndex].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }
  //     if (
  //       currentQuantity === 5 &&
  //       currentIndex < currentTicket.price.length - 1
  //     ) {
  //       const nextIndex = currentIndex + 1;
  //       return {
  //         ...resetQuantities,
  //         [ticketKey]: {
  //           quantity: currentTicket.price[nextIndex].quantity,
  //           priceIndex: nextIndex,
  //           localizedPrice: currentTicket.price[nextIndex].localizedPrice,
  //           ticketKey: name,
  //         },
  //       };
  //     }

  //     return prevQuantities;
  //   });
  // };

  const decrement = (ticketKey, name) => {
    if (products.length === 0) {
      return;
    }

    setQuantities(prevQuantities => {
      const currentTicket = ticketTypes.find(t => t.ticketKey === ticketKey);
      const currentIndex = prevQuantities[ticketKey].priceIndex;

      if (currentIndex > 0) {
        const prevIndex = currentIndex - 1;
        const prevQuantity = currentTicket.price[prevIndex].quantity;
        return {
          ...prevQuantities,
          [ticketKey]: {
            quantity: prevQuantity,
            priceIndex: prevIndex,
            localizedPrice: currentTicket.price[prevIndex].localizedPrice,
            ticketKey: name,
          },
        };
      } else {
        const updatedQuantity = Math.max(
          prevQuantities[ticketKey].quantity - 1,
          0,
        );
        return {
          ...prevQuantities,
          [ticketKey]: {
            quantity: updatedQuantity,
            priceIndex: currentIndex,
            localizedPrice: currentTicket.price[0].localizedPrice,
            ticketKey: name,
          },
        };
      }
    });
  };

  const {basicTicket, royalTicket, vipTicket} = quantities;

  const getButtonTitle = () => {
    if (basicTicket.quantity > 0) {
      return basicTicket.localizedPrice || 'Buy Ticket';
    } else if (royalTicket.quantity > 0) {
      return royalTicket.localizedPrice || 'Buy Ticket';
    } else if (vipTicket.quantity > 0) {
      return vipTicket.localizedPrice || 'Buy Ticket';
    }
    return 'Buy Ticket';
  };

  return (
    // <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
    // {products.map((product, index) => (
    //   <TouchableOpacity
    //     onPress={() => handleBuyProduct(product.productId)}
    //     style={{
    //       backgroundColor: '#D2D2D2',
    //       padding: 20,
    //       margin: 10,
    //       width: 250,
    //       borderRadius: 10,
    //     }}
    //     key={index}>
    //     <Text style={{alignSelf: 'center', color: '#000', fontWeight: '700'}}>
    //       {product?.title} for <Text>{product?.localizedPrice}</Text>
    //     </Text>
    //   </TouchableOpacity>
    // ))}
    //   {/* <Button title="Purchase" onPress={handlePurchase} /> */}
    // </View>

    <WrapperContainer>
      {!userData !== undefined ? (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              // justifyContent: 'space-between',
              marginTop: moderateScale(12),
              paddingHorizontal: moderateScale(12),
            }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('performance')}>
              <Image
                source={require(imgUrl)}
                style={{
                  width: moderateScale(44),
                  height: moderateScale(44),
                }}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <Text
              style={{
                color: colors.whiteColor,
                fontFamily: fontFamily.semiBold,
                fontSize: textScale(20),
                textTransform: 'capitalize',
                marginLeft: moderateScale(10),
              }}>
              Ticket
            </Text>

            <TouchableOpacity
              onPress={takePermissions}
              style={{flex: 1, flexDirection: 'row', alignItems: 'center'}}>
              <View
                style={{
                  position: 'absolute',
                  zIndex: 10,
                  right: moderateScale(0),
                }}>
                <Icons
                  name="qr-code-scanner"
                  color={colors.whiteColor}
                  size={32}
                />
              </View>
            </TouchableOpacity>
          </View>
          {/* <View style={{paddingHorizontal: moderateScale(12)}}>
            <Text style={[styles.labelStyle, {marginTop: moderateScale(16)}]}>
              Ticket
            </Text>
          </View> */}
          <View style={{padding: moderateScale(10)}}>
            {ticketTypes.map((ticket, index) => {
              return (
                <View key={index} style={{marginBottom: moderateScale(16)}}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-around',
                    }}>
                    <ticket.component />
                    <View
                      style={{
                        position: 'absolute',
                        padding: moderateScale(6),
                        marginLeft: moderateScale(10),
                        left: moderateScale(8),
                      }}>
                      <Text style={styles.textStyle}>{ticket.name}</Text>
                      <UnorderedList texts={ticket.texts} />
                      <View
                        style={{flexDirection: 'row', alignItems: 'center'}}>
                        <Text
                          style={[styles.textStyle, {fontSize: textScale(14)}]}>
                          Tickets:
                        </Text>
                        <View style={{backgroundColor: ticket.color}}>
                          <Text
                            style={{
                              fontSize: textScale(12),
                              fontFamily: fontFamily.bold,
                              color: colors.whiteColor,
                              borderWidth: 1,
                              borderRadius: moderateScale(4),
                              paddingHorizontal: moderateScale(6),
                            }}>
                            {getTickets !== undefined
                              ? getTickets[ticket.ticketKey + 'No']
                              : 0}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => onHandleTicketShare(ticket.enumTc)}>
                          <ShareIcon
                            name="share-circle"
                            size={24}
                            color={ticket.color}
                            style={{marginLeft: moderateScale(8)}}
                          />
                        </TouchableOpacity>
                      </View>
                      <View
                        style={{
                          position: 'absolute',
                          right:
                            Platform.OS === 'ios'
                              ? moderateScale(-70)
                              : moderateScale(-75),
                          top: '35%',
                        }}>
                        <View style={{alignItems: 'center'}}>
                          <Text style={styles.textStyle1}>Price</Text>
                          <View style={{backgroundColor: ticket.color}}>
                            <Text
                              style={{
                                fontSize: textScale(14),
                                fontFamily: fontFamily.bold,
                                color: colors.whiteColor,
                                borderWidth: 1,
                                borderRadius: moderateScale(4),
                                paddingHorizontal: moderateScale(6),
                              }}>
                              ${ticket.initPrice}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        padding: moderateScale(4),
                        backgroundColor: colors.whiteColor,
                        borderRadius: moderateScale(4),
                        borderWidth: 1,
                        borderColor: colors.themeColor,
                      }}>
                      <TouchableOpacity
                        onPress={() => decrement(ticket.ticketKey, ticket.name)}
                        style={{
                          justifyContent: 'center',
                          //paddingHorizontal: moderateScale(2),
                          paddingVertical: moderateScale(4),
                        }}>
                        <Subtract />
                      </TouchableOpacity>
                      <Text style={styles.btnTextStyle}>
                        {quantities[ticket.ticketKey].quantity}
                      </Text>
                      <TouchableOpacity
                        onPress={() => increment(ticket.ticketKey, ticket.name)}
                        style={{
                          justifyContent: 'center',
                          //  paddingHorizontal: moderateScale(2),
                          paddingVertical: moderateScale(4),
                        }}>
                        <Add />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
          {/* {products.map((product, index) => (
            <TouchableOpacity
              // onPress={() => handleBuyProduct(product.productId)}
              style={{
                backgroundColor: '#D2D2D2',
                // padding: 20,
                // margin: 10,
                // width: 250,
                // borderRadius: 10,
              }}
              key={index}>
              <Text
                style={{alignSelf: 'center', color: '#000', fontWeight: '700'}}>
                {product?.title} for <Text>{product?.localizedPrice}</Text>
              </Text>
            </TouchableOpacity>
          ))} */}
          {(basicTicket.quantity > 0 ||
            royalTicket.quantity > 0 ||
            vipTicket.quantity > 0) && (
            <View
              style={{
                marginHorizontal: moderateScale(52),
              }}>
              <ButtonComp
                title={getButtonTitle()}
                isLoading={loadingPay}
                disabled={loadingPay}
                height={moderateScale(37)}
                onPress={() => onPressBuyTicket()}
              />
            </View>
          )}
        </>
      ) : (
        <LoginFirst />
      )}
      {cameraShown && (
        <CameraScanner
          setIsCameraShown={setCameraShown}
          onReadCode={handleReadCode}
        />
      )}
    </WrapperContainer>
  );
}

const styles = StyleSheet.create({
  buttonContainer: {
    borderRadius: moderateScale(12),
    padding: moderateScale(10),
    backgroundColor: colors.themeColor,
  },

  nameStyle: {
    fontSize: textScale(16),
    fontFamily: fontFamily.semiBold,
    color: colors.whiteColor,
    textTransform: 'capitalize',
  },
  input1: {
    height: moderateScale(44),
    backgroundColor: colors.blackColor,
    borderRadius: moderateScale(12),
    padding: moderateScale(12),
    marginHorizontal: moderateScale(12),
    fontFamily: fontFamily.medium,
    fontSize: textScale(14),
  },
  price: {
    fontSize: textScale(14),
    fontFamily: fontFamily.bold,
    color: colors.whiteColor,
    borderRadius: moderateScale(4),
    paddingHorizontal: moderateScale(6),
  },
  placeStyle: {
    fontSize: textScale(12),
    fontFamily: fontFamily.regular,
    color: colors.whiteColor,
    textTransform: 'capitalize',
  },
  dateStyle: {
    fontSize: textScale(14),
    fontFamily: fontFamily.bold,
    color: colors.themeColor,
  },
  textStyle: {
    fontSize: textScale(14),
    fontFamily: fontFamily.bold,
    color: colors.blackColor,
    // textAlign: 'center',
    // textTransform: 'capitalize',
  },
  textStyle1: {
    fontSize: textScale(14),
    fontFamily: fontFamily.bold,
    color: colors.blackColor,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  btnStyle: {
    padding: moderateScale(13),
    flex: 1,
    borderRadius: moderateScale(26),
  },
  modalStyle: {
    // minHeight: moderateScale(480),
    height: Platform.OS === 'ios' ? moderateScale(650) : moderateScale(640),
    borderTopRightRadius: moderateScale(8),
    borderTopLeftRadius: moderateScale(8),
    paddingBottom: moderateScale(12),
  },
  lineStyle: {
    borderBottomWidth: 0.7,
    borderBottomColor: '#129826',
    marginTop: moderateScale(10),
    marginBottom: moderateScale(10),
    margin: moderateScale(20),
  },
  btnTextStyle: {
    fontSize: textScale(14),
    fontFamily: fontFamily.bold,
    width: moderateScale(40),
    textAlign: 'center',
    color: colors.blackColor,
    paddingHorizontal: moderateScale(2),
    paddingVertical: moderateScale(4),
  },
  input: {
    height: moderateScale(42),
    backgroundColor: colors.blackColor,
    flex: 1,
    borderWidth: 1,
    borderColor: colors.themeColor,
    borderRadius: moderateScale(26),
    paddingLeft: moderateScale(34),
    fontSize: textScale(16),
    color: colors.whiteColor,
    fontFamily: fontFamily.medium,
    marginLeft: moderateScale(7),
    marginRight: moderateScale(7),
  },
  labelStyle: {
    fontFamily: fontFamily.semiBold,
    color: colors.whiteColor,
    fontSize: textScale(18),
  },
});
