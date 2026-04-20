import express from "express";
import { Server } from "socket.io";
import { createServer } from "http";
import cors from "cors";

const port = 3000;

const app = express();
const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.use(cors());

let mainRoom = [];
let mainUserList = [];
let userInSubRoom = [];
let subRoomNames = [];

io.on("connection", (socket) => {
  console.log("a new client connected", socket.id);
  

  socket.on("start-stream", (data) => {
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
  });

  socket.on("toggle-video", ({ roomName, userId, isVideo, seatNumber }) => {
    if (isExitsSubRoom(roomName)) {
      const user = isExitsUserInSubRoom(userId, seatNumber, roomName);
      if (user) {
        user.isVideo = isVideo;
        io.to(roomName).emit("update-sub-room", {
          subRoomList: getUsersInSubRoom(roomName),
          roomName,
        });
        io.to(userId).emit("toggle-video-media", {
          isVideo,
        });
      }
    }
  });

  socket.on("toggle-audio", ({ roomName, userId, isAudio, seatNumber }) => {
    if (isExitsSubRoom(roomName)) {
      const user = isExitsUserInSubRoom(userId, seatNumber, roomName);
      if (user) {
        user.isAudio = isAudio;
        io.to(roomName).emit("update-sub-room", {
          subRoomList: getUsersInSubRoom(roomName),
          roomName,
        });
        io.to(userId).emit("toggle-audio-media", {
          isAudio,
        });
      }
    }
  });

  socket.on("switch-camera", (data) => {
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
  });

  // SubRoom Video Calling pairing

  socket.on("send-offer", (data) => {
    socket.to(data.joinnerId).emit("receive-offer", {
      creatorId: socket.id,
      offer: data.offer,
      senderSeatNumber: data.senderSeatNumber,
      senderId: data.senderId,
    });
  });

  socket.on("send-answer", (data) => {
    socket.to(data.creatorId).emit("receive-answer", {
      userId: socket.id,
      answer: data.answer,
    });
  });

  socket.on("send-ice-candidate", (data) => {
    socket.to(data.userId).emit("receive-ice-candidate", {
      senderId: socket.id,
      candidate: data.candidate,
    });
  });

  //live stream pairing
  socket.on("ice-candidate", (data) => {
    socket.to(data.userId).emit("ice-candidate", socket.id, data.candidate);
  });

  socket.on("offer", (data) => {
    socket.to(data.userId).emit("offer", socket.id, data.offer);
  });

  socket.on("answer", (data) => {
    socket.to(data.creatorId).emit("answer", socket.id, data.answer);
  });

  socket.on("artist-disconnect", (data) => {
    console.log("IF---", data);

    if (isExitsMainRoom(data.roomName)) {
      console.log("INSIDE IF---", data);

      mainUserList.forEach((user) => {
        if (user.roomName === data.roomName) {
          io.sockets.sockets.get(user.userSocketId).leave(data.roomName);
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

      io.sockets.sockets.get(socket.id).leave(data.roomName);
      io.to(data.roomName).emit("artist-disconnected");
      socket.emit("disconnect-all-artist");
      io.to(data.roomName).emit("update-user-list", mainUserList);
    }
  });

  socket.on("disconnect", () => {
    console.log("user disconnected");
    mainUserList.forEach((user) =>
      io.to(user.userSocketId).emit("artist-disconnected")
    );
  });
});

function isExitsMainRoom(roomName) {
  return mainRoom.some((user) => user.mainRoom === roomName);
}
function getUsersInSubRoom(roomName) {
  return userInSubRoom.filter((user) => user.roomName === roomName);
}

function isExitsSubRoom(roomName) {
  const isExits = subRoomNames.some((user) => user.subRoom === roomName);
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

server.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
