const AWS = require('aws-sdk');
const fs = require('fs');
const logger = require('../config/logger');

// Configure AWS S3
const s3 = new AWS.S3({
  // 
  region: "ap-south-1"
});

const uploadToS3 = async (localFilePath, s3Key, callback) => {
  logger.info(`upload to s3 localFilePath ${localFilePath}`);
  logger.info(`upload to s3 key ${s3Key}`);
  const fileStream = fs.createReadStream(localFilePath);

  fileStream.on('error', (err) => {
    logger.error(`File stream error: ${err.message}`);
    callback(err);
  });
  
  logger.info(`upload to s3 ${JSON.stringify(fileStream)}`);
  // logger.info(`buckename ${process.env.AWS_BUCKET_NAME} `);

  const uploadParams = {
    Bucket: "fi-virtual-office",
    Key: s3Key,
    Body: fileStream,
    ACL: 'public-read' // Adjust permissions as necessary
  };

  // Log uploadParams for debugging
  logger.info(`Upload Params:  ${JSON.stringify(uploadParams)}`);
  s3.upload(uploadParams, callback);
};

module.exports = { uploadToS3 };
