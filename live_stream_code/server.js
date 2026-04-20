const express = require("express");
const { Server } = require("socket.io");
const { createServer } = require("http");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const fsPromises = require("fs").promises;
const VideoModel = require("./models/Video");
// const connectDB = require("./config/db");
const logger = require("./config/logger");
const axios = require("axios");
// const { uploadToS3 } = require("./util/s3Upload.js");
const { v4: uuidv4 } = require("uuid");
const AWS = require("aws-sdk");
const { exec } = require("child_process");
const Bull = require("bull");
const Redis = require("ioredis");
const schedule = require('node-schedule');
const config = require('./config/config')

const port = config.port || 6003;

const BACK_END_URL = "https://dev-api.jamrack.net/v1/content";
// const BACK_END_URL = "https://prod-api.jamrack.net/v1/content";

let s3PastLiveVideoFolder = "A_Past_Live_Video";
const bucketName = "jamrack-app-prod-bucket";

AWS.config.update({

  region: "us-east-2",
});

// Redis-based queue setup
const chunkMergerQueue = new Bull("chunkMergerQueue", {
  redis: { host: "127.0.0.1", port: 6379 },
});

const s3 = new AWS.S3();

const app = express();
const server = createServer(app);

global.__basedir = __dirname;
global.appRoot = path.resolve(__dirname);

const storage = multer.memoryStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, "uploads");
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    cb(null, file.fieldname + "-" + uuidv4() + path.extname(file.originalname));
  },
});

const upload = multer({ storage: storage });
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


const io = new Server(server, {
  cors: {
    origin: "*", // Ensure this matches the frontend URL
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
});

// Ensure app-level CORS matches the Socket.IO configuration
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true,
  })
);

const setRedisData = async (key, value) => {
  try {
    await redis.set(key, JSON.stringify(value));
    console.log(`Data set successfully for key: ${key}`);
  } catch (error) {
    console.error("Error setting data in Redis:", error);
  }
}

const getRedisData = async (key) => {
  try {
    const data = await redis.get(key);
    if (data) {
      return JSON.parse(data);
    }
    return null;
  } catch (error) {
    console.error("Error getting data from Redis:", error);
    return null;
  }
}

const deleteRedisData = async (key) => {
  try {
    const result = await redis.del(key);
    if (result) {
      console.log(`Data deleted successfully for key: ${key}`);
    } else {
      console.log(`No data found to delete for key: ${key}`);
    }
  } catch (error) {
    console.error("Error deleting data from Redis:", error);
  }
}

// Main array
let initialAllUserSocket = [];

// const mainRoom = "main-room";
let mainRoom = [];
let mainUserList = [];
let userInSubRoom = [];
let subRoomNames = [];

//<==== past live array ===>
let pastLiveMainRoom = [];
let pastUserList = [];
let userInPastSubRoom = [];
let pastSubRoomNames = [];

const initializeFromRedis = async (key, variableName) => {
  try {

    logger.info("**************************8----------- Intilize function call ---------------- *****888888888")
    logger.info(`key : ${key}`)
    logger.info(`variableName : ${JSON.stringify(variableName)}`)

    const dataFromRedis = await getRedisData(key);

    logger.info(`----------- data form radisssssss ---------------- ${variableName}`);
    logger.info(JSON.stringify(dataFromRedis));

    if (variableName == "initialAllUserSocket") {
      initialAllUserSocket = dataFromRedis ?? [];
    } else if (variableName == "mainRoom") {
      mainRoom = dataFromRedis ?? [];
    } else if (variableName == "mainUserList") {
      mainUserList = dataFromRedis ?? [];
    } else if (variableName == "subRoomNames") {
      subRoomNames = dataFromRedis ?? [];
      logger.info("sssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss")
      logger.info(JSON.stringify(subRoomNames))
    } else if (variableName = "userInSubRoom") {
      userInSubRoom = dataFromRedis ?? []
    } else {
      logger.info(`initializeFromRedis | Variable name not found`);
    }

  } catch (error) {
    logger.info(`Error initializing ${variableName} from Redis:`);
    logger.info(JSON.stringify(error.message));
  }
};


const preInitializedRedis = async () => {

  await initializeFromRedis("initialAllUserSocket", "initialAllUserSocket");
  await initializeFromRedis("mainRoom", "mainRoom");
  await initializeFromRedis("mainUserList", "mainUserList");
  await initializeFromRedis("userInSubRoom", "userInSubRoom");
  await initializeFromRedis("subRoomNames", "subRoomNames");

  logger.info("-----------------------Fist time initialization initialAllUserSocket-------------------------------")
  logger.info(JSON.stringify(initialAllUserSocket))
  logger.info("-----------------------Fist time initialization mainRoom-------------------------------")
  logger.info(JSON.stringify(mainRoom))
  logger.info("-----------------------Fist time initialization mainUserList-------------------------------")
  logger.info(JSON.stringify(mainUserList))
  logger.info("-----------------------Fist time initialization userInSubRoom-------------------------------")
  logger.info(JSON.stringify(userInSubRoom))
  logger.info("-----------------------Fist time initialization subRoomNames-------------------------------")
  logger.info(JSON.stringify(subRoomNames))
  console.log("intializes   -------------->>>");
  logger.info("Data intialized first time outside.")
};


const initialSocketJoined = async (socket, data) => {

  const { socketId, deviceId, userId, from } = data;

  //Handling native side socket users
  if (userId && from) {
    initialAllUserSocket = initialAllUserSocket.filter(
      (user) => user.userId !== userId
    );

    // Add the user with the new socket ID
    initialAllUserSocket.push({
      initialId: socket.id,
      userId: userId,
      liveCreator: false,
      deviceId: deviceId,
      disconnectTime: null,
      disconnectStatus: false
    });

    // Set initialAllUserSocket in redis
    await setRedisData("initialAllUserSocket", initialAllUserSocket);

    console.log("init-connect", initialAllUserSocket.length);
    console.log("init-connect", initialAllUserSocket);

    logger.info(`init-connect ${initialAllUserSocket.length}`);
    logger.info(`init-connect ${initialAllUserSocket}`);

    // Emit the updated list to all users except the newly connected one
    socket.broadcast.emit("init-list", initialAllUserSocket);

    // Emit the list to the newly connected user
    socket.emit("init-list", initialAllUserSocket);
  } else {
    logger.info(`initialSocketJoined | UserId`);
  }
};


const findAndUpdateSocketIdForArtist = async (userId, isFrom, socket) => {
  try {
    // Find all users with the given userId
    const matchedUsers = mainUserList.filter(user => user.userId === userId);

    console.log('------------------------------updating main user dlist------------------------------')
    console.log(matchedUsers)
    if (matchedUsers.length > 0) {
      matchedUsers.forEach(user => {
        // Update socket IDs based on the platform
        if (isFrom === "native") {
          user.mainRoomNativeeCreatorId = socket.id;
          user.disconnectTime = null;
          user.disconnectStatus = false;
        } else if (isFrom === "browser") {
          user.mainRoomCreatorId = socket.id;
          user.disconnectTime = null;
          user.disconnectStatus = false;
          user.browserDisconnect = false;
        }

        // Ensure the user is part of the room
        socket.join(user.mainRoom);

        console.log(`Updated user ${user.userId} in room ${user.mainRoom} with socket ID ${socket.id}`);
        logger.info(`Updated user ${user.userId} in room ${user.mainRoom} with socket ID ${socket.id}`);
      });

      // Get the room name from the first matched user (assuming all have the same room)
      const roomName = matchedUsers[0].mainRoom;

      // Get the updated user list for the room
      const updatedUserList = mainUserList.filter(user => user.mainRoom === roomName);

      // Emit the updated user list to the specific socket
      io.to(socket.id).emit("update-user-list", updatedUserList);

      // Notify all users in the room with the updated list
      io.to(roomName).emit("update-user-list", updatedUserList);
      console.log(`Emitted updated user list to room ${roomName}`);
      logger.info(`Emitted updated user list to room ${roomName}`);

      // Notify browser users if a native user joins
      matchedUsers.forEach(user => {
        const browserId = user.mainRoomCreatorId;
        if (browserId && isFrom === "native") {
          logger.info(`Notifying browser user with ID ${browserId} about new native user with ID ${socket.id}`);
          io.to(browserId).emit("newUserJoined", socket.id);
        }
      });
    } else {
      console.log(`No users found with userId ${userId}`);
      logger.info(`No users found with userId ${userId}`);
    }
  } catch (error) {
    console.error(`Error in findAndUpdateSocketIdForArtist: ${error.message}`);
    logger.error(`Error in findAndUpdateSocketIdForArtist: ${error.message}`);
  }
};


const findAndUpdateSocketIdForTicketHolder = async (deviceId, isFrom, socket) => {

  const userIndexMainUserList = mainUserList.findIndex((user) => user.deviceId === deviceId);

  if (userIndexMainUserList !== -1) {

    mainUserList[userIndexMainUserList].userSocketId = socket.id;
    mainUserList[userIndexMainUserList].disconnectTime = null;
    mainUserList[userIndexMainUserList].disconnectStatus = false;

    const roomName = mainUserList[userIndexMainUserList].mainRoom;
    // Filter the list of users in the same room
    const updatedUserList = mainUserList.filter((listUser) => listUser.mainRoom === roomName);
    // Emit updated user list to the specific socket
    socket.join(roomName);
    io.to(socket.id).emit("update-user-list", updatedUserList);
    console.log(`mainUserList: Updated socketId for deviceId ${deviceId} to ${socket.id}`);
    logger.info(`mainUserList: Updated socketId for deviceId ${deviceId} to ${socket.id}`);
    // Emit updated user list to all users in the room
    io.to(roomName).emit("update-user-list", updatedUserList);
    console.log(`mainUserList: Emitted updated user list to room ${roomName}`);
    logger.info(`mainUserList: Emitted updated user list to room ${roomName}`);

    let browserId = mainUserList[userIndexMainUserList]?.mainRoomCreatorId;

    if (browserId && isFrom == "native") {
      logger.info(`mainUserList: BrowserId ${browserId},  New sokcet id: ${socket.id} &&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&`);
      io.to(browserId).emit("newUserJoined", socket.id);
    }

  } else {
    console.log(`mainUserList: No user found with deviceId ${deviceId}`);
    logger.info(`mainUserList: No user found with deviceId ${deviceId}`);
  }
}

io.on("connection", async (socket) => {

  const deviceId = socket.handshake.query.deviceId;

  socket.on("user-joined", async (data) => {

    try {
      logger.info(`UserJoined Data | User is joined successfully ${JSON.stringify(data)}`);

      const userId = data.userId;
      const isFrom = data.from;

      await initialSocketJoined(socket, data);

      const userIndexmainRoom = mainRoom.findIndex((user) => user.artistId === userId);

      if (userIndexmainRoom !== -1) {
        let roomName = mainRoom[userIndexmainRoom].mainRoom;
        if (isFrom == "native") {
          mainRoom[userIndexmainRoom].creatorSocketId = socket.id;
          mainRoom[userIndexmainRoom].nativeSocketId = socket.id;
          mainRoom[userIndexmainRoom].disconnectTime = null;
          mainRoom[userIndexmainRoom].disconnectStatus = false;

        }

        socket.join(roomName);

        if (isFrom == "browser") {
          mainRoom[userIndexmainRoom].browserSocketId = socket.id;
          mainRoom[userIndexmainRoom].disconnectTime = null;
          mainRoom[userIndexmainRoom].disconnectStatus = false;
          mainRoom[userIndexmainRoom].browserDisconnect = false;

          io.to(roomName).emit("artist_reconnect_for_live", {
            message: "Connected",
          }); 
        }

        if (isFrom == "native") {
          // TODO:: send specifiucally for socket id insted of all 
          io.emit("artist-reconnected-app", {
            userId: userId,
            message: "Artist joined from native side refresh the web view if required",
          });
        }

        console.log(`mainRoom : Updated socketId for userId ${userId} to ${socket.id}`);
        logger.info(`mainRoom: Updated socketId for userId ${userId} to ${socket.id}`);
      } else {
        console.log(`mainRoom : No user found with userId ${deviceId}`);
        logger.info(`mainRoom : No user found with userId ${deviceId}`);
      }

      await findAndUpdateSocketIdForArtist(userId, isFrom, socket);
      await findAndUpdateSocketIdForTicketHolder(deviceId, isFrom, socket);

      const userIndexUserInSubRoom = userInSubRoom.findIndex((user) => user.deviceId === deviceId);

      if (userIndexUserInSubRoom !== -1) {
        // Update the user's socket ID
        userInSubRoom[userIndexUserInSubRoom].userSocketId = socket.id;
        userInSubRoom[userIndexUserInSubRoom].disconnectStatus = false;
        userInSubRoom[userIndexUserInSubRoom].disconnectTime = null;
        const roomName = userInSubRoom[userIndexUserInSubRoom]?.roomName;
        const mainRoom = userInSubRoom[userIndexUserInSubRoom]?.mainRoom;

        socket.join(roomName);
        // Emit the updated sub-room list to all users in the room
        io.to(roomName).emit("update-sub-room", {
          subRoomList: getUsersInSubRoom(roomName),
          roomName,
        });

        io.to(roomName).emit("sub_room_connection_status", {
          userName: userInSubRoom[userIndexUserInSubRoom].userName,
          seatNumber: userInSubRoom[userIndexUserInSubRoom].seatNumber,
          socketId: socket.id,
          disconnectStatus: false,
          isLoader: false
        });

        userInSubRoom.forEach((user) => {
          if (user.userSocketId !== socket.id && user.roomName === roomName) {
            io.to(user.userSocketId).emit("new-user-joined", {
              joinnerId: socket.id,
              senderSeatNumber: user.seatNumber,
              senderId: user.userSocketId,
            });
          }
        });

        const updatedUserList = mainUserList.filter(
          (user) => user.mainRoom === roomName
        );

        io.to(mainRoom).emit("update-user-list", updatedUserList);

        mainUserList.forEach((user) => {
          io.to(user.userSocketId).emit("init-list", initialAllUserSocket);
        });

        console.log(`userInSubRoom: Updated socketId for deviceId ${deviceId} to ${socket.id}`);
        logger.info(`userInSubRoom: Updated socketId for deviceId ${deviceId} to ${socket.id}`);
        console.log(`userInSubRoom: Emitted updated list to room ${roomName}`);
        logger.info(`userInSubRoom: Emitted updated list to room ${roomName}`);
      } else {
        console.log(`userInSubRoom: No user found with deviceId ${deviceId}`);
        logger.info(`userInSubRoom: No user found with deviceId ${deviceId}`);
      }

      if (isFrom == 'browser') {

        const existingRoom = mainRoom.find(
          (room) => room.artistId === userId
        );

        let roomName = existingRoom?.mainRoom;

        if (existingRoom && roomName) {
          // If the room exists, join it and update the browserSocketId
          socket.join(existingRoom.mainRoom);
          existingRoom.browserSocketId = socket.id;

          // Set mainRoom in redis
          await setRedisData("mainRoom", mainRoom);

          if (mainUserList && mainUserList.length > 0) {
            mainUserList.forEach((user) => {
              if (user.mainRoom === existingRoom.mainRoom) {
                console.log("browserside  mainuserlist first");
                user.mainRoomCreatorId = socket.id;
              }
            });

            await setRedisData("mainUserList", mainUserList);

            mainUserList.forEach((user) => {
              if (user.mainRoom === existingRoom.mainRoom) {
                console.log("browserside  mainUserList ");
                const updatedUserList = mainUserList.filter(
                  (user) => user.mainRoom === roomName
                );
                io.to(user.userSocketId).emit(
                  "update-user-list",
                  updatedUserList
                );
              }
            });
          }
        }
      }
    } catch (err) {
      logger.error("user-joined || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("get-all-users", () => {
    socket.emit("all-users", initialAllUserSocket);
  });

  socket.on('retry-emitter', (msg, userId) => {
    console.log("---------------------- failed to connect -------------------------");
    
    socket.to(userId).emit("failed-to-connect-live", {
      message: "Failed to connect into the live please refresh the app."
    });
  })

  // <------------------>

  socket.on("createMainRoom", async (roomName, artistId, isBrowser, deviceId = null) => {

    try {
      // Find if the room already exists for the given artist
      logger.info("--------------------------------- crateMainRoom things")
      logger.info(`roomName ${roomName}`)
      logger.info(`artistId ${artistId}`)
      logger.info(`isBrowser ${isBrowser}`)
      logger.info(`deviceId ${deviceId}`)

      const existingRoom = mainRoom.find(
        (room) => room.mainRoom === roomName && room.artistId === artistId
      );

      console.log("---------------------------existingRoom------------------------")
      console.log(existingRoom);

      if (!isBrowser) {
        console.log("Native side handling...");

        if (existingRoom) {
          // If the room exists and the creatorSocketId is different, update the socket IDs
          if (existingRoom.creatorSocketId !== socket.id) {
            existingRoom.creatorSocketId = socket.id;
            existingRoom.nativeSocketId = socket.id;
            existingRoom.deviceId = deviceId;

            socket.join(roomName);

            // Set mainRoom in redis because of reference variable 
            await setRedisData("mainRoom", mainRoom);

            socket.emit("main-room-created", { roomName, artistId });
            socket.emit("already-in-main-room", {
              roomName,
              creatorSocketId: socket.id,
            });
            console.log(`Already in Main Room: ${roomName}`);
          } else {
            socket.join(roomName);
            socket.emit("main-room-created", { roomName, artistId });
          }

        } else {
          // If the room doesn't exist, create a new one

          mainRoom.push({
            mainRoom: roomName,
            creatorSocketId: socket.id,
            nativeSocketId: socket.id,
            browserSocketId: null,
            artistId,
            deviceId: deviceId,
            disconnectTime: null,
            disconnectStatus: false
          });


          // Set mainRoom in redis
          await setRedisData("mainRoom", mainRoom);

          const initialSockets = initialAllUserSocket.find(
            (soc) => soc.userId === artistId
          );

          if (initialSockets) {
            initialSockets.liveCreator = true;
          }

          // Set initialAllUserSocket in redis
          await setRedisData("initialAllUserSocket", initialAllUserSocket);

          socket.join(roomName);
          socket.emit("main-room-created", { roomName, artistId });

          console.log(`Main Room created: ${roomName}`);
        }

        console.log("Updated mainRoom (Native side):", mainRoom);
      } else {
        console.log("Browser side handling...");

        if (existingRoom) {
          // If the room exists, join it and update the browserSocketId
          socket.join(existingRoom.mainRoom);
          existingRoom.browserSocketId = socket.id;
          // Set mainRoom in redis
          await setRedisData("mainRoom", mainRoom);

          if (mainUserList && mainUserList.length > 0) {
            mainUserList.forEach((user) => {
              if (user.mainRoom === existingRoom.mainRoom) {
                console.log("browserside  mainuserlist first");
                user.mainRoomCreatorId = socket.id;
              }
            });
            await setRedisData("mainUserList", mainUserList);
            mainUserList.forEach((user) => {
              if (user.mainRoom === existingRoom.mainRoom) {
                console.log("browserside  mainUserList ");
                const updatedUserList = mainUserList.filter(
                  (user) => user.mainRoom === roomName
                );
                io.to(user.userSocketId).emit(
                  "update-user-list",
                  updatedUserList
                );
              }
            });
          }

          // existingRoom.creatorSocketId = socket.id;
          socket.emit("main-room-created", { roomName, artistId });
          // socket.emit("update-user-list", mainUserList);
          console.log(`Joined existing Main Room: ${roomName} (Browser side)`);
        } else {
          // Handle the case where the room should be created from the browser side (if needed)
          console.log(`Room does not exist for browser side: ${roomName}`);
        }

        console.log("Updated mainRoom (Browser side):", mainRoom);
      }
    } catch (err) {
      logger.error("createMainRoom || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on('iceConnectionTimeout', async ({ creatorId, mainRoom }) => {
    console.log("------------------------------------iceConnectionTimeout-------------------------")
    console.log("------------------------------------iceConnectionTimeout-------------------------")
    console.log(`------------creatorId ${creatorId} ------------ mainRoom ${mainRoom}-----------`)
  });

  socket.on("emoji-send", ({ emjType, roomName }) => {
    try {
      console.log("emjType", emjType, roomName);

      const userData = mainRoom.find((user) => user.mainRoom === roomName);
      console.log("userData", userData);

      if (userData) {
        console.log("inside", userData);
        io.to(userData.creatorSocketId).emit("sended-emoji", {
          emjType,
          roomName,
        });
      }
    } catch (err) {
      logger.error("emoji-send || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("goLiveRoom", (roomName, isAudio, isFlip) => {
    try {
      const existingRoom = mainRoom.find(
        (room) => room.mainRoom === roomName && room.creatorSocketId === socket.id
      );
      if (existingRoom) {
        const updatedUserList = mainUserList.filter(
          (user) => user.mainRoom === roomName
        );
        io.to(roomName).emit("update-user-list", updatedUserList);
        if (updatedUserList && updatedUserList.length > 0) {
          socket.emit("updategoLive", {
            createrId: socket.id,
            mainRoom: roomName,
            userList: updatedUserList,
            isAudio,
            isFlip,
          });
        }
      }
    } catch (err) {
      logger.error("goLiveRoom || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("liveStreamStarted", (roomName) => {
    try {
      console.log(" liveStreamStarted ", roomName, "socket id ", socket.id);

      if (roomName) {
        console.log(" inside if live stream ", socket.id);

        const mainRoomData = mainRoom.find((room) => room.mainRoom === roomName);
        if (mainRoomData.mainRoom) {
          console.log(
            " inside if live stream  if again ",
            mainRoomData.browserSocketId
          );
          const isBefore = true;
          const updatedUserList = mainUserList.filter(
            (user) => user.mainRoom === roomName
          );
          io.to(mainRoomData.browserSocketId).emit(
            "live-update-user-list",
            updatedUserList,
            isBefore
          );
        }
      }
    } catch (err) {
      logger.error("liveStreamStarted || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("backPressOnLive", ({ liveRoom }) => {
    try {
      const isExitsMainRoom = mainRoom.find((r) => r.mainRoom === liveRoom);

      if (isExitsMainRoom) {
        io.to(isExitsMainRoom.browserSocketId).emit(
          "onBackPressArtist",
          "backPressed"
        );
      }
    } catch (err) {
      logger.error("backPressOnLive || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });
  // <-------------------->

  // when a user joins with a name
  socket.on("join-main-room", async ({ userName, roomName, partId, deviceId, artistId }) => {
    try {
      // Join the main room
      // <------------------->
      logger.info(`join-main-room deviceId    %%%%%%%%%%%%%%%%%%%%  ${deviceId}`)
      logger.info(`join-main-room userName    %%%%%%%%%%%%%%%%%%%%  ${userName}`)
      logger.info(`join-main-room roomName    %%%%%%%%%%%%%%%%%%%%  ${roomName}`)
      logger.info(`join-main-room partId    %%%%%%%%%%%%%%%%%%%%  ${partId}`)

      const mainRoomData = mainRoom.find((room) => room?.mainRoom === roomName);

      logger.info(`mainRoomData    %%%%%%%%%%%%%%%%%%%%  ${JSON.stringify(mainRoomData)}`)

      if (mainRoomData && mainRoomData.mainRoom && mainRoomData.creatorSocketId) {
        // Check if the user is already in the room
        const existingUser = mainUserList.find(
          (user) => user.partId === partId && user.userSocketId !== socket.id
        );

        if (existingUser) {
          console.log("User already exists in the room");

          existingUser.userSocketId = socket.id;
          existingUser.deviceId = deviceId;
          await setRedisData("mainUserList", mainUserList);
          socket.join(roomName);

          console.log("main user list after update", mainUserList.length);

          // io.to(mainRoomData.creatorSocketId).emit("newUserJoined", socket.id);
          io.to(mainRoomData.browserSocketId).emit("newUserJoined", socket.id);

          const updatedUserList = mainUserList.filter(
            (user) => user.mainRoom === roomName
          );

          // io.to(roomName).emit("init-list", initialAllUserSocket);
          io.to(mainRoomData.nativeSocketId).emit(
            "update-user-list",
            updatedUserList
          );

          // Broadcast updated mainUserList to all users in the mainRoom
          io.to(roomName).emit("update-user-list", updatedUserList);
          io.to(mainRoomData.browserSocketId).emit(
            "update-user-list",
            updatedUserList
          );
        } else {
          socket.join(roomName);
          console.log(`${userName} (${socket.id}) joined the main room`);

          console.log("main user list before", mainUserList);


          const userIndex = mainUserList.findIndex(user => user.userName === userName);

          if (userIndex !== -1) {
            // If the user exists, update the relevant fields
            mainUserList[userIndex].userSocketId = socket.id;
            mainUserList[userIndex].mainRoomCreatorId = mainRoomData.browserSocketId;
            mainUserList[userIndex].mainRoomNativeeCreatorId = mainRoomData.nativeSocketId;
          } else {
            // If the user does not exist, push the new data to mainUserList
            mainUserList.push({
              mainRoom: roomName,
              userName: userName,
              partId,
              userSocketId: socket.id,
              mainRoomCreatorId: mainRoomData.browserSocketId,
              mainRoomNativeeCreatorId: mainRoomData.nativeSocketId,
              inSubRoom: null,
              deviceId: deviceId,
              userId: mainRoomData.artistId,
              disconnectTime: null,
              disconnectStatus: false
            });
          }


          // Add user to the mainUserList
          // mainUserList.push({
          //   mainRoom: roomName,
          //   userName: userName,
          //   partId,
          //   userSocketId: socket.id,
          //   mainRoomCreatorId: mainRoomData.browserSocketId,
          //   mainRoomNativeeCreatorId: mainRoomData.nativeSocketId,
          //   inSubRoom: null,
          //   deviceId: deviceId,
          //   userId: mainRoomData.artistId,
          //   disconnectTime: null,
          //   disconnectStatus: false
          // });

          await setRedisData("mainUserList", mainUserList);

          console.log("main user list after update", mainUserList.length);

          // io.to(mainRoomData.creatorSocketId).emit("newUserJoined", socket.id);
          io.to(mainRoomData.browserSocketId).emit("newUserJoined", socket.id);

          const updatedUserList = mainUserList.filter(
            (user) => user.mainRoom === roomName
          );

          // io.to(roomName).emit("init-list", initialAllUserSocket);

          // Broadcast updated mainUserList to all users in the mainRoom
          socket.emit("update-user-list", updatedUserList);
          io.to(roomName).emit("update-user-list", updatedUserList);
          io.to(mainRoomData.browserSocketId).emit(
            "update-user-list",
            updatedUserList
          );
        }
      } else {

        mainRoom.push({
          mainRoom: roomName,
          creatorSocketId: null,
          nativeSocketId: null,
          browserSocketId: null,
          artistId,
          deviceId: null,
          disconnectTime: null,
          disconnectStatus: false
        });

        await setRedisData("mainRoom", mainRoom);
        socket.join(roomName);

        const userIndex = mainUserList.findIndex(user => user.userName === userName);

        if (userIndex !== -1) {
          mainUserList[userIndex].userSocketId = socket.id;
        } else {
          mainUserList.push({
            mainRoom: roomName,
            userName: userName,
            partId,
            userSocketId: socket.id,
            mainRoomCreatorId: null,
            mainRoomNativeeCreatorId: null,
            inSubRoom: null,
            deviceId: deviceId,
            userId: artistId,
            disconnectTime: null,
            disconnectStatus: false
          });
        }

        // mainUserList.push({
        //   mainRoom: roomName,
        //   userName: userName,
        //   partId,
        //   userSocketId: socket.id,
        //   mainRoomCreatorId: null,
        //   mainRoomNativeeCreatorId: null,
        //   inSubRoom: null,
        //   deviceId: deviceId,
        //   userId: artistId,
        //   disconnectTime: null,
        //   disconnectStatus: false
        // });

        await setRedisData("mainUserList", mainUserList);
      }
    } catch (err) {
      logger.error("join-main-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("to-get-mainuser-list", ({ liveRoom }) => {
    try {
      const mainRoomUserList = mainUserList.filter(
        (r) => r.mainRoom === liveRoom
      );

      socket.emit("get-mainuser-list", { list: mainRoomUserList });
    } catch (err) {
      logger.error("to-get-mainuser-list || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("create-sub-room", async ({ roomName, seatNumber, socketId, deviceId = null }) => {
    try {
      // Check if the room name already exists

      if (isExitsSubRoom(roomName) === true) {
        try {
          // Notify the user that the room already exists
          socket.emit(
            "sub-room-error",
            "Room name already exists. Please choose another name."
          );
          return;
        } catch (err) {
          logger.error("create-sub-room || error || ")
          logger.error(JSON.stringify(err.message))
          console.log(err.message);

          socket.emit("error", "Someting went wrong please refresh the app");
        }

      }

      const user = mainUserList.find((user) => user.deviceId === deviceId);

      if (user) {

        // Add the room name to the array
        subRoomNames.push({ subRoom: roomName, mainRoom: user.mainRoom });

        await setRedisData("subRoomNames", subRoomNames);

        // Find the user's name from the mainUserList

        // Join the sub-room
        user.inSubRoom = roomName;
        socket.join(roomName);

        // Add user to sub-room list and mark them as the creator
        userInSubRoom.push({
          roomName: roomName,
          userName: user.userName, // Add userName to the sub-room list
          mainRoom: user.mainRoom,
          userSocketId: socket.id,
          seatNumber: seatNumber,
          isCreator: true, // Mark this user as the creator of the room
          isVideo: false,
          isAudio: false,
          isStreamStarted: false,
          deviceId: deviceId,
          disconnectTime: null,
          disconnectStatus: false
        });

        await setRedisData("userInSubRoom", userInSubRoom);
        await setRedisData("mainUserList", mainUserList);

        io.to(roomName).emit("update-sub-room", {
          subRoomList: getUsersInSubRoom(roomName),
          roomName,
        });
        const updatedUserList = mainUserList.filter(
          (u) => u.mainRoom === user.mainRoom
        );
        io.to(user.mainRoom).emit("update-user-list", updatedUserList);
        mainUserList.forEach((user) => {
          io.to(user.userSocketId).emit("init-list", initialAllUserSocket);
        });
      }
    } catch (err) {
      logger.error("create-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("invite-user-to-sub-room", (data) => {
    try {
      const {
        roomName,
        userName,
        userId,
        seatNumber,
        tcType,
        eventTime,
        scheduleDate,
        mainLiveRoom,
        host,
        contentId,
        browserId,
        nativeId,
        receiverUserId,
      } = data;
      console.log("receiverUserId", receiverUserId);
      const isExits = initialAllUserSocket.find(
        (user) => user.initialId === userId
      );
      const senderData = mainUserList.find(
        (user) => user.userSocketId === socket.id
      );
      // if (isExits) {
      io.to(userId).emit("sub-room-invitation", {
        roomName,
        from: socket.id,
        seatNumber,
        senderName: senderData.userName,
        tcType,
        eventTime,
        scheduleDate,
        mainRoom: mainLiveRoom,
        host,
        contentId,
        browserId,
        nativeId,
        receiverUserId,
      });
      // } else {
      //   socket.emit("invited-error", "User not found!");
      // }
    } catch (err) {
      logger.error("invite-user-to-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on(
    "join-sub-room",
    async ({ roomName, seatNumber, liveRoom, browserId, nativeId, userName, deviceId }) => {
      try {
        console.log("------------------------Room name----------------------------");
        console.log(roomName);


        const mainRoomData = mainRoom.find((room) => room.mainRoom === liveRoom);

        console.log("------------------------mainRoomData----------------------------");
        console.log(mainRoomData);

        if (isExitsSubRoom(roomName) && mainRoomData) {

          const isInMainRoom = mainUserList.some(
            (user) =>
              user.userSocketId === socket.id && user.mainRoom === liveRoom
          );

          if (isInMainRoom) {
            const userData = mainUserList.find(
              (user) => user.userSocketId === socket.id
            );

            userInSubRoom.push({
              roomName: roomName,
              userName: userData.userName, // Add userName to the sub-room list
              mainRoom: userData.mainRoom,
              userSocketId: socket.id,
              seatNumber: seatNumber,
              isCreator: false,
              isVideo: false,
              isAudio: false,
              isStreamStarted: false,
              deviceId: deviceId,
              disconnectTime: null,
              disconnectStatus: false
            });
            userData.inSubRoom = roomName;
            socket.join(roomName);

            await setRedisData("userInSubRoom", userInSubRoom);
            await setRedisData("mainUserList", mainUserList);

            userInSubRoom.forEach((user) => {
              if (user.userSocketId !== socket.id && user.roomName === roomName) {
                io.to(user.userSocketId).emit("new-user-joined", {
                  joinnerId: socket.id,
                  senderSeatNumber: user.seatNumber,
                  senderId: user.userSocketId,
                });
              }
            });

            io.to(roomName).emit("update-sub-room", {
              subRoomList: getUsersInSubRoom(roomName),
              roomName,
            });
            const updatedUserList = mainUserList.filter(
              (user) => user.mainRoom === liveRoom
            );
            io.to(userData.mainRoom).emit("update-user-list", updatedUserList);
            mainUserList.forEach((user) => {
              io.to(user.userSocketId).emit("init-list", initialAllUserSocket);
            });
          } else {
            socket.join(liveRoom);
            socket.join(roomName);
            console.log(`${userName} (${socket.id}) joined the main room`);

            console.log("main user list before", mainUserList);


            // Find the index of the user in mainUserList by userName
            const userIndex = mainUserList.findIndex(user => user.userName === userName);

            if (userIndex !== -1) {
              // If the user exists, update the relevant fields
              mainUserList[userIndex].userSocketId = socket.id;
              mainUserList[userIndex].mainRoomCreatorId = mainRoomData.browserSocketId;
              mainUserList[userIndex].mainRoomNativeeCreatorId = mainRoomData.nativeSocketId;
            } else {
              // If the user does not exist, push the new data to mainUserList
              mainUserList.push({
                mainRoom: liveRoom,
                userName: userName,
                userSocketId: socket.id,
                mainRoomCreatorId: mainRoomData?.browserSocketId,
                mainRoomNativeeCreatorId: mainRoomData?.nativeSocketId,
                inSubRoom: liveRoom,
                deviceId: deviceId,
                userId: mainRoomData.artistId,
                disconnectTime: null,
                disconnectStatus: false
              });
            }


            // Add user to the mainUserList
            // mainUserList.push({
            //   mainRoom: liveRoom,
            //   userName: userName,
            //   userSocketId: socket.id,
            //   mainRoomCreatorId: mainRoomData?.browserSocketId,
            //   mainRoomNativeeCreatorId: mainRoomData?.nativeSocketId,
            //   inSubRoom: liveRoom,
            //   deviceId: deviceId,
            //   userId: mainRoomData.artistId,
            //   disconnectTime: null,
            //   disconnectStatus: false
            // });

            userInSubRoom.push({
              roomName: roomName,
              userName: userName,
              mainRoom: liveRoom,
              userSocketId: socket.id,
              seatNumber: seatNumber,
              isCreator: false,
              isVideo: false,
              isAudio: false,
              isStreamStarted: false,
              deviceId: deviceId,
              disconnectTime: null,
              disconnectStatus: false
            });

            await setRedisData("userInSubRoom", userInSubRoom);
            await setRedisData("mainUserList", mainUserList);

            io.to(browserId).emit("newUserJoined", socket.id);
            const updatedUserList = mainUserList.filter(
              (user) => user.mainRoom === liveRoom
            );
            io.to(liveRoom).emit("update-user-list", updatedUserList);
            io.to(browserId).emit("update-user-list", updatedUserList);

            userInSubRoom.forEach((user) => {
              if (user.userSocketId !== socket.id && user.roomName === roomName) {
                io.to(user.userSocketId).emit("new-user-joined", {
                  joinnerId: socket.id,
                  senderSeatNumber: user.seatNumber,
                  senderId: user.userSocketId,
                });
              }
            });

            io.to(roomName).emit("update-sub-room", {
              subRoomList: getUsersInSubRoom(roomName),
              roomName,
            });
            mainUserList.forEach((user) => {
              io.to(user.userSocketId).emit("init-list", initialAllUserSocket);
            });
          }
        } else {
          socket.emit("sub-room-not-found", "Sub-room not found!");
        }
      } catch (err) {
        logger.error("join-sub-room || error || ")
        logger.error(JSON.stringify(err.message))
        console.log(err.message);

        socket.emit("error", "Someting went wrong please refresh the app");
      }

    });

  socket.on("on-host-leave-sub-room", async (data) => {
    try {
      
      if (isExitsSubRoom(data.roomName)) {
        const subRoomUsers = userInSubRoom.filter(
          (user) => user.roomName === data.roomName
        );

        const isConnect = userInSubRoom.find(
          (u) => u.userSocketId === socket.id
        ); 

        if(isConnect){
          isConnect.isCreator = false;
          isConnect.isVideo = false;
          isConnect.isAudio = false;
          isConnect.isStreamStarted = false;
        }

        const hostMainRoom = userInSubRoom.find(
          (u) => u.deviceId === data.deviceId
        );

        userInSubRoom = userInSubRoom.filter(
          (user) => user.roomName !== data.roomName
        );

        mainUserList = mainUserList.filter(
          (user) => user.mainRoom !== hostMainRoom.mainRoom
        );

        subRoomUsers.forEach((user) => {
          socket.leave(user.roomName);
        });

        subRoomUsers.forEach((user) => {
          socket.leave(hostMainRoom.mainRoom);
        });

        subRoomUsers.forEach((user) => {
          // if (user.userSocketId !== socket.id) {
          io.to(user.userSocketId).emit("hostLeaveSubRoom", {
            userId: user.userSocketId,
          });
          // }
        });

        subRoomUsers.forEach((user) => {
          io.to(user.userSocketId).emit("remove-all-users-from-subRoom", {
            msg: "leaved",
          });
        });

        const updatedUserList = mainUserList.filter(
          (user) => user?.mainRoom === hostMainRoom?.mainRoom
        );

        await setRedisData("userInSubRoom", userInSubRoom);
        await setRedisData("mainUserList", mainUserList);

        io.to(hostMainRoom.mainRoom).emit("update-user-list", updatedUserList);

        socket.emit("update-sub-room", {
          subRoomList: [],
          roomName: "",
        });
      }
    } catch (err) {
      logger.error("on-host-leave-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  // leave room function
  socket.on("leave-sub-room", async (data) => {
    try {


      if (isExitsSubRoom(data.roomName)) {
        userInSubRoom = userInSubRoom.filter(
          (user) => user.userSocketId !== data.userId
        );

        const mainUser = mainUserList.find(
          (user) => user.userSocketId === data.userId
        );

        mainUserList = mainUserList.filter(
          (user) => user.userSocketId !== data.userId
        );

        socket.leave(data.roomName);
        socket.leave(mainUser.mainRoom);

        userInSubRoom.forEach((user) => {
          if (
            user.userSocketId !== data.userId &&
            user.roomName === data.roomName
          ) {
            io.to(user.userSocketId).emit("user-left-from-subroom", {
              userId: data.userId,
            });
            io.to(user.userSocketId).emit("update-sub-room", {
              subRoomList: getUsersInSubRoom(data.roomName),
              roomName: data.roomName,
            });
          }
        });

        io.to(data.userId).emit("user-leaved", { userId: data.userId });

        io.to(data.userId).emit("remove-all-users-from-subRoom", {
          msg: "leaved",
        });

        const updatedUserList = mainUserList.filter(
          (user) => user.mainRoom === mainUser.mainRoom
        );

        io.to(mainUser.mainRoom).emit("update-user-list", updatedUserList);

        await setRedisData("userInSubRoom", userInSubRoom);
        await setRedisData("mainUserList", mainUserList);

        socket.emit("update-sub-room", {
          subRoomList: [],
          roomName: "",
        });
      }
    } catch (err) {
      logger.error("leave-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  // Remove room function
  socket.on("remove-from-sub-room", async (data) => {
    try {
      if (isExitsSubRoom(data.roomName)) {
        userInSubRoom = userInSubRoom.filter(
          (user) => user.userSocketId !== data.userId
        );

        const mainUser = mainUserList.find(
          (user) => user.userSocketId === data.userId
        );

        mainUserList = mainUserList.filter(
          (user) => user.userSocketId !== data.userId
        );

        io.sockets.sockets.get(data.userId).leave(data.roomName);
        io.sockets.sockets.get(data.userId).leave(mainUser.mainRoom);

        userInSubRoom.forEach((user) => {
          if (
            user.userSocketId !== data.userId &&
            user.roomName === data.roomName
          ) {
            io.to(user.userSocketId).emit("user-removed-from-sub-room", {
              userId: data.userId,
              removedBy: socket.id,
            });
            io.to(user.userSocketId).emit("update-sub-room", {
              subRoomList: getUsersInSubRoom(data.roomName),
              roomName: data.roomName,
            });
          }
        });

        io.to(data.userId).emit("remove-all-users-from-subRoom", {
          msg: "leaved",
        });

        // Notify the user that they've been removed
        io.sockets.sockets.get(data.userId).emit("user-removed", {
          removedBy: socket.id,
          userId: data.userId,
        });

        io.sockets.sockets.get(data.userId).emit("update-sub-room", {
          subRoomList: [],
          roomName: "",
        });

        const updatedUserList = mainUserList.filter(
          (user) => user.mainRoom === mainUser.mainRoom
        );

        await setRedisData("userInSubRoom", userInSubRoom);
        await setRedisData("mainUserList", mainUserList);

        io.to(mainUser.mainRoom).emit("update-user-list", updatedUserList);
      }
    } catch (err) {
      logger.error("remove-from-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("start-stream", async (data) => {
    try {
      if (isExitsSubRoom(data.roomName)) {
        const user = isExitsUserInSubRoom(
          data.userId,
          data.seatNumber,
          data.roomName
        );
        if (user) {
          (user.isStreamStarted = data.isStreamStarted),
            (user.isVideo = data.isVideo),
            (user.isAudio = data.isAudio);
          await setRedisData("userInSubRoom", userInSubRoom);

          io.to(data.roomName).emit("update-sub-room", {
            subRoomList: getUsersInSubRoom(data.roomName),
            roomName: data.roomName,
          });
          io.to(data.userId).emit("stream-started", {
            isStreamStarted: data.isStreamStarted,
            isVideo: data.isVideo,
            isAudio: data.isAudio,
          });
        }
      }
    } catch (err) {
      logger.error("start-stream || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("toggle-video", async ({ roomName, userId, isVideo, seatNumber }) => {
    try {
      if (isExitsSubRoom(roomName)) {
        const user = isExitsUserInSubRoom(userId, seatNumber, roomName);
        if (user) {
          user.isVideo = isVideo;
          await setRedisData("userInSubRoom", userInSubRoom);
          io.to(roomName).emit("update-sub-room", {
            subRoomList: getUsersInSubRoom(roomName),
            roomName,
          });
          io.to(userId).emit("toggle-video-media", {
            isVideo,
          });
        }

      }
    } catch (err) {
      logger.error("toggle-video || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("toggle-audio", async ({ roomName, userId, isAudio, seatNumber }) => {
    try {
      if (isExitsSubRoom(roomName)) {
        const user = isExitsUserInSubRoom(userId, seatNumber, roomName);
        if (user) {
          user.isAudio = isAudio;
          await setRedisData("userInSubRoom", userInSubRoom);
          io.to(roomName).emit("update-sub-room", {
            subRoomList: getUsersInSubRoom(roomName),
            roomName,
          });
          io.to(userId).emit("toggle-audio-media", {
            isAudio,
          });
        }
      }
    } catch (err) {
      logger.error("toggle-audio || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("switch-camera", (data) => {
    try {
      if (isExitsSubRoom(data.roomName)) {
        const user = isExitsUserInSubRoom(
          data.userId,
          data.seatNumber,
          data.roomName
        );
        if (user) {
          io.to(data.userId).emit("camera-switched");
        }
      }
    } catch (err) {
      logger.error("switch-camera || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  // SubRoom Video Calling pairing

  socket.on("send-offer", (data) => {
    try {
      const isInMainRoom = mainRoom.some(
        (room) => room.mainRoom === data.liveRoom
      );

     

      if (isInMainRoom) {
        
        const isInSubRoom = subRoomNames.some(
          (room) =>
            room.mainRoom === data.liveRoom && room.subRoom === data.subRoom
        );
       
        if (isInSubRoom) {
         
          const joinUser = userInSubRoom.some(
            (u) =>
              u.userSocketId === data.joinnerId &&
              u.roomName === data.subRoom &&
              u.mainRoom === data.liveRoom
          );
          
          const sendUser = userInSubRoom.some(
            (u) =>
              u.userSocketId === data.senderId &&
              u.roomName === data.subRoom &&
              u.mainRoom === data.liveRoom
          );
          
          if (joinUser && sendUser) {
           
            socket.to(data.joinnerId).emit("receive-offer", {
              creatorId: socket.id,
              offer: data.offer,
              senderSeatNumber: data.senderSeatNumber,
              senderId: data.senderId,
              subRoom: data.subRoom,
              liveRoom: data.liveRoom,
            });
          }
        }
      }
    } catch (err) {
      logger.error("send-offer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on("send-answer", (data) => {
    try {
      const isInMainRoom = mainRoom.some(
        (room) => room.mainRoom === data.liveRoom
      );

      
      if (isInMainRoom) {
        
        const isInSubRoom = subRoomNames.some(
          (room) =>
            room.mainRoom === data.liveRoom && room.subRoom === data.subRoom
        );
      

        if (isInSubRoom) {
         

          const createUser = userInSubRoom.some(
            (u) =>
              u.userSocketId === data.creatorId &&
              u.roomName === data.subRoom &&
              u.mainRoom === data.liveRoom
          );
          
          if (createUser) {
            console.log("createUser iff", createUser);
            socket.to(data.creatorId).emit("receive-answer", {
              userId: socket.id,
              answer: data.answer,
              liveRoom: data.liveRoom,
              subRoom: data.subRoom,
            });
          }
        }
      }
    } catch (err) {
      logger.error("send-answer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("send-ice-candidate", (data) => {
    try {
      const isInMainRoom = mainRoom.some(
        (room) => room.mainRoom === data.liveRoom
      );

      
      if (isInMainRoom) {
        
        const isInSubRoom = subRoomNames.some(
          (room) =>
            room.mainRoom === data.liveRoom && room.subRoom === data.subRoom
        );
        

        if (isInSubRoom) {
    

          const currentUser = userInSubRoom.some(
            (u) =>
              u.userSocketId === data.userId &&
              u.roomName === data.subRoom &&
              u.mainRoom === data.liveRoom
          );
          
          if (currentUser) {
            socket.to(data.userId).emit("receive-ice-candidate", {
              senderId: socket.id,
              candidate: data.candidate,
              liveRoom: data.liveRoom,
              subRoom: data.subRoom,
            });
          }
        }
      }
    } catch (err) {
      logger.error("send-ice-candidate || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  //live stream pairing
  socket.on("ice-candidate", (data) => {
    try {
      if (data.canType === "artist") {
        const isInMainRoom = mainUserList.some(
          (user) =>
            user.mainRoom === data.liveRoom && user.userSocketId === data.userId
        );

        if (isInMainRoom) {
          socket
            .to(data.userId)
            .emit("ice-candidate", socket.id, data.candidate, data.liveRoom);
        }
      } else if (data.canType === "partType") {
        const isExitArtist = mainRoom.some(
          (artist) =>
            artist.mainRoom === data.liveRoom &&
            artist.browserSocketId === data.userId
        );

        if (isExitArtist) {
          socket
            .to(data.userId)
            .emit("ice-candidate", socket.id, data.candidate, data.liveRoom);
        }
      }
    } catch (err) {
      logger.error("ice-candidate || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("offer", (data) => {
    try {
      console.log(`-------------------------------offer info -------------------------------------`);
      console.log(JSON.stringify(data));
      const isInMainRoom = mainUserList.some(
        (user) =>
          user.mainRoom === data.liveRoom && user.userSocketId === data.userId
      );

      if (isInMainRoom) {

        socket
          .to(data.userId)
          .emit("offer", socket.id, data.offer, data.liveRoom);
      }
    } catch (err) {
      logger.error("offer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("answer", (data) => {
    try {
      console.log(`------------------------------answer info----------------------------------`);
      console.log(JSON.stringify(data))
      // doubt ha abhi
      const isExitArtist = mainRoom.some(
        (artist) =>
          artist.mainRoom === data.liveRoom &&
          artist.browserSocketId === data.creatorId
      );
      if (isExitArtist) {

        socket
          .to(data.creatorId)
          .emit("answer", socket.id, data.answer, data.liveRoom);
      }
    } catch (err) {
      logger.error("answer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("artist-disconnect", async (data) => {
    try {

      if (isExitsMainRoom(data.roomName)) {
        console.log("INSIDE IF---", data);
        console.log("main room ", mainRoom);

        const artistData = mainRoom.find(
          (u) => u.mainRoom === data.roomName && u.browserSocketId === socket.id
        );

        console.log("artistData", artistData);

        if (artistData) {
          console.log("artistData  ifff", artistData);
          const allSocket = initialAllUserSocket.find(
            (i) => i.initialId === artistData.nativeSocketId
          );
          console.log("allSocket", allSocket);
          if (allSocket) {
            console.log("allSocket  ifff", allSocket);
            allSocket.liveCreator = false;
          }
        }

        const mainList = mainUserList.filter(
          (user) => user.mainRoom === data.roomName
        );

        const subList = userInSubRoom.filter(
          (user) => user.mainRoom === data.roomName
        );

        subList.forEach((user) => {
          if (user.mainRoom === data.roomName) {
            let socketData = io.sockets.sockets.get(user.userSocketId);
            if (socketData) {
              socket.leave(user.roomName)
            }
          }
        });

        mainList.forEach((user) => {
          if (user.mainRoom === data.roomName) {
            let socketData = io.sockets.sockets.get(user.userSocketId);
            if (socketData) {
              socket.leave(data.roomName)
            }
          }
        });

        socket.leave(data.roomName);

        subList.forEach((user) => {
          if (user.mainRoom === data.roomName) {
            io.to(user.userSocketId).emit("artistLeaveMainRoom", {
              userId: user.userSocketId,
            });
          }
        });

        mainList.forEach((user) => {
          if (user.mainRoom === data.roomName) {
            io.to(user.userSocketId).emit("update-sub-room", {
              subRoomList: [],
              roomName: "",
            });
            io.to(user.userSocketId).emit("update-user-list", []);
            io.to(user.userSocketId).emit(
              "artist-disconnected",
              "disconnected successfully!!"
            );
          }
        });

        mainUserList = mainUserList.filter(
          (user) => user.mainRoom !== data.roomName
        );

        userInSubRoom = userInSubRoom.filter(
          (user) => user.mainRoom !== data.roomName
        );

        subRoomNames = subRoomNames.filter(
          (user) => user.mainRoom !== data.roomName
        );

        const userBrowser = mainRoom.find(
          (room) => room.mainRoom === data.roomName
        );

        mainRoom = mainRoom.filter((room) => room.mainRoom !== data.roomName);

        await setRedisData("mainUserList", mainUserList);
        await setRedisData("userInSubRoom", userInSubRoom);
        await setRedisData("mainRoom", mainRoom);
        await setRedisData("subRoomNames", subRoomNames);

        initialAllUserSocket.forEach((u) =>
          io.to(u.initialId).emit("init-list", initialAllUserSocket)
        );

        io.to(userBrowser.nativeSocketId).emit("update-user-list", []);
        socket.emit("update-user-list", []);

        io.to(userBrowser.browserSocketId).emit(
          "artist-disconnected",
          "disconnected successfully!!"
        );

        io.to(userBrowser.nativeSocketId).emit(
          "artist-disconnected",
          "disconnected successfully!!"
        );
      }

    } catch (err) {
      logger.error("artist-disconnect || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);
      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on('loggerHandler', (errorData) => {
    console.log("%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%% loggerHandler %%%%%%%%%%%%%%%%%%%%%%%%%%%%%5");
    console.log(errorData);
  })
  
  socket.on("retry-loader", (data) => {
    try{
      socket.to(data?.socketId).emit("retry-loader", data);
    }
    catch (err) {
      logger.error("retry-loader || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);
      socket.emit("error", "Someting went wrong please refresh the app");
    }
  })

  socket.on("retry-loader-for-subroom", (data) => {
    try{
      socket.to(data?.socketId).emit("retry-loader-for-subroom", data);
    }
    catch (err) {
      logger.error("retry-loader-for-subroom || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);
      socket.emit("error", "Someting went wrong please refresh the app");
    }
  })

  // <======= Past Live sockets ======>

  socket.on("past-send-offer", (data) => {
    try {
      const senderInRoom = userInPastSubRoom.some(
        (u) => u.roomName === data.subRoom && u.userSocketId === data.senderId
      );
      const joinnerInRoom = userInPastSubRoom.some(
        (u) => u.roomName === data.subRoom && u.userSocketId === data.joinnerId
      );

      if (senderInRoom && joinnerInRoom) {
        socket.to(data.joinnerId).emit("past-receive-offer", {
          creatorId: socket.id,
          offer: data.offer,
          senderId: data.senderId,
          subRoom: data.subRoom,
          senderSeatNumber: data.senderSeatNumber,
        });
      }
    } catch (err) {
      logger.error("past-send-offer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("past-send-answer", (data) => {
    try {
      const creatorInRoom = userInPastSubRoom.some(
        (u) => u.roomName === data.subRoom && u.userSocketId === data.creatorId
      );

      if (creatorInRoom) {
        socket.to(data.creatorId).emit("past-receive-answer", {
          userId: socket.id,
          answer: data.answer,
          subRoom: data.subRoom,
        });
      }
    } catch (err) {
      logger.error("past-send-answer || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("past-send-ice-candidate", (data) => {
    try {
      const userInRoom = userInPastSubRoom.some(
        (u) => u.roomName === data.subRoom && u.userSocketId === data.userId
      );

      if (userInRoom) {
        socket.to(data.userId).emit("past-receive-ice-candidate", {
          senderId: socket.id,
          candidate: data.candidate,
          subRoom: data.subRoom,
        });
      }
    } catch (err) {
      logger.error("past-send-ice-candidate || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  // <-----Past Main Room ----->

  // <----- create past sub room ---->
  socket.on(
    "create-past-sub-room",
    ({ userName, roomName, seatNumber, roomCreatorId }) => {
      try {
        userInPastSubRoom.push({
          roomName: roomName,
          creatorSocketId: socket.id,
          userSocketId: socket.id,
          roomCreatorId: roomCreatorId,
          userName: userName,
          seatNumber: seatNumber,
          isCreator: true,
          isVideo: false,
          isAudio: false,
          isStreamStarted: false,
        });
        socket.join(roomName);
        socket.emit("invited-past-list", { initialAllUserSocket });
        console.log(`Past Main Room created ${roomName}`);
        io.to(roomName).emit("past-update-sub-room", {
          pastSubRoomList: getUsersInPastSubRoom(roomName),
          roomName,
        });

      } catch (err) {
        logger.error("create-past-sub-room || error || ")
        logger.error(JSON.stringify(err.message))
        console.log(err.message);

        socket.emit("error", "Someting went wrong please refresh the app");
      }

    });

  // <---- invite past sub room ---->
  socket.on("invite-past-sub-room", (data) => {
    try {
      const { roomName, userId, seatNumber, stream, ticketType, receiverUserId } = data;
      const senderData = userInPastSubRoom.find(
        (user) => user.userSocketId === socket.id && user.roomName === roomName
      );

      if (senderData) {
        io.to(userId).emit("past-sub-room-invitation", {
          roomName,
          from: socket.id,
          seatNumber,
          senderName: senderData.userName,
          stream,
          roomCreatorUserId: senderData.roomCreatorId,
          roomCreatorSocketId: senderData.creatorSocketId,
          ticketType,
          receiverUserId,
        });
      }
    } catch (err) {
      logger.error("invite-past-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  //<---- join past sub room----->
  socket.on(
    "join-past-sub-room",
    ({
      roomName,
      seatNumber,
      userName,
      roomCreatorUserId,
      roomCreatorSocketId,
    }) => {
      try {
        const roomCreatorUser = userInPastSubRoom.find(
          (user) =>
            user.userSocketId === roomCreatorSocketId &&
            user.roomName === roomName &&
            user.isCreator === true &&
            user.roomCreatorId === roomCreatorUserId
        );

        if (roomCreatorUser) {
          userInPastSubRoom.push({
            roomName: roomName,
            creatorSocketId: roomCreatorSocketId,
            userSocketId: socket.id,
            roomCreatorId: roomCreatorUserId,
            userName: userName,
            seatNumber: seatNumber,
            isCreator: false, // Mark this user as the creator of the room
            isVideo: false,
            isAudio: false,
            isStreamStarted: false,
          });

          socket.join(roomName);

          userInPastSubRoom.forEach((user) => {
            if (user.userSocketId !== socket.id && user.roomName === roomName) {
              io.to(user.userSocketId).emit("new-user-joined-past-sub-room", {
                joinnerId: socket.id,
                senderSeatNumber: user.seatNumber,
                senderId: user.userSocketId,
              });
            }
          });
          io.to(roomName).emit("past-update-sub-room", {
            pastSubRoomList: getUsersInPastSubRoom(roomName),
            roomName,
          });
        } else {
          socket.emit("past-sub-room-not-found", "Sub-room not found!");
        }
      } catch (err) {
        logger.error("join-past-sub-room || error || ")
        logger.error(JSON.stringify(err.message))
        console.log(err.message);

        socket.emit("error", "Someting went wrong please refresh the app");
      }


    });

  // leave from past sub room function
  socket.on("leave-past-sub-room", (data) => {
    try {
      const userData = userInPastSubRoom.find(
        (user) =>
          user.userSocketId === data.userId && user.roomName === data.roomName
      );

      if (userData) {
        if (userData.isCreator) {
          const pastRoomData = userInPastSubRoom.filter(
            (user) => user.roomName === data.roomName
          );

          userInPastSubRoom = userInPastSubRoom.filter(
            (user) => user.roomName !== data.roomName
          );

          pastRoomData.forEach((room) => {
            if (room.roomName === data.roomName) {
              socket.leave(data.roomName);
            }
          });

          //peerconnection remaining
          pastRoomData.forEach((user) => {
            if (user.roomName === data.roomName) {
              // io.to(user.userSocketId).emit("user-left-from-past-subroom", {
              //   userId: user.userSocketId,
              //   userName: user.userName,
              // });
              io.to(user.userSocketId).emit("host-leave-sub-room", {
                userId: user.userSocketId,
              });
              io.to(user.userSocketId).emit("past-update-sub-room", {
                pastSubRoomList: [],
                roomName: "",
              });
            }
          });
        } else {
          userInPastSubRoom = userInPastSubRoom.filter(
            (user) => user.userSocketId !== data.userId
          );

          socket.leave(data.roomName);

          //peer connection remaining
          userInPastSubRoom.forEach((user) => {
            if (
              user.userSocketId !== data.userId &&
              user.roomName === data.roomName
            ) {
              io.to(user.userSocketId).emit("user-left-from-past-subroom", {
                userId: data.userId,
                userName: userData.userName,
              });
              io.to(user.userSocketId).emit("past-update-sub-room", {
                pastSubRoomList: getUsersInPastSubRoom(data.roomName),
                roomName: data.roomName,
              });
            }
          });

          io.to(data.userId).emit("user-leaved-past-subroom", {
            userId: data.userId,
            userName: userData.userName,
          });
        }
      }
    } catch (err) {
      logger.error("leave-past-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  // Remove from past sub room function
  socket.on("remove-from-past-sub-room", (data) => {
    try {
      const userData = userInPastSubRoom.find(
        (user) =>
          user.userSocketId === data.userId && user.roomName === data.roomName
      );

      if (userData) {
        const userRemoved = userInPastSubRoom.find(
          (user) => user.userSocketId === data.userId
        );
        const userRemovedBy = userInPastSubRoom.find(
          (user) => user.userSocketId === socket.id
        );
        userInPastSubRoom = userInPastSubRoom.filter(
          (user) => user.userSocketId !== data.userId
        );

        io.sockets.sockets.get(data.userId).leave(data.roomName);

        userInPastSubRoom.forEach((user) => {
          if (
            user.userSocketId !== data.userId &&
            user.roomName === data.roomName
          ) {
            io.to(user.userSocketId).emit("user-removed-from-past-sub-room", {
              userId: data.userId,
              removedBy: socket.id,
              userRemove: userRemoved.userName,
              removedByUser: userRemovedBy.userName,
            });
            io.to(user.userSocketId).emit("past-update-sub-room", {
              pastSubRoomList: getUsersInPastSubRoom(data.roomName),
              roomName: data.roomName,
            });
          }
        });

        io.sockets.sockets.get(data.userId).emit("user-removed-past-subroom", {
          removedBy: socket.id,
          userId: data.userId,
          removedByUser: userRemovedBy.userName,
        });

        io.sockets.sockets.get(data.userId).emit("past-update-sub-room", {
          pastSubRoomList: [],
          roomName: "",
        });
      }
    } catch (err) {
      logger.error("remove-from-past-sub-room || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);
      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("start-stream-past", (data) => {
    try {
      const user = isExitsUserInPastSubRoom(
        data.userId,
        data.seatNumber,
        data.roomName
      );
      if (user) {
        (user.isStreamStarted = data.isStreamStarted),
          (user.isVideo = data.isVideo),
          (user.isAudio = data.isAudio);
        io.to(data.roomName).emit("past-update-sub-room", {
          pastSubRoomList: getUsersInPastSubRoom(data.roomName),
          roomName: data.roomName,
        });
        io.to(data.userId).emit("stream-started-past", {
          isStreamStarted: data.isStreamStarted,
          isVideo: data.isVideo,
          isAudio: data.isAudio,
        });
      }
    } catch (err) {
      logger.error("start-stream-past || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });

  socket.on(
    "toggle-video-past",
    ({ roomName, userId, isVideo, seatNumber }) => {
      try {
        if (isExitsPastSubRoom(roomName)) {
          const user = isExitsUserInPastSubRoom(userId, seatNumber, roomName);
          if (user) {
            user.isVideo = isVideo;
            io.to(roomName).emit("past-update-sub-room", {
              pastSubRoomList: getUsersInPastSubRoom(roomName),
              roomName: roomName,
            });
            io.to(userId).emit("toggle-video-media-past", {
              isVideo,
            });
          }
        }
      } catch (err) {
        logger.error("toggle-video-past || error || ")
        logger.error(JSON.stringify(err.message))
        console.log(err.message);

        socket.emit("error", "Someting went wrong please refresh the app");
      }

    });

  socket.on(
    "toggle-audio-past",
    ({ roomName, userId, isAudio, seatNumber }) => {
      try {
        const user = isExitsUserInPastSubRoom(userId, seatNumber, roomName);
        if (user) {
          user.isAudio = isAudio;
          io.to(roomName).emit("past-update-sub-room", {
            pastSubRoomList: getUsersInPastSubRoom(roomName),
            roomName: roomName,
          });
          io.to(userId).emit("toggle-audio-media-past", {
            isAudio,
          });
        }
      } catch (err) {
        logger.error("toggle-audio-past || error || ")
        logger.error(JSON.stringify(err.message))
        console.log(err.message);

        socket.emit("error", "Someting went wrong please refresh the app");
      }
      // if (isExitsPastSubRoom(roomName)) {

    });

  socket.on("switch-camera-past", (data) => {
    try {
      if (isExitsPastSubRoom(data.roomName)) {
        const user = isExitsUserInPastSubRoom(
          data.userId,
          data.seatNumber,
          data.roomName
        );
        if (user) {
          io.to(data.userId).emit("camera-switched-past");
        }
      }
    } catch (err) {
      logger.error("switch-camera-past || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("onback-pressed", async ({ roomName, userId }) => {
    try {
      console.log("onback-pressed ", roomName, userId);

      if (isExitsMainRoom(roomName)) {
        const existingRoom = mainUserList.find(
          (room) => room.mainRoom === roomName && room.userSocketId === userId
        );
        if (existingRoom) {
          const isSubRoom = userInSubRoom.find(
            (user) => user.userSocketId === userId
          );

          if (isSubRoom) {
            userInSubRoom = userInSubRoom.filter(
              (user) => user.userSocketId !== userId
            );
          }

          mainUserList = mainUserList.filter(
            (user) => user.userSocketId !== userId
          );

          if (isSubRoom) {
            socket.leave(isSubRoom.roomName);
          }
          socket.leave(roomName);

          if (isSubRoom) {
            io.to(isSubRoom.roomName).emit("update-sub-room", {
              subRoomList: getUsersInSubRoom(isSubRoom.roomName),
              roomName: isSubRoom.roomName,
            });
          }

          const userBrowser = mainRoom.find((room) => room.mainRoom === roomName);
          console.log("kdfhsduifghsdfjgdsfhdg---->", userBrowser);
          const updatedUserList = mainUserList.filter(
            (user) => user.mainRoom === roomName
          );

          await setRedisData("userInSubRoom", userInSubRoom);
          await setRedisData("mainUserList", mainUserList);

          io.to(roomName).emit("update-user-list", updatedUserList);
          io.to(userBrowser.nativeSocketId).emit(
            "update-user-list",
            updatedUserList
          );
          io.to(userBrowser.browserSocketId).emit(
            "update-user-list",
            updatedUserList
          );
          // io.to(userBrowser.browserSocketId).emit("update-user-disconnected", userId);
          // io.to(userBrowser.nativeSocketId).emit("update-user-disconnected", userBrowser.browserSocketId, userBrowser.nativeSocketId );
        }
      }
    } catch (err) {
      logger.error("onback-pressed || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });

  socket.on("event-changed", ({ status }) => {
    try {
      console.log("status event changed initialAllUserSocket ", status);
      initialAllUserSocket.forEach((user) => {
        console.log("user initialAllUserSocket ", user);
        io.to(user.initialId).emit("eventchanged", { status });
      });
    } catch (err) {
      logger.error("event-changed || error || ")
      logger.error(JSON.stringify(err.message))
      console.log(err.message);

      socket.emit("error", "Someting went wrong please refresh the app");
    }

  });


  socket.on("disconnect", async(reason) => {
    try {
      console.log("disconected-------------------------------")
      console.log(reason)
      console.log("disconected-------------------------------")


      // Find if the disconnected user is in the main room
      // Check if the user is in the main room
      const isInMainRoomIndex = mainUserList.findIndex(
        (user) => user.userSocketId === socket.id
      );

      // Find if the disconnected user is in a sub-room
      const isInSubRoom = userInSubRoom.find(
        (user) => user.userSocketId === socket.id
      );

      const artistDisconnectTrack = mainUserList.find(
        (user) => user.mainRoomCreatorId === socket.id
      );

      if (artistDisconnectTrack) {

        io.to(artistDisconnectTrack?.mainRoom).emit("artist_diconnect_from_live", {
          message: "The artist has been disconnected from the live stream. Please wait while they attempt to reconnect.",
        });
      }

      // Update user status instead of removing them
      if (isInSubRoom) {
        console.log("User found in sub-room:", isInSubRoom);

        let disconnectedUserName = isInSubRoom?.userName;
        let seatNumber = isInSubRoom?.seatNumber;

        // Update the user's status instead of removing them
        userInSubRoom = userInSubRoom.map((user) =>
          user.userSocketId === socket.id ? { ...user, disconnectStatus: true,  } : user
        );

        io.to(isInSubRoom.roomName).emit("sub_room_connection_status", {
          userName: disconnectedUserName,
          seatNumber: seatNumber,
          socketId: socket.id,
          disconnectStatus: true,
          isLoader: true
        });

        // Emit the updated sub-room list to the sub-room
        io.to(isInSubRoom.roomName).emit("update-sub-room", {
          subRoomList: getUsersInSubRoom(isInSubRoom.roomName),
          roomName: isInSubRoom.roomName,
        });

      } else {
        console.log("User not found in sub-room.");
      }


      // Remove user from main user list if present
      if (isInMainRoomIndex !== -1) {
        console.log("User found in main room:", mainUserList[isInMainRoomIndex]);
        logger.info(`User found in main room: ${JSON.stringify(mainUserList[isInMainRoomIndex])}`);

        // Update the user's disconnect time and status
        mainUserList[isInMainRoomIndex].disconnectTime = Date.now();
        mainUserList[isInMainRoomIndex].disconnectStatus = true;

        // Filter updated list for the specific main room
        const updatedUserList = mainUserList.filter(
          (user) => user.mainRoom === mainUserList[isInMainRoomIndex].mainRoom
        );

        // Emit the updated main room list to all users in the main room
        io.to(mainUserList[isInMainRoomIndex].mainRoom).emit("update-user-list", updatedUserList);

        // Emit updates to specific users if creator IDs are present
        if (mainUserList[isInMainRoomIndex].mainRoomCreatorId) {
          io.to(mainUserList[isInMainRoomIndex].mainRoomCreatorId).emit(
            "update-user-list",
            updatedUserList
          );
        }

        if (mainUserList[isInMainRoomIndex].mainRoomNativeeCreatorId) {
          io.to(mainUserList[isInMainRoomIndex].mainRoomNativeeCreatorId).emit(
            "update-user-list",
            updatedUserList
          );
        }

        await setRedisData("mainUserList", mainUserList);
      }

      // Update the initial all user socket list and emit to all users
      const initialLength = initialAllUserSocket.length;
      initialAllUserSocket = initialAllUserSocket.filter(
        (initi) => initi.initialId !== socket.id
      );

      // Check if filtering was successful
      if (initialAllUserSocket.length < initialLength) {
        console.log("User removed from initialAllUserSocket.");
      } else {
        console.log("User not found in initialAllUserSocket.");
      }

      initialAllUserSocket.forEach((user) =>
        io.to(user.initialId).emit("init-list", initialAllUserSocket)
      );

    } catch (err) {
      logger.info("disconnect || error || ")
      logger.info(JSON.stringify(err.message))
      console.log(err.message);
      socket.emit("error", "Someting went wrong please refresh the app");
    }
  });


  // socket.on("disconnect", async (reason) => {
  //   try {
  //     console.log("disconected-------------------------------")
  //     console.log(reason)
  //     console.log("disconected-------------------------------")
  //     const isInSubRoomIndex = userInSubRoom.findIndex(
  //       (user) => user.userSocketId === socket.id
  //     );

  //     if (isInSubRoomIndex !== -1) {
  //       const disconnectedUser = userInSubRoom[isInSubRoomIndex];

  //       console.log("User found in sub-room:", disconnectedUser);
  //       logger.info(`User found in sub-room: ${JSON.stringify(disconnectedUser)}`);

  //       const { userName: disconnectedUserName, seatNumber, roomName } = disconnectedUser;

  //       // Remove the user from the array
  //       userInSubRoom.splice(isInSubRoomIndex, 1);

  //       io.to(roomName).emit("user_disconnect_from_sub_room", {
  //         userName: disconnectedUserName,
  //         seatNumber: seatNumber,
  //       });

  //       // Emit the updated sub-room list to the sub-room
  //       io.to(roomName).emit("update-sub-room", {
  //         subRoomList: getUsersInSubRoom(roomName),
  //         roomName: roomName,
  //       });

  //       // Update the Redis data
  //       await setRedisData("userInSubRoom", userInSubRoom);
  //     }

  //     // Check if the user is in the main room
  //     const isInMainRoomIndex = mainUserList.findIndex(
  //       (user) => user.userSocketId === socket.id
  //     );

  //     const artistDisconnectTrack = mainUserList.find(
  //       (user) => user.mainRoomCreatorId === socket.id
  //     );

  //     if (artistDisconnectTrack) {

  //       let mainRoomIndex = mainRoom.findIndex(
  //         (room) => room.mainRoom === artistDisconnectTrack?.mainRoom
  //       );

  //       if (mainRoomIndex !== -1) {
  //         mainRoom[mainRoomIndex].disconnectTime = Date.now();
  //         mainRoom[mainRoomIndex].disconnectStatus = true;
  //       }

  //       io.to(artistDisconnectTrack?.mainRoom).emit("artist_diconnect_from_live", {
  //         message: "The artist has been disconnected from the live stream. Please wait while they attempt to reconnect.",
  //       });

  //     }

  //     if (isInMainRoomIndex !== -1) {
  //       console.log("User found in main room:", mainUserList[isInMainRoomIndex]);
  //       logger.info(`User found in main room: ${JSON.stringify(mainUserList[isInMainRoomIndex])}`);

  //       // Update the user's disconnect time and status
  //       mainUserList[isInMainRoomIndex].disconnectTime = Date.now();
  //       mainUserList[isInMainRoomIndex].disconnectStatus = true;

  //       // Filter updated list for the specific main room
  //       const updatedUserList = mainUserList.filter(
  //         (user) => user.mainRoom === mainUserList[isInMainRoomIndex].mainRoom
  //       );

  //       // Emit the updated main room list to all users in the main room
  //       io.to(mainUserList[isInMainRoomIndex].mainRoom).emit("update-user-list", updatedUserList);

  //       // Emit updates to specific users if creator IDs are present
  //       if (mainUserList[isInMainRoomIndex].mainRoomCreatorId) {
  //         io.to(mainUserList[isInMainRoomIndex].mainRoomCreatorId).emit(
  //           "update-user-list",
  //           updatedUserList
  //         );
  //       }

  //       if (mainUserList[isInMainRoomIndex].mainRoomNativeeCreatorId) {
  //         io.to(mainUserList[isInMainRoomIndex].mainRoomNativeeCreatorId).emit(
  //           "update-user-list",
  //           updatedUserList
  //         );
  //       }

  //       await setRedisData("mainUserList", mainUserList);
  //     }

  //     // Update the initial all user socket list and emit to all users
  //     const initialLength = initialAllUserSocket.length;
  //     initialAllUserSocket = initialAllUserSocket.filter(
  //       (initi) => initi.initialId !== socket.id
  //     );

  //     // Check if filtering was successful
  //     if (initialAllUserSocket.length < initialLength) {
  //       await setRedisData("initialAllUserSocket", initialAllUserSocket);
  //     }

  //     initialAllUserSocket.forEach((user) =>
  //       io.to(user.initialId).emit("init-list", initialAllUserSocket)
  //     );

  //   } catch (err) {
  //     logger.error("disconnect || error || ")
  //     logger.error(JSON.stringify(err.message))
  //     console.log(err.message);
  //   }
  // });
});

// Remove the main room if it exists
function removeMainRoom(roomName) {
  const index = mainRoom.findIndex((user) => user.mainRoom === roomName);
  if (index !== -1) {
    mainRoom.splice(index, 1);
  }
}

function isExitsMainRoom(roomName) {
  return mainRoom.some((user) => user.mainRoom === roomName);
}
function getUsersInSubRoom(roomName) {
  return userInSubRoom.filter((user) => user.roomName === roomName);
}

function getUsersInPastSubRoom(roomName) {
  return userInPastSubRoom.filter((user) => user.roomName === roomName);
}

function isExitsSubRoom(roomName) {
  const isExits = subRoomNames.some((user) => user.subRoom === roomName);
  return isExits;
}

function isExitsPastSubRoom(roomName) {
  const isExits = pastSubRoomNames.some(
    (user) => user.pastSubRoom === roomName
  );
  return isExits;
}

function isExitsUserInSubRoom(userId, seatNumber, roomName) {
  return userInSubRoom.find(
    (user) =>
      user.userSocketId === userId &&
      user.seatNumber === seatNumber &&
      user.roomName === roomName
  );
}

function isExitsUserInPastSubRoom(userId, seatNumber, roomName) {
  return userInPastSubRoom.find(
    (user) =>
      user.userSocketId === userId &&
      user.seatNumber === seatNumber &&
      user.roomName === roomName
  );
}


// Upload a single file to S3
const uploadFile = (filePath, s3Key) => {
  const fileContent = fs.readFileSync(filePath);

  const params = {
    Bucket: bucketName,
    Key: s3Key,
    Body: fileContent,
    ContentType: getContentType(filePath),
  };

  return s3.upload(params).promise().then((data) => data.Location);
};

// Get the content type of a file
const getContentType = (filePath) => {
  const ext = path.extname(filePath);
  if (ext === '.m3u8') return 'application/x-mpegURL';
  if (ext === '.ts') return 'video/MP2T';
  return 'application/octet-stream';
};
// Upload the HLS directory to S3 and return the playlist URL
const uploadDirectory = async (localDir, s3Folder) => {
  const files = fs.readdirSync(localDir);
  const s3Urls = {};



  for (const file of files) {
    const localFilePath = path.join(localDir, file);

    const s3Key = `${s3PastLiveVideoFolder}/${s3Folder}/${file}`; // Use forward slashes

    if (fs.statSync(localFilePath).isFile()) {
      console.log(`Uploading ${file} to S3 at ${s3Key}...`);
      const fileUrl = await uploadFile(localFilePath, s3Key);
      console.log(`${file} uploaded successfully to ${s3Key}!`);
      if (file.endsWith('.m3u8')) {
        s3Urls.playlistUrl = fileUrl; // Save playlist URL for playback
      }
    }
  }
  return s3Urls;
};

app.post('/api/chunk-merger', async (req, res) => {
  const { contentId, endStream } = req.body;

  if (!contentId || !endStream) {
    return res.status(400).json({
      success: false,
      message: "contentId and endStream are required",
    });
  }

  // Add a 15-second delay
  console.log('Adding a 15-second delay...');
  await new Promise((resolve) => setTimeout(resolve, 15000));
  console.log('Delay complete. Proceeding with HLS generation...');

  const inputDir = path.join(__dirname, "uploads", contentId);
  const localOutputDir = path.join(inputDir, "hls_output");
  const s3Folder = "past_live_" + contentId; // Folder in S3

  try {
    if (!fs.existsSync(inputDir)) {
      return res.status(404).json({
        success: false,
        message: `No chunks found for contentId: ${contentId}`,
      });
    }

    const chunkFiles = fs.readdirSync(inputDir)
      .filter((file) => file.endsWith(".webm"))
      .sort((a, b) => {
        const numA = parseInt(a.match(/chunk-(\d+)/)?.[1] || "0");
        const numB = parseInt(b.match(/chunk-(\d+)/)?.[1] || "0");
        return numA - numB;
      });

    if (chunkFiles.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No video chunks available for processing",
      });
    }

    console.log(`Found ${chunkFiles.length} chunks for HLS generation:`, chunkFiles);

    // Check if hls_output directory exists, if not, create it
    if (!fs.existsSync(localOutputDir)) {
      console.log('Creating hls_output directory...');
      fs.mkdirSync(localOutputDir, { recursive: true });
    }

    // Create a file list for FFmpeg
    const listFilePath = path.join(inputDir, "file_list.txt");
    const fileListContent = chunkFiles.map((file) => `file '${path.join(inputDir, file).replace(/\\/g, "/")}'`).join("\n");
    fs.writeFileSync(listFilePath, fileListContent);

    // Generate HLS directly
    console.log('Generating HLS files...');
    const sanitizedOutputDir = localOutputDir.replace(/\\/g, '/');
    const ffmpegCmd = `ffmpeg -f concat -safe 0 -i "${listFilePath}" -c:v libx264 -c:a aac -strict experimental \
                      -start_number 0 -hls_time 10 -hls_list_size 0 -hls_flags independent_segments+split_by_time \
                      -hls_segment_filename "${sanitizedOutputDir}/segment_%03d.ts" \
                      "${sanitizedOutputDir}/playlist.m3u8"
                    `.trim();

    console.log('Running FFmpeg command:', ffmpegCmd);

    // Execute the FFmpeg command
    exec(ffmpegCmd, async (error, stdout, stderr) => {
      if (error) {
        console.error('Error generating HLS:', stderr || error.message);
        return res.status(500).json({
          success: false,
          message: "Error generating HLS files",
          error: error.message,
        });
      }

      console.log('HLS generation complete. Uploading to S3...');
      const s3Urls = await uploadDirectory(localOutputDir, s3Folder);
      console.log('S3 Playlist URL:', s3Urls.playlistUrl);

      if (s3Urls?.playlistUrl) {
        console.log('Saving playlist URL and updating video status in the backend...');
        await axios.post(`${BACK_END_URL}/createVideoStreamUrl`, {
          contentId,
          url: { [`url1`]: s3Urls.playlistUrl },
        });
        await axios.put(`${BACK_END_URL}/updateVideoStatus?id=${contentId}`, {
          videoStatus: "Complete",
        });
        console.log("Video status updated successfully.");
      }

      res.status(200).json({
        success: true,
        message: "HLS files generated and uploaded successfully",
        playlistUrl: s3Urls.playlistUrl,
      });
    });
  } catch (err) {
    console.error("Error processing HLS generation:", err);
    res.status(500).json({
      success: false,
      message: "Error processing HLS generation",
      error: err.message,
    });
  }
});


app.post("/api/upload-chunk", upload.single("video"), async (req, res) => {
  try {
    const { filename, chunkNumber, contentTd, camType } = req.body;

    // Validate required fields
    if (!filename || !chunkNumber || !req.file || !contentTd) {
      console.log("Missing required fields");
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    // Define output directory for chunks
    const outputDir = `./uploads/${contentTd}`;
    if (!fs.existsSync(outputDir)) {
      await fs.promises.mkdir(outputDir, { recursive: true });
    }

    // Define the file path for the current chunk
    const chunkPath = path.join(
      outputDir,
      `${filename}-chunk-${chunkNumber}-camera-${camType}.webm`
    );

    // Check if the chunk already exists to prevent duplication
    if (fs.existsSync(chunkPath)) {
      console.log(`Chunk ${chunkNumber} already exists`);
      return res
        .status(200)
        .json({ success: true, message: "Chunk already uploaded" });
    }

    // Save the chunk to disk
    await fs.promises.writeFile(chunkPath, req.file.buffer);
    console.log(
      `Chunk ${chunkNumber} saved at ${chunkPath}`
    );

    await axios.put(`${BACK_END_URL}/updateVideoCount?contentId=${contentTd}`);

    return res.status(200).json({
      success: true,
      message: `Chunk ${chunkNumber} uploaded and saved successfully`,
    });
  } catch (err) {
    console.error("Error saving chunk:", err);
    res.status(500).json({ success: false, message: "Error saving chunk" });
  }
});



async function cleanDisconnectedUsers() {

  const now = Date.now();
  const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds

  // Clean `mainUserList`
  for (let i = mainUserList.length - 1; i >= 0; i--) {
    const user = mainUserList[i];
    if (user.disconnectStatus && (now - user.disconnectTime) > fiveMinutes) {
      console.log(`Removing user from mainUserList: ${JSON.stringify(user)}`);
      mainUserList.splice(i, 1); // Remove the user in place
    }
  }

  // Clean `userInSubRoom`
  for (let i = userInSubRoom.length - 1; i >= 0; i--) {
    const user = userInSubRoom[i];
    if (user.disconnectStatus && (now - user.disconnectTime) > fiveMinutes) {
      console.log(`Removing user from userInSubRoom: ${JSON.stringify(user)}`);
      userInSubRoom.splice(i, 1); // Remove the user in place
    }
  }

  // Clean `mainRoom`
  for (let i = mainRoom.length - 1; i >= 0; i--) {
    const user = mainRoom[i];
    if (user.disconnectStatus && (now - user.disconnectTime) > fiveMinutes) {
      console.log(`Removing user from mainRoom: ${JSON.stringify(user)}`);

      // Remove associated subRoom if it exists
      const subRoomIndex = subRoomNames.findIndex(
        (subRoom) => subRoom.mainRoom === user.mainRoom
      );
      if (subRoomIndex !== -1) {
        console.log(`Removing associated subRoom: ${JSON.stringify(subRoomNames[subRoomIndex])}`);
        subRoomNames.splice(subRoomIndex, 1);
      }

      mainRoom.splice(i, 1);
    }
  }

  await setRedisData("initialAllUserSocket", initialAllUserSocket);
  await setRedisData("mainRoom", mainRoom);
  await setRedisData("mainUserList", mainUserList);
  await setRedisData("userInSubRoom", userInSubRoom);
  await setRedisData("subRoomNames", subRoomNames);
}

// Schedule the job to run every 4 minutes
schedule.scheduleJob('*/4 * * * *', () => {
  console.log('Running scheduled job to clean disconnected users...');
  cleanDisconnectedUsers();
});

const redis = new Redis({
  host: "127.0.0.1", // Redis server address
  port: 6379,        // Redis server port
  password: null,    // Add password if Redis is secured
});

process.on('uncaughtException', (err) => {
  console.error('There was an uncaught error:', err);
  logger.info(`There was an uncaught error:, ${err?.message}`)
});


process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  logger.info(`Unhandled Rejection at: ${promise}, reason: ${reason}`);
});


redis.on('ready', async () => {
  console.log("Redis is ready. Starting the server...");
  await preInitializedRedis();
  server.listen(port, () => {
    logger.info("$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$");
    console.log(`Server is running on port ${port}`);
  });

});

redis.on('error', (err) => {
  console.error("Redis connection error:", err);
});
