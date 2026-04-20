const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // const dbURI = 'mongodb://FiERP%402023:FiErpMongoDB%402023@3.141.204.62:17015/jam_rack?authSource=admin&readPreference=primary&ssl=false';
    const dbURI = 'mongodb://FiERP%402023:FiErpMongoDB%402023@3.141.204.62:17015/jam_rack?authSource=admin&readPreference=primary&ssl=false';

    await mongoose.connect(dbURI);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1); // Exit the process if unable to connect
  }
};

module.exports = connectDB;
