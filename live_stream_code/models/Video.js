const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema({
    filename: { type: String},
    path: { type: String},
    url: { type: String},
    userId: { type: String},
    contentId: { type: String},
    // userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    status: { type: String, enum: ['pending', 'completed', 'Inprocess', 'failed'], default: 'pending' }
}, { timestamps: true });

const Video = mongoose.model('Video', videoSchema);

module.exports = Video;
